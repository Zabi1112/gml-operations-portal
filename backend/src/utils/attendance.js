// Pakistan has a fixed UTC+5 offset. Noon separates consecutive night shifts.
function clock(now) {
  const local = new Date(now.getTime() + 5 * 3600000).toISOString();
  return {
    today: local.slice(0,10),
    shiftDay: new Date(now.getTime() - 7 * 3600000).toISOString().slice(0,10)
  };
}

function summarize(records) {
  let late = 0, leaves = 0;
  const days = [...records].sort((a,b)=>a.shiftDay.localeCompare(b.shiftDay)).map(row=>{
    const arrivedLate = !row.leave && row.checkIn > new Date(row.shiftDay+'T17:15:00+05:00');
    const last = row.corrections?.at(-1);
    const excused = arrivedLate && last?.type === 'late-exception' && last.excused === true;
    const isLate = arrivedLate && !excused;
    let fine = 0;
    if (row.leave && ++leaves > 2) fine = 1500;
    if (isLate && ++late > 2) fine = 1000;
    return {...row, isLate, excused, fine};
  });
  return {days,late,leaves,total:days.reduce((sum,d)=>sum+d.fine,0)};
}
function validPoint(point) {
  return point && Number.isFinite(point.latitude) && Math.abs(point.latitude)<=90 &&
    Number.isFinite(point.longitude) && Math.abs(point.longitude)<=180 &&
    Number.isFinite(point.accuracy) && point.accuracy>0 && point.accuracy<=50;
}
function distanceMeters(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((a.latitude-b.latitude)*rad/2)**2 +
    Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
module.exports = {clock,summarize,validPoint,distanceMeters};
