const test=require('node:test'),assert=require('node:assert/strict');
const {dispatcherRows}=require('../src/utils/dispatcherRevenue');
const ds=[1,2,3].map(id=>({id,name:'Dispatcher '+id}));
const options={type:'PERCENTAGE',value:25,rate:280,revenuePKR:28000,poolPKR:7000};
const rows=[50,28,22].map((generatedUSD,i)=>({dispatcherId:i+1,generatedUSD,amount:999999}));
test('50/28/22 revenue calculates server-owned 25% payouts in PKR',()=>{
 const result=dispatcherRows(rows,ds,options);
 assert.deepEqual(result.map(r=>r.amountPKR),[3500,1960,1540]);
 assert.deepEqual(result.map(r=>r.commissionUSD),[12.5,7,5.5]);
 assert.equal(result.reduce((s,r)=>s+r.amountPKR,0),7000);
});
test('rejects mismatches, duplicate or missing dispatchers and invalid inputs',()=>{
 for(const bad of [[...rows.slice(0,2)], [...rows,rows[0]], [{dispatcherId:99,generatedUSD:100}], [{dispatcherId:1,generatedUSD:-100}], [{dispatcherId:1,generatedUSD:''}], [null]]) assert.throws(()=>dispatcherRows(bad,ds,options));
 for(const override of [{rate:0},{type:'ABSOLUTE'},{value:101},{value:NaN}]) assert.throws(()=>dispatcherRows(rows,ds,{...options,...override}));
});
test('legacy PKR rows remain supported',()=>assert.deepEqual(dispatcherRows([{dispatcherId:1,amount:3500}],ds,options),[{dispatcherId:1,name:'Dispatcher 1',amountPKR:3500}]));
test('rounding reconciles to pool and percentage/rate changes recalculate',()=>{
 const result=dispatcherRows(rows,ds,{...options,rate:271.98,revenuePKR:27198,poolPKR:6799.5});
 assert.equal(result.reduce((s,r)=>s+Math.round(r.amountPKR*100),0),679950);
 assert.equal(dispatcherRows([{dispatcherId:1,generatedUSD:100}],ds,{...options,value:30,poolPKR:8400})[0].amountPKR,8400);
});
