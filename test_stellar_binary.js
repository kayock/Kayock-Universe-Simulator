const {test}=require('node:test');
const assert=require('node:assert/strict');
const {evaluate}=require('./stellar-binary');
test('equal mass and order-invariant chirp mass',()=>{
  assert.ok(Math.abs(evaluate({massA:30,massB:30}).chirp-30/2**.2)<1e-10);
  assert.equal(evaluate({massA:36,massB:29}).chirp,evaluate({massA:29,massB:36}).chirp);
});
test('unequal masses lower chirp mass at fixed total',()=>{
  assert.ok(evaluate({massA:10,massB:50}).chirp<evaluate({massA:30,massB:30}).chirp);
  assert.throws(()=>evaluate({massA:0,massB:20}),RangeError);
});
