import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../preview-1.9.8/part-research.js',import.meta.url),'utf8');const {publicPartSources}=await import('../preview-1.9.8/part-research.js');
test('public repository search requires no credentials and returns candidates only',async()=>{const found=await publicPartSources('A4988',async(url,opts)=>{assert.equal(new URL(url).hostname,'api.github.com');assert.equal(opts.credentials,'omit');assert.equal(opts.headers.Authorization,undefined);return {ok:true,json:async()=>({items:[{full_name:'example/driver',description:'candidate'},{full_name:'bad/<script>'}]})}});assert.deepEqual(found,[{name:'example/driver',source:'https://github.com/example/driver',spec:'candidate',libraryCandidate:true}])});
test('rate limit is reported',async()=>assert.rejects(publicPartSources('A4988',async()=>({ok:false,status:429})),/한도/));
test('mixed Korean queries keep model and English variant; Korean-only queries stay intact', async () => {
  for (const [input, expected] of [
    ['온도 센서 DS18B20', 'DS18B20'],
    ['거리 센서 HC-SR04 Plus', 'HC-SR04 Plus'],
    ['회전 가변저항', '회전 가변저항'],
  ]) {
    await publicPartSources(input, async url => {
      assert.equal(new URL(url).searchParams.get('q'), expected + ' Arduino in:name,description,readme');
      return {ok: true, json: async () => ({items: []})};
    });
  }
});
