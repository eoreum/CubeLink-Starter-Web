import test from 'node:test';
import assert from 'node:assert/strict';
import { ensureLiveFirmware } from '../bridge/server.mjs';
import { LiveRunner } from '../live-runner.js';

const target = { profile:'uno', port:'COM14', fqbn:'arduino:avr:uno' };
const noFlash = async () => assert.fail('Existing firmware must not be flashed');
const probe = version => async () => ({present:Boolean(version), version});

test('desktop probe protection handles both versions and rejects unidentified firmware', async () => {
 const previous = process.env.CUBELINK_BRIDGE_VERSION;
 process.env.CUBELINK_BRIDGE_VERSION = '1.3.3';
 try {
  for(const version of ['1.1.0','1.2.0','1.2.0-dual1']) {
   assert.equal((await ensureLiveFirmware(target,noFlash,probe(version))).installed,false);
  }
  for(const version of ['', '1.2.0', 'unsupported']) {
   await assert.rejects(ensureLiveFirmware({...target,requireDual:true},noFlash,probe(version)),/호환되지 않는/);
  }
  await assert.rejects(ensureLiveFirmware(target,noFlash,probe('')),/호환되지 않는/);
 } finally {
  if(previous===undefined)delete process.env.CUBELINK_BRIDGE_VERSION;
  else process.env.CUBELINK_BRIDGE_VERSION=previous;
 }
});

test('dual-mode run arms, drives only the LED test pin, and resets on stop', async () => {
 const commands=[];
 const runner=new LiveRunner({request:async command=>{
  commands.push(command);
  if(command==='DW,12,1')runner.stop();
  return command==='CL:HELLO'?'CL:LIVE:1.2.0-dual1':'CL:OK';
 }});
 await runner.start({board:'uno',setup:[{type:'mode',pin:'12',mode:'OUTPUT'},{type:'write',pin:'12',state:'HIGH'}],loop:[]});
 assert.deepEqual(commands,['CL:HELLO','CL:RESET','CL:ARM','PM,12,OUT','DW,12,1','CL:RESET']);
});
