const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const jwt=require('jsonwebtoken');
const db={user:{findUnique(){}},employee:{findFirst(){}},attendance:{create(){}}};
require.cache[require.resolve('../src/utils/prisma')]={exports:db,loaded:true};
test('staff cannot read reports, mark leave or register admins, and punch only as themselves',async t=>{
 process.env.JWT_SECRET='local-attendance-test';
 const app=express();
 app.use(express.json());
 app.use('/attendance',require('../src/routes/attendance.routes'));
 app.get('/private',require('../src/middleware/auth.middleware').protect,(req,res)=>res.sendStatus(200));
 app.use('/auth',require('../src/routes/auth.routes'));
 const server=app.listen(0,'127.0.0.1');
 await require('node:events').once(server,'listening');
 t.after(()=>server.close());
 t.mock.method(db.user,'findUnique',async()=>({id:2,employeeId:7,isActive:true,role:'STAFF'}));
 t.mock.method(db.employee,'findFirst',async()=>({id:7,branch:{attendanceOffice:{latitude:32,longitude:74}}}));
 let saved;
 t.mock.method(db.attendance,'create',async({data})=>{saved=data;});
 const call=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+path,{
   method:body?'POST':'GET',headers:{Connection:'close',Authorization:'Bearer '+jwt.sign({id:2},process.env.JWT_SECRET),'Content-Type':'application/json'},body:JSON.stringify(body)
 });
 assert.equal((await call('/private')).status,403);
 assert.equal((await call('/attendance/staff')).status,403);
 assert.equal((await call('/attendance/report')).status,403);
 assert.equal((await call('/attendance/leave',{})).status,403);
 assert.equal((await call('/auth/register',{role:'ADMIN'})).status,403);
 assert.equal((await call('/attendance/office',{})).status,403);
 for(const point of [null,{latitude:33,longitude:74,accuracy:5},{latitude:32,longitude:74,accuracy:500}]){
   assert.ok((await call('/attendance/punch',{action:'in',point})).status>=400);
   assert.equal(saved,undefined);
 }
 const before=Date.now();
 assert.equal((await call('/attendance/punch',{employeeId:9,point:{latitude:32,longitude:74,accuracy:10},action:'in',checkIn:'2000-01-01'})).status,204);
 assert.equal(saved.employeeId,7);
 assert.ok(saved.checkIn.getTime()>=before);
});
