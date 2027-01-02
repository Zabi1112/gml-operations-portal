import {useContext,useEffect,useState} from 'react';
import axios from 'axios';
import {API} from '../api';
import Layout from '../components/Layout';
import {BranchContext} from '../context/BranchContext';
import './Attendance.css';

const time = value => value ? new Date(value).toLocaleString('en-US',{
  timeZone:'Asia/Karachi',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'
}) : '-';
const money = n => 'PKR '+n.toLocaleString('en-US');
const request = (path,data) => axios({
  url:API+'/attendance/'+path, method:data?'post':'get',data,
  headers:{Authorization:'Bearer '+localStorage.getItem('token')}
}).then(r=>r.data);

export default function Attendance(){
  const admin=JSON.parse(localStorage.getItem('user'))?.role==='ADMIN';
  const {selectedBranch}=useContext(BranchContext);
  const branch=selectedBranch?.id;
  const [manual,setManual]=useState(null);
  const [notice,setNotice]=useState('');
  const [office,setOffice]=useState(undefined);
  const [me,setMe]=useState(null), [month,setMonth]=useState(''), [staff,setStaff]=useState([]);
  const [employee,setEmployee]=useState(''), [date,setDate]=useState('');
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let live=true;
    const load=()=>request('me').then(data=>{
      if(!live)return;
      setMe(data);
      setMonth(m=>m||data.shiftDay.slice(0,7));
      setDate(d=>d||data.shiftDay);
    }).catch(()=>{if(live)setError('Unable to refresh attendance. Please reload.');});
    load();
    const timer=setInterval(load,60000);
    window.addEventListener('focus',load);
    return ()=>{live=false;clearInterval(timer);window.removeEventListener('focus',load);};
  },[refresh]);
  useEffect(()=>{
    let live=true;
    setStaff([]);setOffice(undefined);
    if(admin && branch && month)request('report?branchId='+branch+'&month='+month)
      .then(rows=>{if(live){setStaff(rows.staff);setOffice(rows.office);}})
      .catch(()=>{if(live)setError('Unable to load the monthly report.');});
    return ()=>{live=false;};
  },[branch,month,admin,refresh]);
  async function save(path,data){
    setBusy(true);setError('');
    try{
      if(path==='punch'||path==='office'){
        const position=await new Promise((resolve,reject)=>{
          if(!navigator.geolocation)return reject(Error('Location unavailable. Try a phone with GPS.'));
          navigator.geolocation.getCurrentPosition(resolve,()=>reject(Error('Allow precise location in browser settings and try again.')),
            {enableHighAccuracy:true,maximumAge:0,timeout:20000});
        });
        const {latitude,longitude,accuracy}=position.coords;
        if(accuracy>50)throw Error('Location accuracy is '+Math.ceil(accuracy)+' m. Use a phone with precise location enabled (50 m or better).');
        if(path==='office'&&!window.confirm('Set this location as the center of the 100 m attendance area for '+selectedBranch.branchName+'? Accuracy is '+Math.ceil(accuracy)+' m.'))return;
        data.point={latitude,longitude,accuracy};
      }
      const result=await request(path,data);
      if(path==='late-exception'){
        setNotice('Late exception '+(data.excused?'approved':'removed')+' for '+data.shiftDay+'. Monthly fines recalculated.');
        return;
      }
      if(path==='manual-check-in'){
        setMonth(result.shiftDay.slice(0,7));
        setNotice('Check-in saved for shift '+result.shiftDay+'. Monthly fines recalculated.');
        setManual(null);
        return;
      }
      if(path==='leave')setMonth(data.shiftDay.slice(0,7));
      else setMe(null);
    }catch(e){setError(e.response?.data?.message||e.message||'Unable to confirm attendance. Check the record before retrying.');}
    finally{setRefresh(v=>v+1);setBusy(false);}
  }
  useEffect(()=>{setManual(null);},[branch,month]);
  const row=me?.row;
  const shown=staff.filter(p=>!employee||p.id===Number(employee));
  return <Layout title="Attendance" allowNoBranch>
    <div className="attendance">
      {error&&<p role="alert">{error}</p>}
      {me?.name ? <section>
        <strong>{me.name} &middot; {me.shiftDay}</strong>
        <p>5:00 PM to 2:00 AM &middot; Pakistan time &middot; Late after 5:15 PM</p>
        {row?.checkIn&&<p>Checked in {time(row.checkIn)}</p>}
        {row?.leave ? 'Leave recorded' : row?.checkOut ? 'Checked out '+time(row.checkOut) :
          !me.configured ? <p>Ask your admin to set the office location first.</p> : <>
          <p>Allow precise location when you punch within 100 m of the office. Only distance and accuracy are saved.</p>
          <button disabled={busy} onClick={()=>save('punch',{action:row?'out':'in'})}>{row?'Check out':'Check in'}</button></>}
      </section> : !admin&&<section>{me?'Ask your administrator to link your login to an active employee.':'Loading attendance...'}</section>}
      {admin&&(!branch?<p>Select a branch from Dashboard for attendance reports.</p>:<section>
        <h3>Office location</h3>
        <p>{office===undefined?'Loading office settings...':office?'Office location active. Updated '+time(office.updatedAt):'Set the location from inside the office to enable check-in and checkout.'}</p>
        {selectedBranch.isActive && office!==undefined && <button disabled={busy} onClick={()=>save('office',{branchId:Number(branch)})}>{office?'Reset office location':'Set office location'} from this device</button>}
        <p>Use your phone at the office. Both punches require a location within 100 m, accurate to 50 m or better.</p>
        <h3>Monthly attendance</h3>
        <p>Pakistan time &middot; 5 PM to 2 AM &middot; Late after 5:15 PM</p>
        <p>Two paid leaves and two late arrivals per month. Each additional leave costs PKR 1,500 and each additional late arrival costs PKR 1,000. Apply deductions separately in payroll.</p>
        <div className="att-controls">
          <input aria-label="Report month" type="month" value={month} onChange={e=>setMonth(e.target.value)}/>
          <select aria-label="Employee" value={employee} onChange={e=>{setEmployee(e.target.value);setManual(null);setNotice("");}}>
            <option value="">All employees</option>
            {staff.map(p=><option key={p.id} value={p.id}>{p.name} (#{p.id})</option>)}
          </select>
          <button onClick={()=>{setError('');setRefresh(v=>v+1);}}>Refresh</button>
        </div>
        {employee&&shown[0]?.isActive&&selectedBranch.isActive&&<div className="att-controls">
          <label>Leave date <input type="date" value={date} max={me?.today} onChange={e=>setDate(e.target.value)}/></label>
          <button disabled={busy||!date} onClick={()=>save('leave',{employeeId:Number(employee),branchId:branch,shiftDay:date})}>Mark leave</button>
        </div>}
        <p>Select an employee to record a missed check-in or mark leave. Unmarked days incur no fine.</p>
        {notice&&<p role="status">{notice}</p>}
        {employee&&shown[0]?.isActive&&selectedBranch.isActive&&<button disabled={busy} onClick={()=>{
          setNotice('');setManual({date:me?.shiftDay||'',time:'',previous:null,reason:'',cameraVerified:false});
        }}>Add missed check-in</button>}
        {manual&&shown[0]&&employee&&<form onSubmit={e=>{
          e.preventDefault();
          save('manual-check-in',{...manual,employeeId:Number(employee),branchId:Number(branch)});
        }}>
          <h3>{shown[0].name} &middot; {manual.previous?'Correct check-in':'Missed check-in'}</h3>
          <p>Changing the check-in time resets any late exception. Use the actual arrival date in Pakistan. Arrivals before noon count toward the previous evening. {manual.previous&&'Recorded arrival: '+time(manual.previous)}</p>
          <div className="att-controls">
            <label>Arrival date <input required type="date" max={me?.today} value={manual.date} onChange={e=>setManual({...manual,date:e.target.value})}/></label>
            <label>Pakistan time <input required type="time" value={manual.time} onChange={e=>setManual({...manual,time:e.target.value})}/></label>
            <label>Reason <input required maxLength={500} placeholder="Forgot to check in" value={manual.reason} onChange={e=>setManual({...manual,reason:e.target.value})}/></label>
          </div>
          <div className="att-controls">
            <label><input type="checkbox" required checked={manual.cameraVerified} onChange={e=>setManual({...manual,cameraVerified:e.target.checked})}/> I verified this arrival against camera footage.</label>
            <button disabled={busy}>Save check-in</button>
            <button type="button" disabled={busy} onClick={()=>setManual(null)}>Cancel</button>
          </div>
        </form>}
        <table><thead><tr><th>Employee</th><th>Present</th><th>Late</th><th>Leaves</th><th>Deduction</th></tr></thead>
          <tbody>{shown.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.days.length-p.leaves}</td><td>{p.late}</td><td>{p.leaves}</td><td>{money(p.total)}</td></tr>)}</tbody></table>
        <h3>Shift records</h3>
        <table><thead><tr><th>Shift date</th><th>Employee</th><th>Check in</th><th>Check out</th><th>Status</th><th>Fine</th></tr></thead>
          <tbody>{shown.flatMap(p=>p.days.map(d=><tr key={p.id+d.shiftDay}>
            <td>{d.shiftDay}</td><td>{p.name}</td><td>{time(d.checkIn)} {d.inDistance!=null&&<small>({d.inDistance} m, +/- {d.inAccuracy} m)</small>}<br/>
            {d.corrections?.length>0&&<details><summary>Attendance history</summary>{d.corrections.map(c=><p key={c.at}>{c.adminName} (#{c.adminId}) on {time(c.at)} &middot; {c.type==='late-exception'?(c.excused?'Late arrival excused':'Exception removed'):<>Camera verified<br/>{c.previous?time(c.previous):'Missing'} to {time(c.arrival)}</>}<br/>{c.reason}</p>)}</details>}
            {d.checkIn&&p.isActive&&selectedBranch.isActive&&<button disabled={busy} onClick={()=>{
              const local=new Date(Date.parse(d.checkIn)+5*3600000).toISOString();
              setEmployee(String(p.id));setNotice('');
              setManual({date:local.slice(0,10),time:local.slice(11,16),previous:d.checkIn,reason:'',cameraVerified:false});
              window.scrollTo({top:0,behavior:'smooth'});
            }}>Correct check-in</button>}
            </td><td>{time(d.checkOut)} {d.outDistance!=null&&<small>({d.outDistance} m, +/- {d.outAccuracy} m)</small>}</td>
            <td>{d.leave?'Leave':d.excused?'Excused':d.isLate?'Late':'On time'}
            {(d.isLate||d.excused)&&p.isActive&&selectedBranch.isActive&&<button disabled={busy} onClick={()=>{
              const reason=window.prompt((d.excused?'Remove exception':'Excuse late arrival')+' for '+p.name+' on '+d.shiftDay+'? Enter a reason.');
              if(reason===null)return;
              if(!reason.trim()||reason.length>500)return window.alert('Enter a reason of 1 to 500 characters.');
              save('late-exception',{employeeId:p.id,branchId:Number(branch),shiftDay:d.shiftDay,checkIn:d.checkIn,excused:!d.excused,reason});
            }}>{d.excused?'Undo exception':'Excuse late arrival'}</button>}
            {d.leave&&p.isActive&&selectedBranch.isActive&&<button disabled={busy} onClick={()=>save('leave',{employeeId:p.id,branchId:branch,shiftDay:d.shiftDay,remove:true})}>Undo leave</button>}</td>
            <td>{money(d.fine)}</td></tr>))}</tbody></table>
      </section>)}
    </div>
  </Layout>;
}
