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
  return {dispatcherId:Number(dispatcher.id),name:dispatcher.name,...(generated?{generatedUSD:n,commissionUSD:Math.round(n*Number(value))/100,percent:Number(value)}:{}),amountPKR:generated?cents(n*Number(value)/100*Number(rate))/100:n};
 });
 if(generated){
  const sum=result.reduce((s,r)=>s+cents(r.generatedUSD),0),target=cents(Number(revenuePKR)/Number(rate));
  if(sum!==target)fail('Dispatcher revenue must total $'+(target/100).toFixed(2)+' for this settlement.');
  const difference=cents(poolPKR)-result.reduce((s,r)=>s+cents(r.amountPKR),0);
  if(result.length&&Math.abs(difference)>Math.ceil(Number(rate)/100)+result.length+1)fail('Dispatcher calculation does not match the settlement.');
  if(result.length){const largest=result.reduce((best,r)=>r.generatedUSD>best.generatedUSD?r:best,result[0]);largest.amountPKR=(cents(largest.amountPKR)+difference)/100;}
 }
 if(result.reduce((s,r)=>s+cents(r.amountPKR),0)>cents(poolPKR))fail('Dispatcher splits exceed the dispatcher total.');
 return result;
}
module.exports={dispatcherRows};
