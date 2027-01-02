const test=require('node:test');
const assert=require('node:assert/strict');
const {clock,summarize}=require('../src/utils/attendance');
test('Pakistan 2 AM checkout belongs to previous month shift',()=>{
 assert.deepEqual(clock(new Date('2027-01-01T02:00:00+05:00')),{today:'2027-01-01',shiftDay:'2026-12-31'});
 assert.equal(clock(new Date('2027-01-01T17:00:00+05:00')).shiftDay,'2027-01-01');
});
test('separate monthly allowances, exact cutoff, and leave reversal',()=>{
 const rows=Array.from({length:7},(_,i)=>{
   const shiftDay='2026-12-0'+(i+1);
   return i>=4?{shiftDay,leave:true}:{shiftDay,checkIn:new Date(shiftDay+'T17:15:0'+i+'+05:00')};
 });
 const result=summarize([...rows].reverse());
 assert.equal(result.late,3);
 assert.equal(result.leaves,3);
 assert.deepEqual(result.days.map(d=>d.fine),[0,0,0,1000,0,0,1500]);
 assert.equal(result.total,2500);
 assert.equal(summarize(rows.slice(0,6)).total,1000);
});

test('excusing an early occurrence restores the monthly allowance and undo restores the fine',()=>{
 const rows=[1,2,3].map(i=>({shiftDay:'2026-12-0'+i,checkIn:new Date('2026-12-0'+i+'T18:00:00+05:00')}));
 rows[0].corrections=[{type:'late-exception',excused:true}];
 const report=summarize(rows);
 assert.equal(report.late,2);
 assert.equal(report.total,0);
 assert.equal(report.days[0].excused,true);
 rows[0].corrections.push({type:'late-exception',excused:false});
 assert.equal(summarize(rows).total,1000);
});
