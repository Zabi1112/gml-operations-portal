import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {dispatcherPool} from '../src/finance/dispatcherRevenue.js';
const require=createRequire(import.meta.url),backend=require('../../backend/src/utils/dispatcherRevenue');
test('frontend preview and backend agree on two-stage dispatcher commission',()=>{
 for(const rows of [[{generatedUSD:1000}],[{generatedUSD:1000.25},{generatedUSD:2345.67}],[],[{amount:200}]]){
 const options={type:'PERCENTAGE',value:25,rate:280,revenuePKR:278600};
 assert.equal(dispatcherPool(rows,options),backend.dispatcherPool(rows,options));
 }
 assert.equal(dispatcherPool([{generatedUSD:1000}],{type:'PERCENTAGE',value:25,rate:280,revenuePKR:278600}),1750);
});
