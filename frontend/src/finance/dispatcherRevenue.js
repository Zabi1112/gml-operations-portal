export function dispatcherPool(rows,{type,value,rate,revenuePKR}) {
 if(Array.isArray(rows)&&rows.some(r=>r?.generatedUSD!==undefined))return rows.reduce((sum,r)=>sum+Math.round(Number(r?.generatedUSD||0)*0.025*Number(value||0)/100*Number(rate||0)*100),0)/100;
 return Math.round((type==='ABSOLUTE'?Number(value||0):Number(revenuePKR||0)*Number(value||0)/100)*100)/100;
}
