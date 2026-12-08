const {test}=require('node:test');
const assert=require('node:assert/strict');
const {evaluate}=require('./stellar-feeding');
test('retained hydrogen changes stellar class',()=>{
  const r=evaluate({mass:.42,gas:.38,retained:85});
  assert.equal(r.headline,'Orange dwarf range');
  assert.deepEqual(r.metrics[2],['Final mass','0.743 M☉']);
});
test('no retained gas means no mass gain',()=>{
  const r=evaluate({mass:.20,gas:1,retained:0});
  assert.equal(r.headline,'Still a red dwarf');
  assert.deepEqual(r.metrics[2],['Final mass','0.200 M☉']);
});
test('recognizes a Sun-like final mass and rejects invalid input',()=>{
  assert.equal(evaluate({mass:.50,gas:.60,retained:85}).headline,'Sun-like mass');
  assert.throws(()=>evaluate({mass:.2,gas:.1,retained:101}),RangeError);
});
