const router = require('express').Router();
const db = require('../utils/prisma');
const {protectAttendance,allowRoles} = require('../middleware/auth.middleware');
const {clock,summarize,validPoint,distanceMeters} = require('../utils/attendance');
router.use(protectAttendance);
const admin = allowRoles('ADMIN');
const active = {isActive:true,branch:{isActive:true}};
const handle = fn => async (req,res)=>{
  try { await fn(req,res,new Date()); }
  catch(error){
    if(error.code==='P2002') return res.status(409).json({message:'This shift already has a record. Refresh attendance.'});
    console.error('Attendance request failed',error.code);
    res.status(500).json({message:'Unable to update or load attendance. Refresh and try again.'});
  }
};

router.post('/office',admin,handle(async(req,res)=>{
  const {branchId,point}=req.body;
  if(!Number.isSafeInteger(branchId)||!validPoint(point)||
    !await db.branch.findFirst({where:{id:branchId,isActive:true},select:{id:true}}))
    return res.status(400).json({message:'Select an active branch and use precise location within 50 m accuracy.'});
  const data={latitude:point.latitude,longitude:point.longitude,updatedBy:req.user.id};
  await db.attendanceOffice.upsert({where:{branchId},create:{branchId,...data},update:data});
  res.sendStatus(204);
}));

router.get('/staff',admin,handle(async(req,res)=>{
  res.json(await db.employee.findMany({where:active,select:{id:true,name:true,branch:{select:{branchName:true}}},orderBy:{name:'asc'}}));
}));

router.get('/me',handle(async(req,res,now)=>{
  const {shiftDay,today}=clock(now);
  const employeeId=req.user.employeeId;
  const employee=employeeId && await db.employee.findFirst({where:{id:employeeId,...active},select:{name:true,branch:{select:{attendanceOffice:{select:{branchId:true}}}}}});
  const row=employee && await db.attendance.findUnique({where:{employeeId_shiftDay:{employeeId,shiftDay}},select:{checkIn:true,checkOut:true,leave:true}});
  res.json({shiftDay,today,name:employee?.name,configured:!!employee?.branch.attendanceOffice,row});
}));

router.post('/punch',handle(async(req,res,now)=>{
  const employeeId=req.user.employeeId;
  const person=employeeId && await db.employee.findFirst({where:{id:employeeId,...active},select:{branch:{select:{attendanceOffice:true}}}});
  if(!person)
    return res.status(403).json({message:'Ask an admin to link your active employee profile.'});
  const office=person.branch.attendanceOffice;
  if(!office)return res.status(403).json({message:'An admin must set the office location first.'});
  const point=req.body.point;
  if(!validPoint(point))return res.status(400).json({message:'Use precise location with accuracy within 50 m. Try your phone.'});
  const meters=distanceMeters(office,point);
  if(meters>100)return res.status(403).json({message:'You must be within 100 m of the office.'});
  const distance=Math.round(meters), accuracy=Math.ceil(point.accuracy);
  const {shiftDay}=clock(now);
  if(req.body.action==='in'){
    await db.attendance.create({data:{employeeId,shiftDay,checkIn:now,inDistance:distance,inAccuracy:accuracy,recordedBy:req.user.id}});
  } else if(req.body.action==='out'){
    const result=await db.attendance.updateMany({where:{employeeId,shiftDay,leave:false,checkOut:null},data:{checkOut:now,outDistance:distance,outAccuracy:accuracy}});
    if(!result.count)return res.status(409).json({message:'No open shift. Refresh attendance.'});
  } else return res.status(400).json({message:'Invalid action.'});
  res.sendStatus(204);
}));

router.get('/report',admin,handle(async(req,res)=>{
  const {month}=req.query, branchId=Number(req.query.branchId);
  if(!/^20\d\d-(0[1-9]|1[012])$/.test(month)||!Number.isSafeInteger(branchId)||branchId<1)
    return res.status(400).json({message:'Select a branch and month.'});
  const attendance={where:{shiftDay:{startsWith:month+'-'}}};
  const staff=await db.employee.findMany({where:{branchId,OR:[{isActive:true},{attendance:{some:attendance.where}}]},
    select:{id:true,name:true,isActive:true,attendance},orderBy:{name:'asc'}});
  const office=await db.attendanceOffice.findUnique({where:{branchId},select:{updatedAt:true}});
  res.json({office,staff:staff.map(({attendance,...person})=>({...person,...summarize(attendance)}))});
}));

const {Prisma}=require('@prisma/client');
const historyMatch = row => ({equals:row.corrections ?? Prisma.DbNull});

router.post('/late-exception',admin,handle(async(req,res,now)=>{
  const {employeeId,branchId,shiftDay,checkIn,excused,reason}=req.body;
  if(!Number.isSafeInteger(employeeId)||!Number.isSafeInteger(branchId)||typeof shiftDay!=='string'||
     typeof excused!=='boolean'||typeof reason!=='string'||!reason.trim()||reason.length>500)
    return res.status(400).json({message:'Select a shift and enter a reason (up to 500 characters).'});
  const key={employeeId,shiftDay};
  const row=await db.attendance.findUnique({where:{employeeId_shiftDay:key}});
  if(!row?.checkIn || row.checkIn.toISOString()!==checkIn ||
     !await db.employee.findFirst({where:{id:employeeId,branchId,...active},select:{id:true}}))
    return res.status(409).json({message:'Shift unavailable or changed. Refresh attendance.'});
  const day=summarize([row]).days[0];
  if(excused ? !day.isLate : !day.excused)
    return res.status(409).json({message:'This shift is no longer eligible. Refresh attendance.'});
  const event={type:'late-exception',excused,reason:reason.trim(),adminId:req.user.id,
    adminName:req.user.name,at:now.toISOString(),arrival:checkIn};
  const result=await db.attendance.updateMany({
    where:{...key,checkIn:row.checkIn,corrections:historyMatch(row)},
    data:{corrections:[...(row.corrections||[]),event]}
  });
  if(!result.count)return res.status(409).json({message:'Shift changed. Refresh and try again.'});
  res.sendStatus(204);
}));

router.post('/manual-check-in',admin,handle(async(req,res,now)=>{
  const {employeeId,branchId,date,time,reason,cameraVerified,previous}=req.body;
  if(!Number.isSafeInteger(employeeId)||!Number.isSafeInteger(branchId)||
     !/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(date)||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)||
     cameraVerified!==true||typeof reason!=='string'||!reason.trim()||reason.length>500)
    return res.status(400).json({message:'Enter the arrival date, time and reason, then confirm camera review.'});
  const checkIn=new Date(date+'T'+time+':00+05:00');
  if(!Number.isFinite(+checkIn)||checkIn>now||clock(checkIn).today!==date)
    return res.status(400).json({message:'Enter a valid arrival in the past, in Pakistan time.'});
  const {shiftDay}=clock(checkIn);
  if(!await db.employee.findFirst({where:{id:employeeId,branchId,...active},select:{id:true}}))
    return res.status(400).json({message:'Select an active employee in this branch.'});
  const key={employeeId,shiftDay};
  const old=await db.attendance.findUnique({where:{employeeId_shiftDay:key}});
  if(old?.leave)return res.status(409).json({message:'Undo leave before recording an arrival.'});
  if((old?.checkIn.toISOString()??null)!==previous)
    return res.status(409).json({message:'Shift already recorded or changed. Refresh and use Correct check-in.'});
  if(old?.checkOut && checkIn>old.checkOut)
    return res.status(400).json({message:'Check-in cannot be after checkout.'});
  if(old && +old.checkIn===+checkIn)return res.status(400).json({message:'This time is already recorded.'});
  const audit={adminId:req.user.id,adminName:req.user.name,at:now.toISOString(),cameraVerified,
    reason:reason.trim(),previous,arrival:checkIn.toISOString(),originalDistance:old?.inDistance,originalAccuracy:old?.inAccuracy};
  const corrections=[...(old?.corrections||[]),audit];
  if(old){
    const changed=await db.attendance.updateMany({
      where:{...key,checkIn:old.checkIn,checkOut:old.checkOut,corrections:historyMatch(old)},
      data:{checkIn,corrections,inDistance:null,inAccuracy:null}
    });
    if(!changed.count)return res.status(409).json({message:'Shift changed. Refresh and try again.'});
  }else{
    await db.attendance.create({data:{...key,checkIn,corrections,recordedBy:req.user.id}});
  }
  res.json({shiftDay});
}));

router.post('/leave',admin,handle(async(req,res,now)=>{
  const {shiftDay,remove}=req.body, employeeId=Number(req.body.employeeId), branchId=Number(req.body.branchId);
  const date=new Date(shiftDay+'T00:00:00Z');
  if(!Number.isSafeInteger(employeeId)||!Number.isSafeInteger(branchId)||!Number.isFinite(+date)||
     date.toISOString().slice(0,10)!==shiftDay||shiftDay>clock(now).today||
     !await db.employee.findFirst({where:{id:employeeId,branchId,...active},select:{id:true}}))
    return res.status(400).json({message:'Select an active employee and a valid date through today.'});
  if(remove===true)await db.attendance.deleteMany({where:{employeeId,shiftDay,leave:true}});
  else await db.attendance.create({data:{employeeId,shiftDay,leave:true,recordedBy:req.user.id}});
  res.sendStatus(204);
}));
module.exports=router;
