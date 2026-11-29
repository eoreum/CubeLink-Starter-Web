import test from 'node:test';import assert from 'node:assert/strict';import {matchDocumented} from '../preview-1.9.8/part-catalog.js';
test('product model can be matched inside Korean product names',()=>{assert.equal(matchDocumented('조도센서 모듈 KY-018')[0].type,'analog');assert.equal(matchDocumented('KY037 마이크')[0].type,'sound');assert.equal(matchDocumented('B10K')[0].type,'pot');assert.deepEqual(matchDocumented('unknown A4988'),[]);assert.deepEqual(matchDocumented(''),[])});

test('model searches match reordered Korean words and exclude similar numbered models',async()=>{
  const {matchesPart}=await import('../preview-1.9.8/part-catalog.js');
  assert.ok(matchesPart('초음파 센서 HC-SR04','HC-SR04 초음파 거리센서'));
  assert.ok(matchesPart('서보 SG90 모터','SG90 MG90S 서보모터'));
  assert.ok(matchesPart('초음파 센서','HC-SR04 초음파 거리센서'));
  assert.equal(matchesPart('센서 TMP360','TMP36 온도 센서'),false);
  assert.equal(matchDocumented('KY-0180 조도 센서').length,0);
});
