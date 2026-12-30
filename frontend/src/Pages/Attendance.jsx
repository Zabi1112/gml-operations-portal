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
      await request(path,data);
      if(path==='leave')setMonth(data.shiftDay.slice(0,7));
      else setMe(null);
    }catch(e){setError(e.response?.data?.message||e.message||'Unable to confirm attendance. Check the record before retrying.');}
    finally{setRefresh(v=>v+1);setBusy(false);}
  }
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
          <select aria-label="Employee" value={employee} onChange={e=>setEmployee(e.target.value)}>
            <option value="">All employees</option>
            {staff.map(p=><option key={p.id} value={p.id}>{p.name} (#{p.id})</option>)}
          </select>
          <button onClick={()=>{setError('');setRefresh(v=>v+1);}}>Refresh</button>
        </div>
        {employee&&shown[0]?.isActive&&selectedBranch.isActive&&<div className="att-controls">
          <label>Leave date <input type="date" value={date} max={me?.today} onChange={e=>setDate(e.target.value)}/></label>
          <button disabled={busy||!date} onClick={()=>save('leave',{employeeId:Number(employee),branchId:branch,shiftDay:date})}>Mark leave</button>
        </div>}
        <p>Select an employee to mark leave. Unmarked days incur no fine.</p>
        <table><thead><tr><th>Employee</th><th>Present</th><th>Late</th><th>Leaves</th><th>Deduction</th></tr></thead>
          <tbody>{shown.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.days.length-p.leaves}</td><td>{p.late}</td><td>{p.leaves}</td><td>{money(p.total)}</td></tr>)}</tbody></table>
        <h3>Shift records</h3>
        <table><thead><tr><th>Shift date</th><th>Employee</th><th>Check in</th><th>Check out</th><th>Status</th><th>Fine</th></tr></thead>
          <tbody>{shown.flatMap(p=>p.days.map(d=><tr key={p.id+d.shiftDay}>
            <td>{d.shiftDay}</td><td>{p.name}</td><td>{time(d.checkIn)} {d.inDistance!=null&&<small>({d.inDistance} m, +/- {d.inAccuracy} m)</small>}</td><td>{time(d.checkOut)} {d.outDistance!=null&&<small>({d.outDistance} m, +/- {d.outAccuracy} m)</small>}</td>
            <td>{d.leave?'Leave':d.isLate?'Late':'On time'} {d.leave&&p.isActive&&selectedBranch.isActive&&<button disabled={busy} onClick={()=>save('leave',{employeeId:p.id,branchId:branch,shiftDay:d.shiftDay,remove:true})}>Undo leave</button>}</td>
            <td>{money(d.fine)}</td></tr>))}</tbody></table>
      </section>)}
    </div>
  </Layout>;
}
