import test from 'node:test';
import assert from 'node:assert/strict';
import {groupInvoiceLoads} from '../src/invoices/groupLoads.js';
test('invoice groups three interleaved drivers without changing loads or totals',()=>{
 const loads=[{driverId:1,driverName:'Alex',loadAmount:100},{driverId:2,driverName:'Blake',loadAmount:200},{driverId:1,driverName:'Alex',loadAmount:300},{driverId:3,driverName:'Casey',loadAmount:400}];
 const before=JSON.stringify(loads),groups=groupInvoiceLoads(loads);
 assert.deepEqual(groups.map(g=>[g.name,g.loads.length]),[['Alex',2],['Blake',1],['Casey',1]]);
 assert.equal(groups.flatMap(g=>g.loads).reduce((sum,l)=>sum+l.loadAmount,0),1000);
 assert.equal(JSON.stringify(loads),before);
});
test('same-name drivers with different IDs remain separate and old loads are not assigned arbitrarily',()=>{
 const groups=groupInvoiceLoads([{driverId:1,driverName:'Alex'},{driverId:2,driverName:'Alex'},{driverName:'Historical driver'},{pickup:'Unknown load'}]);
 assert.equal(groups.length,4);assert.equal(groups[3].name,'Driver not recorded');assert.deepEqual(groupInvoiceLoads([]),[]);
});

import {invoiceDriverName} from '../src/invoices/groupLoads.js';
test('selected driver overrides legacy combined names, including string IDs',()=>{
 const drivers=[{id:1,name:'ISAAC ISAYA'},{id:2,name:'MALENGA'},{id:3,name:'JUMA'}];
 const legacy={driverId:'1',driverName:'ISAAC ISAYA, MALENGA, JUMA'};
 assert.equal(invoiceDriverName(legacy,drivers),'ISAAC ISAYA');
 assert.equal(invoiceDriverName({...legacy,driverId:2},drivers),'MALENGA');
 assert.equal(invoiceDriverName({driverId:99,driverName:'Historical driver'},drivers),'Historical driver');
 assert.equal(invoiceDriverName({},drivers),'');
});

test('driver gross subtotals sum only their loads in cents, including unassigned loads',()=>{
 const groups=groupInvoiceLoads([
  {driverId:1,driverName:'Alex',loadAmount:'1700.25',dispatchAmount:170.025},
  {driverId:2,driverName:'Blake',loadAmount:800},
  {driverId:1,driverName:'Alex',loadAmount:'299.85'},
  {loadAmount:125.50}, {loadAmount:null}
 ]);
 assert.deepEqual(groups.map(g=>[g.name,g.totalGross]),[['Alex',2000.10],['Blake',800],['Driver not recorded',125.50]]);
});
