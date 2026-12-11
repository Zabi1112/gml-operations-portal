function dispatcherPool(rows,{type,value,rate,revenuePKR}) {
 if(Array.isArray(rows)&&rows.some(r=>r?.generatedUSD!==undefined))return rows.reduce((sum,r)=>sum+Math.round(Number(r?.generatedUSD||0)*0.025*Number(value||0)/100*Number(rate||0)*100),0)/100;
 return Math.round((type==='ABSOLUTE'?Number(value||0):Number(revenuePKR||0)*Number(value||0)/100)*100)/100;
}
function dispatcherRows(rows,dispatchers,{type,value,rate,revenuePKR,poolPKR}){
 const fail=message=>{throw Object.assign(Error(message),{status:400});};
 const cents=n=>Math.round(Number(n)*100);
 if(!Array.isArray(rows)||rows.length>100)fail('Invalid dispatcher rows.');
 if(rows.some(r=>!r||typeof r!=='object'))fail('Invalid dispatcher row.');
 if(!Number.isFinite(Number(poolPKR))||Number(poolPKR)<0)fail('Invalid dispatcher pool.');
 const generated=rows.some(r=>r.generatedUSD!==undefined);
 if(generated&&(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100||!Number.isFinite(Number(revenuePKR))||Number(revenuePKR)<0))fail('Invalid dispatcher percentage or revenue.');
 if(generated&&(type!=='PERCENTAGE'||!Number.isFinite(Number(rate))||Number(rate)<=0))fail('Revenue-based dispatcher splits require a percentage and a valid USD rate.');
 const seen=new Set();
 const result=rows.map(r=>{
  const dispatcher=dispatchers.find(d=>Number(d.id)===Number(r.dispatcherId));
  if(!dispatcher||seen.has(Number(dispatcher.id)))fail('Choose each dispatcher once from this branch.');seen.add(Number(dispatcher.id));
  const input=generated?r.generatedUSD:(r.amount??r.amountPKR),n=Number(input);
  if(input===''||input==null||!Number.isFinite(n)||n<0||n>1e9||Math.abs(n*100-cents(n))>.00001)fail('Enter a valid dispatcher '+(generated?'revenue in USD':'amount in PKR')+' (up to two decimals).');
  return {dispatcherId:Number(dispatcher.id),name:dispatcher.name,...(generated?{generatedUSD:n,grossRatePercent:2.5,serviceRevenueUSD:Math.round(n*0.025*100)/100,commissionUSD:Math.round(n*0.025*Number(value))/100,percent:Number(value)}:{}),amountPKR:generated?cents(n*0.025*Number(value)/100*Number(rate))/100:n};
 });
 if(generated){
  const expected=dispatcherPool(rows,{type,value,rate,revenuePKR});
  if(cents(expected)!==cents(poolPKR))fail('Dispatcher total must equal gross x 2.5% x dispatcher percentage x USD rate.');
 }
 if(result.reduce((s,r)=>s+cents(r.amountPKR),0)>cents(poolPKR))fail('Dispatcher splits exceed the dispatcher total.');
 return result;
}
module.exports={dispatcherRows,dispatcherPool};
