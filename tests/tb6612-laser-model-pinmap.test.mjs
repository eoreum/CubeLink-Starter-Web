import test from 'node:test';
import assert from 'node:assert/strict';
import {errors,generate,standbyPins,Simulation} from '../preview-1.9.8/engine.js';
import {connectionPlan,wiringSvg} from '../preview-1.9.8/wiring.js';
import {LiveRunner,LIVE_VERSION} from '../preview-1.9.8/live-runner.js';
import {parseProject,serializeProject} from '../preview-1.9.8/project-store.js';

const motor=(channel,en,in1,in2,stby='4')=>({type:'motor',driver:'TB6612FNG',channel,en,in1,in2,stby,direction:'forward',speed:100});
const project=()=>({board:'uno',setup:[],loop:[motor('A','5','7','8'),motor('B','6','9','10')]});
test('TB6612 source pin map agrees across validation, code and diagram',()=>{
 const p=project();assert.deepEqual(errors(p),[]);assert.deepEqual(standbyPins(p),['4']);
 const code=generate(p);assert.match(code,/clMotor\(5, 7, 8, 1, 100\)/);assert.match(code,/clMotor\(6, 9, 10, 1, 100\)/);
 assert.ok(code.indexOf('digitalWrite(4, LOW)')<code.indexOf('pinMode(5, OUTPUT)'));
 assert.ok(code.indexOf('digitalWrite(4, HIGH)')>code.indexOf('pinMode(10, OUTPUT)'));
 const plan=connectionPlan(p);assert.deepEqual(plan.components.map(c=>c.nets.map(n=>[n.source,n.terminal])),[[['D5','PWMA'],['D7','AIN1'],['D8','AIN2'],['D4','STBY']],[['D6','PWMB'],['D9','BIN1'],['D10','BIN2'],['D4','STBY']]]);
 const diagram=wiringSvg(p).body;assert.equal((diagram.match(/data-driver="TB6612FNG"/g)||[]).length,1);assert.match(diagram,/AO1 \/ AO2/);assert.match(diagram,/BO1 \/ BO2/);assert.match(diagram,/data-wire="D4"/);
 assert.deepEqual(parseProject(serializeProject(p)),p);
 const sim=new Simulation(p);sim.execute(p.loop);assert.equal(sim.motors['5'].speed,100);assert.equal(sim.motors['6'].speed,100);
});
test('old TB6612 projects keep wired-high standby and original motor pins',()=>{
 const p=project();delete p.loop[0].stby;delete p.loop[1].stby;p.loop[1].in1='4';p.loop[1].in2='12';
 assert.deepEqual(errors(p),[]);assert.deepEqual(standbyPins(p),[]);
 assert.equal(connectionPlan(p).components[0].nets[3].source,'5V');
 assert.match(generate(p),/clMotor\(6, 4, 12, 1, 100\)/);
});
test('standby conflicts and inconsistent standby mapping are rejected',()=>{
 const p=project();p.loop[1].stby='11';assert.ok(errors(p).some(e=>e.includes('STBY')));
 p.loop[1].stby='4';p.loop.push({type:'write',pin:'4',state:'HIGH'});assert.ok(errors(p).some(e=>e.includes('STBY')));
});
test('live starts with both motor outputs stopped before STBY high, then resets',async()=>{
 const calls=[];let runner;runner=new LiveRunner({request:async c=>{calls.push(c);if(c==='CL:HELLO')return 'CL:LIVE:'+LIVE_VERSION;if(c==='MT,6,9,10,1,100')runner.active=false;return 'CL:OK'}});
 await runner.start(project());assert.deepEqual(calls.slice(0,7),['CL:HELLO','CL:RESET','PM,4,OUT','DW,4,0','MT,5,7,8,0,0','MT,6,9,10,0,0','DW,4,1']);assert.equal(calls.at(-1),'CL:RESET');
});
