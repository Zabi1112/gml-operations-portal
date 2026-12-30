import test from "node:test";
import assert from "node:assert/strict";
import {handleUnauthorized} from "../src/session.js";

test("only a rejection of the active login clears session and redirects once",()=>{
  const data=new Map([["token","current"],["user","user"],["branchId","1"],["selectedBranch","branch"],["draft","keep"]]);
  const storage={getItem:k=>data.get(k),removeItem:k=>data.delete(k)};
  const redirects=[];
  const run=(status,auth)=>handleUnauthorized(status,auth,storage,{pathname:"/attendance",replace:url=>redirects.push(url)});
  for(const status of [403,503,undefined])run(status,"Bearer current");
  run(401,"Bearer previous");
  run(401,undefined);
  assert.equal(data.size,5);
  run(401,"Bearer current");
  run(401,"Bearer current");
  assert.deepEqual(redirects,["/login"]);
  assert.deepEqual([...data],[["draft","keep"]]);
});
