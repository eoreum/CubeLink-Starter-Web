import test from 'node:test';
import assert from 'node:assert/strict';
import {connectBridge,compileSketch} from '../preview-1.9.8/hardware-bridge.js';

test('bridge handshake and a restarted server recover token once without repeating other failures',async()=>{
 const original=globalThis.fetch, calls=[];let current='initial', fail=null, portsOnce=true;
 globalThis.fetch=async req=>{
  const pathname=new URL(req.url).pathname,auth=req.headers.get('X-CubeLink-Token');calls.push({pathname,auth});
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
  if(pathname==='/health'){assert.equal(auth,null);return reply({ok:true,bridgeVersion:'1.3.3',cliAvailable:true});}
  if(pathname==='/session'){assert.equal(auth,null);return reply({token:current});}
  if(pathname==='/ports'&&portsOnce){portsOnce=false;current='new-session';}
  if(auth!==current)return reply({error:'브리지 세션을 다시 연결하세요.'},401);
  if(pathname==='/ports')return reply({ports:[{address:'COM4'}]});
  if(pathname==='/compile'&&fail==='network')throw new TypeError('Failed to fetch');
  if(pathname==='/compile'&&fail==='server')return reply({error:'compile failed'},500);
  if(pathname==='/compile')return reply({ok:true,output:'compiled'});
  throw Error('unexpected '+pathname);
 };
 try{
  const result=await connectBridge();assert.equal(result.health.bridgeVersion,'1.3.3');assert.equal(result.ports[0].address,'COM4');
  current='restarted';const result2=await compileSketch({profile:'uno',source:'void setup(){} void loop(){}'});
  assert.equal(result2.output,'compiled');
  assert.equal(calls.filter(x=>x.pathname==='/compile').length,2);
  fail='server';await assert.rejects(compileSketch({profile:'uno',source:'x'}),/compile failed/);
  fail='network';await assert.rejects(compileSketch({profile:'uno',source:'x'}),/로컬 네트워크/);
  assert.equal(calls.filter(x=>x.pathname==='/compile').length,4);
 }finally{globalThis.fetch=original;}
});
