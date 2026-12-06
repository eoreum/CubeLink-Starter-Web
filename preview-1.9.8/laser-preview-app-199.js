import {initParts} from './parts.js?v=apply5';
import {LiveChannel,LiveRunner,LIVE_VERSION,liveIssues} from './live-runner.js?v=tb6612-map1';
import {boards,pins,key,errors,warnings,generate,Simulation,examples,blockCount,walkProject} from './engine.js?v=tb6612-map1';
import {registerBlocks,toModel,fromModel,connectedIds,orphanCount,toolbox} from './laser-preview-editor-199.js?v=d12test3';
import {initLayout} from './layout.js?v=1.9.5-web-layout';
import {parseProject,serializeProject} from './project-store.js?v=tb6612-map1';
import {lessons,missionOrder} from './lessons.js?v=1.9.6-motor';
import {connectionPlan,renderWiring} from './wiring.js?v=tb6612-map1';
import {initCircuitView} from './circuit-view.js?v=motor-view';
import {PRACTICE_KEY,blankProject,answerProject} from './practice.js?v=1.9.6-motor';
import {initAiMaker} from './ai-maker-ui.js?v=1.7.1-ai-modes';
import {initHardwareUpload} from './hardware-ui.js?v=direct-live1';
const $=id=>document.getElementById(id);
let activeMission='ledOn',diagramSignature='',completed=new Set();
let project=blankProject('ledOn'),sim=null,running=false,timer,phase='setup',index=0,port=null,reader=null,writer=null,connecting=false,closing=false;
function freshInputs(){return {analog:{A0:512,A1:512,A2:512},digital:{},distance:100,temperature:25,humidity:50}}
let inputs=freshInputs(),logs={sim:[],hardware:[]};
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.display='none',3500)}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function optionSelect(values,value){const s=el('select');values.forEach(v=>{const o=el('option','',v);o.value=v;s.append(o)});s.value=value;if(s.selectedIndex<0){const o=el('option','',value+' (지원 안 됨)');o.value=value;s.append(o);s.value=value}return s}
function stop(){liveRunner.stop().catch(()=>{});running=false;clearTimeout(timer);$('run').disabled=false;$('stop').disabled=true;$('simStatus').textContent='● 정지';workspace?.highlightBlock(null);sim=null;updateCircuit()}
let refreshParts=()=>{};let workspace,answerWorkspace=null,loading=false,modelSignature='';
function autosave(){try{project.mission=activeMission;localStorage.setItem(PRACTICE_KEY,serializeProject(project));localStorage.setItem(PRACTICE_KEY+':'+activeMission,serializeProject(project));$('saveStatus').textContent='자동 저장됨';}catch{$('saveStatus').textContent='파일로 저장해 주세요';}}
function restore(){try{const text=localStorage.getItem(PRACTICE_KEY);if(text){project=parseProject(text);activeMission=project.mission||missionOrder.find(id=>JSON.stringify(examples[id])===JSON.stringify(project))||'blink';project.mission=activeMission;$('saveStatus').textContent='지난 작업 복원됨';}}catch{project=blankProject('ledOn');activeMission='ledOn';$('saveStatus').textContent='복원 실패 · 빈 풀이로 시작';}}
function loadEditor(){loading=true;Blockly.Events.disable();try{fromModel(Blockly,workspace,project);workspace.clearUndo();modelSignature=JSON.stringify(project)}finally{Blockly.Events.enable();loading=false}Blockly.svgResize(workspace);workspace.scrollCenter();}
function initEditor(){registerBlocks(Blockly,()=>project.board);workspace=Blockly.inject('blocklyEditor',{toolbox:toolbox(),renderer:'geras',sounds:false,trashcan:false,media:'vendor/media/',grid:{spacing:20,length:3,colour:'#ccc',snap:true},zoom:{controls:false,wheel:true,startScale:.8,maxScale:1.5,minScale:.4,scaleSpeed:1.1},move:{scrollbars:true,drag:true,wheel:true}});loadEditor();workspace.addChangeListener(e=>{if(loading||e.isUiEvent)return;const next={...toModel(workspace,project.board),mission:activeMission};const signature=JSON.stringify(next);if(signature!==modelSignature){stop();project=next;modelSignature=signature;render();autosave()}else updateIssues()});new ResizeObserver(()=>Blockly.svgResize(workspace)).observe($('blocklyEditor'));}
function updateIssues(){const err=errors(project),warn=warnings(project),loose=orphanCount(workspace);if(loose)warn.push(loose+'개 블록이 setup/loop에 연결되지 않아 실행·코드 생성·프로젝트 저장에서 제외됩니다');$('issues').textContent=err.length?'⚠ '+err.join(' · '):warn.length?'⚠ '+warn.join(' · '):'✓ 실행 준비 완료 · 블록을 setup/loop 안에 끼워 넣으세요';$('issues').className=err.length||warn.length?'':'ok';}
function render(){if(activeMission==='free')$('wiringMode').value='mine'; $('example').value=activeMission==='free'?'' : activeMission;$('board').value=project.board;$('blockCount').textContent=blockCount(project)+' BLOCKS';const err=errors(project),warn=warnings(project);$('issues').textContent=err.length?'⚠ '+err.join(' · '):warn.length?'⚠ '+warn.join(' · '):'✓ 실행 준비 완료 · Studio 방식으로 센서값과 변수를 연결했습니다';$('issues').className=err.length||warn.length?'':'ok';$('run').disabled=err.length>0||project.setup.length+project.loop.length===0;$('download').disabled=err.length>0;$('copy').disabled=err.length>0;$('code').textContent=err.length?'// 블록의 핀 또는 값을 수정하세요.\n// '+err.join('\n// '):generate(project);const watch=$('watchPin').value;const opts=pins(project.board);$('watchPin').replaceChildren(...opts.map(p=>{const o=el('option','',p.startsWith('A')?p:'D'+p);o.value=p;return o}));$('watchPin').value=opts.includes(watch)?watch:'13';renderInputs();updateCircuit();updateIssues()}
function renderInputs(){const host=$('inputs');host.replaceChildren();const title=el('div','eyebrow','가상 센서 입력 · 실행 중 조절 가능');host.append(title);const all=walkProject(project),analog=[...new Set(all.filter(b=>['analogRead','ldr','pot','sound','joystickAxis'].includes(b.type)).map(b=>b.pin))],digital=[...new Set(all.filter(b=>['button','digitalRead','pir','tilt'].includes(b.type)).map(b=>b.pin))];
function slider(label,value,min,max,change){const row=el('div','input-row'),l=el('label','',label),out=el('output','',value),input=el('input');input.type='range';input.min=min;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',label);l.append(out);row.append(l,input);input.oninput=()=>{out.textContent=input.value;change(Number(input.value));updateCircuit()};host.append(row)}
analog.forEach(pin=>{inputs.analog[pin]??=512;slider(pin+(' · 센서 입력 (ADC)'),inputs.analog[pin],0,1023,v=>inputs.analog[pin]=v)});
digital.forEach(pin=>{const row=el('div','input-row'),label=el('label','',pin+' · 디지털 / 버튼'),s=optionSelect(['auto','0','1'],String(inputs.digital[pin]??'auto'));s.options[0].textContent='미연결 (풀업 / 기본값)';s.options[1].textContent='GND · 누름 (0)';s.options[2].textContent='5V · HIGH (1)';s.setAttribute('aria-label',pin+' 버튼 입력');s.onchange=()=>{if(s.value==='auto')delete inputs.digital[pin];else inputs.digital[pin]=Number(s.value)};row.append(label,s);host.append(row)});
if(all.some(b=>['temperature','dhtTemperature'].includes(b.type)))slider('온도 (°C)',inputs.temperature,-20,80,v=>inputs.temperature=v);
if(all.some(b=>b.type==='dhtHumidity'))slider('습도 (%)',inputs.humidity,0,100,v=>inputs.humidity=v);
if(all.some(b=>b.type==='ultrasonic')){slider('HC-SR04 · 거리 (cm)',inputs.distance,-1,400,v=>inputs.distance=v);host.append(el('p','muted','-1 = 반사파 없음 · 시리얼 출력 단위 cm'))}if(!analog.length&&!digital.length&&!all.some(b=>['ultrasonic','temperature','dhtTemperature','dhtHumidity'].includes(b.type)))host.append(el('p','muted','센서 블록을 추가하면 이곳에서 핀별 입력을 조절할 수 있습니다.'));host.append(el('p','muted','시뮬레이션만 조절합니다. 실제 USB 입력과 연결되지 않습니다.'))}
function updateCircuit(){
 const diagramProject=activeMission==='free'||$('wiringMode').value==='mine'?project:answerProject(activeMission,project.board);
 const registered=activeMission==='free'?(refreshParts.getRegistered?.()||[]):[];
 const signature=activeMission+'|'+JSON.stringify(diagramProject)+'|'+JSON.stringify(registered)+'|'+$('wiringMode').value;
 if(signature!==diagramSignature){
  const circuit=$('circuit');
  const empty=activeMission==='free'&&!connectionPlan(diagramProject,registered).components.length;
  circuit.style.display=empty?'none':'';
  $('expandCircuit').disabled=empty;
  if(empty){
   circuit.replaceChildren();
   if($('circuitDialog').open)$('circuitDialog').close();
  }else{
   const mine=activeMission==='free'||$('wiringMode').value==='mine';
   renderWiring(circuit,diagramProject,lessons[activeMission].title+(mine?' · 내 블록 연결도':' · 미션 배선 안내'),registered);
  }
  diagramSignature=signature;
 }
 for(const node of $('circuit').querySelectorAll('[data-led-pin]'))node.setAttribute('fill',sim?.outputs[key(project.board,node.dataset.ledPin)]?'#ffbb45':'#8c9ba0');
 for(const arm of $('circuit').querySelectorAll('[data-servo-arm]')){
  const angle=sim?.servos[key(project.board,arm.dataset.servoArm)];
  const label=$('circuit').querySelector('[data-servo-angle="'+arm.dataset.servoArm+'"]');
  const rotation='rotate('+(-(angle??90))+' 840 '+arm.dataset.pivotY+')';
  if(arm.getAttribute('transform')!==rotation)arm.setAttribute('transform',rotation);
  const text=angle===undefined?'—':angle+'°';
  if(label.textContent!==text)label.textContent=text;
 }
 const pin=$('watchPin').value||'13',state=sim?.outputs[key(project.board,pin)];
 for(const rotor of $('circuit').querySelectorAll('[data-rotor]')){
  const en=rotor.dataset.rotor,m=sim?.motors?.[en],moving=Boolean(m?.speed && m.direction!=='stop');
  const animation=moving?'clMotorSpin '+(1.8-1.5*m.speed/255).toFixed(2)+'s linear infinite '+(m.direction==='reverse'?'reverse':'normal'):'none';
  if(rotor.dataset.motion!==animation){rotor.style.animation=animation;rotor.dataset.motion=animation}
  const label=$('circuit').querySelector('[data-motor-label="'+en+'"]');
  const value=(moving?(m.direction==='reverse'?'역회전':'정회전'):(running?'정지':$('stop').disabled&&$('simStatus').textContent.includes('정지')?'정지':'대기'))+' · '+(moving?m.speed:0)+'/255';
  if(label.textContent!==value)label.textContent=value;
 }
 $('deviceReadout').textContent=[state===undefined?'':('LED '+pin+': '+(state?'HIGH':'LOW')),...Object.entries(sim?.motors||{}).map(([en,m])=>'DC EN'+en+' '+({forward:'정회전',reverse:'역회전',stop:'정지'}[m.direction])+' '+m.speed+'/255')].filter(Boolean).join(' · ');
 $('simClock').textContent=((sim?.time||0)/1000).toFixed(2)+' s';$('value').textContent='최근 값 = '+(sim?.value||0).toFixed(2);
}
function appendLog(source,line){logs[source].push(line);if(logs[source].length>300)logs[source].splice(0,logs[source].length-300);if($('monitorSource').value===source)showLogs()}
function showLogs(){$('serialLog').textContent=logs[$('monitorSource').value].join('\n');$('serialLog').scrollTop=$('serialLog').scrollHeight}
function tick(){if(!running)return;const list=sim.project[phase];if(index>=list.length){phase='loop';index=0;timer=setTimeout(tick,16);return}workspace.highlightBlock(connectedIds(workspace,phase)[index]||null);const before=sim.logs.length;const result=sim.step(list[index++]);if(result.error){appendLog('sim','⚠ '+result.error);$('simStatus').textContent='● 실행 중 · 출력 차단'}else $('simStatus').textContent='● 실행 중';sim.logs.slice(before).forEach(s=>appendLog('sim',s));sim.logs.length=0;sim.faults.length=0;updateCircuit();timer=setTimeout(tick,result.wait)}
$('run').onclick=()=>{if(errors(project).length||project.setup.length+project.loop.length===0)return;if(walkProject(project).some(n=>n.type==='motor'))$('wiringMode').value='mine';stop();sim=new Simulation(project,inputs);running=true;phase='setup';index=0;$('run').disabled=true;$('stop').disabled=false;appendLog('sim','── 새 실행 · setup → loop ──');tick()};$('stop').onclick=stop;$('watchPin').onchange=updateCircuit;$('board').onchange=()=>{stop();project.board=$('board').value;loadEditor();refreshParts();render();autosave()};$('loadExample').onclick=()=>$('resetMissionDialog').showModal();
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('download').onclick=()=>{if(errors(project).length)return;download('CubeLinkStarter.ino',generate(project),'text/plain;charset=utf-8')};$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(generate(project));toast('Arduino 코드를 복사했습니다')}catch{toast('복사 권한이 없습니다. .ino 저장을 사용하세요.')}};$('save').onclick=()=>download('CubeLinkStarter.json',serializeProject(project),'application/json');$('open').onclick=()=>$('file').click();$('file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>200000)throw Error('파일이 너무 큽니다');const p=parseProject(await file.text());autosave();stop();project=p;activeMission=p.mission||activeMission;project.mission=activeMission;loadEditor();render();showLesson();autosave();toast('프로젝트를 불러왔습니다')}catch(err){toast('불러오기 실패: '+err.message)}e.target.value=''};
$('help').onclick=()=>{showLesson();$('helpDialog').showModal()};$('example').onchange=()=>switchMission($('example').value);
function showLesson(){const lesson=lessons[activeMission],host=$('lessonContent');host.replaceChildren();host.append(el('div','lesson-kicker',lesson.time+' · 실습 안내'),el('h2','',lesson.title),el('p','',lesson.goal));for(const [heading,items]of [['준비 · 배선',lesson.wiring],['성공 확인',lesson.checks]]){host.append(el('h3','',heading));const list=el('ol');for(const item of items)list.append(el('li','',item));host.append(list)}const hints=el('details');hints.append(el('summary','','힌트 보기'));const hintList=el('ol');lesson.steps.forEach(item=>hintList.append(el('li','',item)));hints.append(hintList);host.append(hints,el('p','lesson-note',lesson.note));$('missionTask').textContent='미션 목표 · '+lesson.goal;$('lessonSummary').textContent=lesson.title+' · '+lesson.time;showProgress();}
$('closeHelp').onclick=()=>$('helpDialog').close();$('monitorSource').onchange=showLogs;$('clear').onclick=()=>{logs[$('monitorSource').value]=[];showLogs()};
const liveChannel=new LiveChannel(text=>{if(!writer)throw Error('USB 연결 필요');return writer.write(new TextEncoder().encode(text))});
const liveRunner=new LiveRunner({request:command=>liveChannel.request(command),log:line=>appendLog('hardware',line),onState:active=>{$('liveStart').disabled=active;$('liveStop').disabled=!active;$('send').disabled=active||!port;$('connection').textContent=active?'● 실제 보드 실행 중':'라이브 정지 · 보드 상태 확인';}});
let preparingLive=false;
// Reuse a single previously authorized port; never guess among multiple boards.
async function selectAuthorizedSerial(){
 let authorized=[];
 try{authorized=await navigator.serial.getPorts()}catch(error){appendLog('hardware','USB 권한 조회: '+error.message)}
 if(authorized.length===1)return authorized[0];
 return navigator.serial.requestPort();
}
async function prepareDirectLive(){
 if(!port){
  if(!('serial' in navigator)||!window.isSecureContext)throw Error('실시간 실행은 Chrome/Edge 데스크톱 HTTPS에서 USB 연결이 필요합니다.');
  const selected=await selectAuthorizedSerial();await openSerial(selected);
 }else if(liveChannel.failed){
  const selected=await disconnect();if(!selected)throw Error('USB를 다시 연결하세요.');await openSerial(selected);
 }
 await new Promise(resolve=>setTimeout(resolve,1800));
 const version=await liveChannel.request('CL:HELLO');
 if(version!==`CL:LIVE:${LIVE_VERSION}`)throw Error('라이브 펌웨어 설치가 필요합니다.');
 return version;
}
$('liveStart').onclick=async()=>{
 if(preparingLive||liveRunner.task||connecting||closing)return;
 const issues=liveIssues(project);if(issues.length){toast(issues.join(' · '));return}
 preparingLive=true;$('liveStart').disabled=true;
 try{
  stop();await liveRunner.stop().catch(()=>{});
  $('monitorSource').value='hardware';showLogs();
  $('connection').textContent='USB 펌웨어 확인 중…';
  try{await prepareDirectLive()}catch(error){
   if(error.name==='NotFoundError'){toast('USB 포트 선택을 취소했습니다.');return}
   appendLog('hardware','⚠ USB 펌웨어 확인: '+error.message);
   toast('실시간 펌웨어 준비가 필요합니다. 연결 창에서 확인하세요.');
   $('hardwareOpen').click();return;
  }
  appendLog('hardware','✓ 기존 라이브 펌웨어 확인 · 브리지 설치 없이 USB 직접 실행');
  await liveRunner.start(project);
 }catch(error){appendLog('hardware','⚠ '+error.message);toast(error.message)}
 finally{preparingLive=false;$('liveStart').disabled=Boolean(liveRunner.task);if(!liveRunner.task)connectionUI()}
};
$('liveStop').onclick=()=>liveRunner.stop().catch(()=>{});
function connectionUI(){ $('serialConnect').disabled=connecting||closing;$('serialConnect').textContent=port?'USB 연결 해제':'USB 시리얼 연결';$('connection').textContent=port?'연결됨 · 9600':'미연결';$('send').disabled=!port||closing||connecting||Boolean(liveRunner.task);}
async function disconnect(){await liveRunner.stop().catch(()=>{});liveChannel.close();if(closing)return null;const selected=port;closing=true;connectionUI();try{if(reader)await reader.cancel();if(writer){writer.releaseLock();writer=null}if(selected)await selected.close()}catch(err){appendLog('hardware','연결 종료: '+err.message)}finally{port=null;closing=false;connectionUI()}return selected}
async function receive(activePort){const decoder=new TextDecoder();let pending='';try{reader=activePort.readable.getReader();while(true){const {value,done}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});const lines=pending.split(/\r?\n/);pending=lines.pop();lines.forEach(s=>{if(!liveChannel.accept(s))appendLog('hardware',s)});if(pending.length>4096){appendLog('hardware',pending);pending=''}}pending+=decoder.decode();if(pending)appendLog('hardware',pending)}catch(err){if(!closing)appendLog('hardware','수신 오류: '+err.message)}finally{reader?.releaseLock();reader=null;if(!closing)await disconnect()}}
async function openSerial(selected,message='── 실제 USB 연결 · 9600 baud ──'){connecting=true;connectionUI();try{await selected.open({baudRate:9600});port=selected;liveChannel.failed=false;writer=port.writable.getWriter();$('monitorSource').value='hardware';appendLog('hardware',message);showLogs();receive(port);return true}catch(error){port=null;throw error}finally{connecting=false;connectionUI()}}
$('serialConnect').onclick=async()=>{if(port){await disconnect();return}if(!('serial'in navigator)||!window.isSecureContext){toast('Web Serial은 데스크톱 Chrome의 HTTPS 또는 localhost가 필요합니다');return}try{await openSerial(await selectAuthorizedSerial())}catch(err){toast(err.name==='NotFoundError'?'포트 선택을 취소했습니다':'연결 실패: '+err.message)}};
$('sendForm').onsubmit=async e=>{e.preventDefault();if(liveRunner.task)return;if(!writer){toast('실제 USB를 먼저 연결하세요');return}const text=$('serialText').value;try{await writer.write(new TextEncoder().encode(text+'\n'));appendLog('hardware','> '+text);$('serialText').value=''}catch(err){toast('전송 실패: '+err.message)}};
prepareMissions();initCircuitView();restore();initEditor();refreshParts=initParts({getProject:()=>project,getWorkspace:()=>workspace,baseToolbox:toolbox,onPartsChanged:()=>{diagramSignature='';updateCircuit()}});refreshParts();initLayout(workspace);render();showLesson();connectionUI();initAiMaker({getBoard:()=>project.board,applyProject:(next,mission)=>{autosave();stop();activeMission=mission;project=next;inputs=freshInputs();logs.sim=[];loadEditor();render();showLesson();autosave();appendLog('sim','── AI 기초 설계 적용 · '+lessons[mission].title+' ──')},toast});initHardwareUpload({getBoard:()=>project.board,stopLive:()=>liveRunner.stop(),getCode:()=>generate(project),getErrors:()=>errors(project),isSerialConnected:()=>Boolean(port),releaseSerial:disconnect,resumeSerial:async selected=>{await new Promise(resolve=>setTimeout(resolve,900));return openSerial(selected,'── 업로드 후 실제 USB 다시 연결 · 9600 baud ──')},selectHardwareMonitor:()=>{$('monitorSource').value='hardware';showLogs()},appendHardwareLog:line=>appendLog('hardware',line),toast});appendLog('sim','준비되었습니다. ▶ 시뮬레이션을 눌러 보세요.');

function prepareMissions(){
 $('freeMode').onclick=()=>{if(activeMission!=='free')switchMission('free')};
 $('missionMode').onclick=()=>{if(activeMission==='free')switchMission('ledOn')};
 $('example').replaceChildren(...missionOrder.map(id=>{const o=el('option','',lessons[id].title);o.value=id;return o}));
 try{const saved=JSON.parse(localStorage.getItem('cubelink-mission-progress-v1'));completed=new Set(Array.isArray(saved)?saved.filter(id=>missionOrder.includes(id)):[]);}catch{completed=new Set();}
 $('previousMission').onclick=()=>{const i=missionOrder.indexOf(activeMission);if(i>0)switchMission(missionOrder[i-1])};
 $('nextMission').onclick=()=>{const i=missionOrder.indexOf(activeMission);if(i<missionOrder.length-1)switchMission(missionOrder[i+1])};
 $('markMission').onclick=()=>{if(completed.has(activeMission))completed.delete(activeMission);else completed.add(activeMission);try{localStorage.setItem('cubelink-mission-progress-v1',JSON.stringify([...completed]))}catch{}showProgress()};
 $('cancelMissionReset').onclick=()=>$('resetMissionDialog').close();
 $('wiringMode').onchange=updateCircuit;
 $('viewAnswer').onclick=openAnswer;
 $('closeAnswer').onclick=()=>$('answerDialog').close();
 $('confirmMissionReset').onclick=()=>{$('resetMissionDialog').close();switchMission(activeMission,true)};
}
function showProgress(){const free=activeMission==='free';$('partOpen').hidden=!free;refreshParts();$('freeMode').setAttribute('aria-pressed',String(free));$('missionMode').setAttribute('aria-pressed',String(!free));for(const id of ['example','previousMission','nextMission','viewAnswer','markMission','missionProgress'])$(id).hidden=free;$('wiringMode').disabled=free;if(free){$('wiringMode').value='mine';$('loadExample').textContent='작업 비우기';return;}$('loadExample').textContent='풀이 비우기';const i=missionOrder.indexOf(activeMission);$('previousMission').disabled=i<=0;$('nextMission').disabled=i>=missionOrder.length-1;$('markMission').textContent=completed.has(activeMission)?'✓ 내 확인 완료':'□ 내 확인 완료';$('missionProgress').textContent=completed.size+'/'+missionOrder.length+' 확인';}
function switchMission(id,reset=false){
 if(!Object.hasOwn(examples,id))return;
 autosave();stop();activeMission=id;let restored=null;
 if(!reset)try{const text=localStorage.getItem(PRACTICE_KEY+':'+id);if(text)restored=parseProject(text);}catch{}
 project=restored||blankProject(id,project.board);project.mission=id;$('wiringMode').value=id==='free'?'mine':'mission';
 inputs=freshInputs();logs.sim=[];
 loadEditor();render();showLesson();autosave();appendLog('sim','── '+lessons[id].title+' · '+(restored?'내 풀이 복원':'빈 풀이 준비')+' ──');
 toast(restored?'이 미션의 내 풀이를 복원했습니다.':'빈 칸에 블록을 연결해 직접 풀어 보세요.');
}

function openAnswer(){
 if(activeMission==='free')return;
 const reference=answerProject(activeMission,project.board);
 $('answerTitle').textContent='참고 정답 · '+lessons[activeMission].title;
 $('answerCode').textContent=generate(reference);
 $('answerDialog').showModal();
 if(!answerWorkspace)answerWorkspace=Blockly.inject('answerBlocks',{readOnly:true,renderer:'geras',sounds:false,scrollbars:true,zoom:{controls:true,wheel:true,startScale:.8,maxScale:1.3,minScale:.35},move:{scrollbars:true,drag:true,wheel:true}});
 Blockly.Events.disable();try{fromModel(Blockly,answerWorkspace,reference);}finally{Blockly.Events.enable();}
 requestAnimationFrame(()=>{Blockly.svgResize(answerWorkspace);answerWorkspace.zoomToFit();});
}
if(location.hash==="#free" && activeMission!=="free")switchMission("free");
