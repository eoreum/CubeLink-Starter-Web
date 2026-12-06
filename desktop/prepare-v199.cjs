const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),src=path.join(root,'web199','preview-1.9.8');
const edit=(p,fn)=>{let s=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'),n=fn(s);if(n===s)throw Error('No change: '+p);fs.writeFileSync(p,n)};
for(const f of fs.readdirSync(src,{withFileTypes:true}))if(f.isFile()&&/\.(js|css|html)$/.test(f.name))fs.copyFileSync(path.join(src,f.name),path.join(root,f.name));
for(const dir of ['vendor','bridge','tests']){fs.rmSync(path.join(root,dir),{recursive:true,force:true});fs.cpSync(path.join(src,dir),path.join(root,dir),{recursive:true});}
fs.copyFileSync(path.join(src,'laser-preview-199.html'),path.join(root,'index.html'));
fs.copyFileSync(path.join(src,'laser-preview-app-199.js'),path.join(root,'app.js'));
edit(path.join(root,'index.html'),s=>s.replace(/laser-preview-app-199\.js[^"]*/,'app.js?v=desktop1910').replace('<body>','<body>').replace(/<title>[^<]*<\/title>/,'<title>CubeLink Starter v1.9.10 Windows</title>').replace('WEB TEST / v1.9.9 · D12 LED TEST','WINDOWS / v1.9.10 · D12 LED TEST'));
edit(path.join(root,'desktop','prepare-ui.cjs'),s=>s.replace('async function json(path,options={}){','async function json(path,options={},retry=true){').replaceAll('1.9.5','1.9.10'));
edit(path.join(root,'desktop','main.cjs'),s=>s.replaceAll('arduino-tools-1.8.0','arduino-tools-1.9.10').replace("writeFile(marker,'1.8.0')","writeFile(marker,'1.9.10')").replace("const token=randomBytes(32)","process.env.CUBELINK_BRIDGE_VERSION='1.3.3';\n const token=randomBytes(32)").replace("includes('/18')","includes('/19')"));
for(const f of ['package.json','package-lock.json']){const p=path.join(root,'desktop',f),j=JSON.parse(fs.readFileSync(p,'utf8'));j.version='1.9.10';if(j.packages?.[''])j.packages[''].version='1.9.10';fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n');}
edit(path.join(root,'desktop','classroom-smoke.cjs'),s=>s.replace("includes('/18')","includes('/19')").replace("const ledState=", "check(Boolean(Blockly.Blocks.starter_laser_setup)&&Boolean(Blockly.Blocks.starter_laser_preview),'D12 blocks missing');\n const ledState="));

/* Dual mode bench firmware: explicit arm, periodic heartbeat, never overwrite via ensure. */
edit(path.join(root,'app.js'),s=>s.replace('if(version!==`CL:LIVE:${LIVE_VERSION}`)','if(![`CL:LIVE:${LIVE_VERSION}`,\'CL:LIVE:1.2.0-dual1\'].includes(version))'));
edit(path.join(root,'live-runner.js'),s=>s.replace('if(version!==`CL:LIVE:${LIVE_VERSION}`)','if(![`CL:LIVE:${LIVE_VERSION}`,\'CL:LIVE:1.2.0-dual1\'].includes(version))').replace("await this.request('CL:RESET');for(const pin","this.dual=version==='CL:LIVE:1.2.0-dual1';this.lastPing=0;await this.request('CL:RESET');if(this.dual)await this.request('CL:ARM');for(const pin").replace("async pause(ms){const end=Date.now()+ms;while(this.active&&Date.now()<end)await new Promise(r=>setTimeout(r,Math.min(25,end-Date.now())));}","async pause(ms){const end=Date.now()+ms;while(this.active&&Date.now()<end){if(this.dual&&Date.now()-(this.lastPing||0)>250){await this.request('CL:PING');this.lastPing=Date.now();}await new Promise(r=>setTimeout(r,Math.max(0,Math.min(25,end-Date.now()))));}}"));
edit(path.join(root,'bridge','server.mjs'),s=>s.replace('before.present&&before.version===LIVE_FIRMWARE_VERSION',"before.present&&[LIVE_FIRMWARE_VERSION,'1.2.0-dual1'].includes(before.version)"));
const dual=path.join(root,'desktop','dual-mode','CubeLink_Laser_DualMode');
fs.cpSync(dual,path.join(root,'bridge','firmware','CubeLink_Laser_DualMode'),{recursive:true});

/* Current web curriculum uses a single D13 streetlight, separate run/stop, and read-only answers. */
edit(path.join(root,'desktop','classroom-smoke.cjs'),s=>s.replace('[11,12,13].every','[13].every').replace('Streetlight diagram must display all three LED branches','Streetlight diagram must display D13').replace(" $('run').click();\n check($('simStatus').textContent.includes('setup 또는 loop'),'Blank workspace should show an explanation');\n $('viewAnswer').click();$('loadStreetlightAnswer').click();\n check($('code').textContent.includes('pinMode(11, OUTPUT)'),'Streetlight blocks were not loaded');"," check($('run').disabled,'Blank workspace must disable simulation');\n $('viewAnswer').click();check($('answerDialog').open&&$('answerCode').textContent.includes('pinMode(13, OUTPUT)'),'Read-only streetlight answer missing');$('answerDialog').close();\n const practice=await import('./practice.js?v=1.9.6-motor');const editor=await import('./laser-preview-editor-199.js?v=d12test3');const ws=Blockly.Workspace.getAll().find(w=>w.getParentSvg?.()?.closest('#blocklyEditor'));check(ws,'Editable Blockly workspace missing');const reference=practice.answerProject('streetlight',$('board').value);editor.fromModel(Blockly,ws,reference);const mode=ws.getBlocksByType('starter_mode',false)[0];check(mode,'Streetlight output block missing');mode.setFieldValue('INPUT','mode');mode.setFieldValue('OUTPUT','mode');await until(()=>$('code').textContent.includes('pinMode(13, OUTPUT)'),'Streetlight blocks were not loaded');").replace("check($('run').textContent==='■ 정지','Run button did not become Stop');","check(!$('stop').disabled,'Stop button was not enabled');").replace(" $('run').click();\n check($('run').textContent==='▶ 시뮬레이션','Stop did not restore Run');"," $('stop').click();\n check(!$('run').disabled&&$('stop').disabled,'Stop did not restore Run');").replace("'Simulation did not restart');$('run').click();","'Simulation did not restart');$('stop').click();").replace("'AI project did not simulate');$('run').click();","'AI project did not simulate');$('stop').click();"));

/* Assert all compatibility edits actually landed; fail build rather than ship incompatible code. */
for(const [file,markers] of [['app.js',['CL:LIVE:1.2.0-dual1']],['live-runner.js',["this.dual=version","await this.request('CL:ARM')","await this.request('CL:PING')"]],['bridge/server.mjs',["[LIVE_FIRMWARE_VERSION,'1.2.0-dual1'].includes(before.version)"]]]){const content=fs.readFileSync(path.join(root,file),'utf8');for(const marker of markers)if(!content.includes(marker))throw Error('Missing compatibility edit: '+file+' '+marker);}
edit(path.join(root,'desktop','classroom-smoke.cjs'),s=>s.replace("const answer=await import('./engine.js?v=tb6612-map1');","const answer=await import('./engine.js?v=tb6612-map1');").replace("Dark input did not light all three LEDs and reach serial","Dark input did not light D13 and reach serial"));

/* Keep desktop bridge internal and offline; verify the package carries automatic USB reuse. */
const appSource=fs.readFileSync(path.join(root,'app.js'),'utf8');
if(!appSource.includes('selectAuthorizedSerial')||!appSource.includes('navigator.serial.getPorts()'))throw Error('Automatic USB port reuse missing');
edit(path.join(root,'desktop','preload.cjs'),s=>s.replace("version:'1.9.1'","version:'1.9.10'"));

/* Bundle signed driver package; show a consent screen only when missing. */
const pkgPath=path.join(root,'desktop','package.json');const pkg=JSON.parse(fs.readFileSync(pkgPath,'utf8'));pkg.build.extraResources.push({from:'ch340-payload',to:'ch340'});fs.writeFileSync(pkgPath,JSON.stringify(pkg,null,2)+'\n');
const driverStartup=String.raw`
async function checkOptionalDrivers(resources){
 const script=path.join(resources,'ch340','install-ch340.ps1');
 const ps=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
 const invoke=args=>new Promise((resolve,reject)=>{const child=spawn(ps,['-NoProfile','-File',script,...args],{windowsHide:true,stdio:'ignore'});child.once('error',reject);child.once('exit',resolve)});
 try{
  const status=await invoke(['-CheckOnly']);
  if(status===0)return;
  if(status!==10)throw Error('CH340 상태를 검사하지 못했습니다.');
  if(!window||window.isDestroyed())return;
  const choice=await dialog.showMessageBox(window,{type:'question',title:'CubeLink Starter 추가 구성 요소',message:'CH340 USB 드라이버 설치를 권장합니다.',detail:'브릿지, Arduino CLI, AVR 보드 지원 및 기본 라이브러리는 이미 포함되어 있습니다. CH340 드라이버를 설치하면 호환 UNO/Nano 보드를 연결할 수 있습니다. Windows 관리자 승인 창에서 예를 눌러 주세요.',buttons:['CH340 드라이버 설치','나중에'],defaultId:0,cancelId:1,noLink:true});
  if(choice.response!==0)return;
  const code=await invoke([]);
  if(!window||window.isDestroyed())return;
  if(code===0){await dialog.showMessageBox(window,{type:'info',message:'CH340 드라이버 설치 완료',detail:'USB 보드를 다시 연결하고 아두이노 연결 창에서 보드 다시 확인을 눌러 주세요.'});}
  else if(code===3010){await dialog.showMessageBox(window,{type:'info',message:'CH340 드라이버 설치 완료',detail:'Windows를 다시 시작한 후 보드를 연결해 주세요.'});}
  else throw Error('설치가 취소되었거나 실패했습니다. 관리자 권한 및 설치 로그를 확인하세요.');
 }catch(error){if(window&&!window.isDestroyed())await dialog.showMessageBox(window,{type:'warning',message:'CH340 드라이버 준비 실패',detail:error.message+' 로그: %LOCALAPPDATA%/CubeLinkStarter/InstallLogs'});}
}
`;
edit(path.join(root,'desktop','main.cjs'),s=>s.replace("const {randomBytes}=require('node:crypto');","const {randomBytes}=require('node:crypto');\nconst {spawn}=require('node:child_process');").replace("window.show();splash.destroy();splash=null;","window.show();splash.destroy();splash=null;\n if(process.platform==='win32' && !process.env.CUBELINK_SMOKE_FILE)void checkOptionalDrivers(resources);")+driverStartup);

/* Restore actual three-LED design support rather than weakening the AI smoke test. */
edit(path.join(root,'ai-maker.js'),s=>{
 const plan=" multiLed:{mission:'free',title:'LED 3개 순차 점등',summary:'D2, D3, D4의 LED를 0.5초 간격으로 번갈아 켭니다',parts:['Arduino 보드 1개','LED 3개','220~330Ω 저항 3개','브레드보드','점퍼선']},";
 const detect=" if(led&&/(?:3\\s*개|세\\s*개|three)/i.test(t)&&has('번갈','순차','차례','교대','깜빡'))return 'multiLed';";
 const branch=" if(planId==='multiLed'){const pins=['2','3','4'];const project={board,mission:'free',setup:pins.map(pin=>({type:'mode',pin,mode:'OUTPUT'})),loop:pins.flatMap(pin=>[{type:'write',pin,state:'HIGH'},{type:'delay',ms:500},{type:'write',pin,state:'LOW'}])};const issues=errors(project);if(issues.length)throw Error(issues.join(' · '));return project;}";
 const out=s.replace('const plans={','const plans={\\n'+plan).replace(" if((has('초음파'",detect+"\\n if((has('초음파'").replace(" const project={...structuredClone(examples[plan.mission])",branch+"\\n const project={...structuredClone(examples[plan.mission])").replace(' const plan=getPlan(detected);',' const plan=getPlan(detected);\\n if(detected===\'multiLed\')return {design:{stage:\'proposed\',idea,planId:detected},text:\'D2, D3, D4에 각각 220~330Ω 저항과 LED를 직렬 연결하고 LED 음극을 GND에 연결하세요. 각 LED를 HIGH, delay(500), LOW 순서로 제어합니다. 이 설계 적용으로 블록과 코드를 생성하세요.\'};').replaceAll('\\n','\n');
 if(!out.includes("if(planId==='multiLed')")||!out.includes("return 'multiLed'"))throw Error('AI multi LED integration missing');
 return out;
});
edit(path.join(root,'ai-maker-ui.js'),s=>s.replace('적용하면 해당 기초 미션의 저장된 풀이가 이 설계로 바뀝니다.','적용하면 해당 작업 공간의 저장된 풀이가 이 설계로 바뀝니다.'));
edit(path.join(root,'desktop','classroom-smoke.cjs'),s=>s.replace("const reply=$('aiMessages').lastElementChild.textContent;","await until(()=>$('aiMessages').lastElementChild?.textContent.includes('delay(500)'),'AI multi LED response missing');const reply=$('aiMessages').lastElementChild.textContent;").replace("const build=$('aiMakerDialog').querySelectorAll('.ai-mode-switch')[window.cubelinkDesktop?1:0].children[1];","const build=[...$('aiMakerDialog').querySelectorAll('button')].find(b=>b.textContent.includes('개발하기'));check(build,'AI build mode missing');"));
