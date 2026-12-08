const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function edit(file, transform) {
 const filename = path.join(root, file);
 const original = fs.readFileSync(filename, 'utf8').replace(/\r\n/g, '\n');
 const updated = transform(original);
 if (updated === original) throw Error('v1.9.12 source did not match: ' + file);
 fs.writeFileSync(filename, updated);
}

fs.copyFileSync(path.join(root, 'web199/preview-1.9.8/bridge-windows/ProbeFirmware.cs'),
 path.join(__dirname, 'ProbeFirmware.cs'));

for (const file of ['desktop/package.json', 'desktop/package-lock.json', 'desktop/preload.cjs', 'desktop/prepare-ui.cjs', 'index.html']) {
 edit(file, source => source.replaceAll('1.9.10', '1.9.12').replaceAll('desktop1910', 'desktop1912'));
}
edit('desktop/package.json', source => source.replace('"probe-firmware.ps1"', '"ProbeFirmware.exe"'));
edit('desktop/main.cjs', source => source
 .replace("  const result=await dialog.showMessageBox(window,{type:'question',title:'아두이노 USB 연결'", "  if(ports.length===1){callback(ports[0].portId);return}\n  const result=await dialog.showMessageBox(window,{type:'question',title:'아두이노 USB 연결'")
 .replace(" const ps=path.join", " if(driverCheckInProgress)return;\n driverCheckInProgress=true;\n const ps=path.join")
 .replace("}catch(error){if(window&&!window.isDestroyed())await dialog.showMessageBox(window,{type:'warning',message:'CH340 드라이버 준비 실패',detail:error.message+' 로그: %LOCALAPPDATA%/CubeLinkStarter/InstallLogs'});}", "}catch(error){console.warn('CH340 driver check:',error.message)}finally{driverCheckInProgress=false}")
 .replace('async function checkOptionalDrivers(resources)', 'let driverCheckInProgress=false;\nasync function checkOptionalDrivers(resources)')
 .replace("  const result=await response.json();if(!response.ok)","  const result=await response.json();\n  if(route==='/ports'&&result.ports?.length===0&&process.platform==='win32'&&!process.env.CUBELINK_SMOKE_FILE)void checkOptionalDrivers(resources);\n  if(!response.ok)"));
edit('bridge/server.mjs', source => source
 .replace(",probeScript=path.join(here,'probe-firmware.ps1')", '')
 .replace(/ const result=await exists\(nativeProbe\).*?;\n/, " const result=await run(nativeProbe,[port],12000);\n")
 .replace(" const source=await readFile(liveFirmwareFile", " if(target.requireDual||before.present||process.env.CUBELINK_BRIDGE_VERSION)throw Error('호환되지 않는 펌웨어입니다. 기존 펌웨어는 유지됩니다.');\n const source=await readFile(liveFirmwareFile")
 .replace("const target=validateTarget(await readBody(req));const firmware=await ensureLiveFirmware", "const body=await readBody(req);const target={...validateTarget(body),requireDual:body.requireDual===true};const firmware=await ensureLiveFirmware")
 .replace("before.present&&[LIVE_FIRMWARE_VERSION,'1.2.0-dual1'].includes(before.version)", "before.present&&(target.requireDual ? before.version==='1.2.0-dual1' : ['1.1.0',LIVE_FIRMWARE_VERSION,'1.2.0-dual1'].includes(before.version))"));
edit('app.js', source => source
 .replace('async function prepareDirectLive(){', "function requiresLaserFirmware(){\n return workspace.getAllBlocks(false).some(block=>['starter_laser_setup','starter_laser_preview'].includes(block.type)&&block.isEnabled()&&block.getRootBlock().type==='starter_root');\n}\nasync function prepareDirectLive(){")
 .replace("if(![`CL:LIVE:${LIVE_VERSION}`,'CL:LIVE:1.2.0-dual1'].includes(version))", "if(!['CL:LIVE:1.1.0',`CL:LIVE:${LIVE_VERSION}`,'CL:LIVE:1.2.0-dual1'].includes(version))")
 .replace('await prepareDirectLive()', "const version=await prepareDirectLive();if(requiresLaserFirmware()&&version!=='CL:LIVE:1.2.0-dual1')throw Error('레이저 전용 라이브 펌웨어가 필요합니다.')")
 .replace('async function prepareDirectLive(){', 'let dualSerial=false;\nasync function prepareDirectLive(){')
 .replace(' return version;', " dualSerial=version==='CL:LIVE:1.2.0-dual1';\n return version;")
 .replace('async function disconnect(){await liveRunner.stop().catch(()=>{});liveChannel.close();if(closing)return null;const selected=port;closing=true;connectionUI();try{',
 `async function disconnect({handOff=false}={}){
 if(closing)return null;
 const selected=port;
 closing=true;connectionUI();
 try{
  await liveRunner.stop().catch(()=>{});
  if(handOff&&dualSerial&&!liveChannel.failed){
   try{
    if(await liveChannel.request('CL:MANUAL')!=='CL:OK')throw Error('수동 모드 응답을 확인하지 못했습니다.');
    appendLog('hardware','두 가변저항을 중앙에 맞추면 수동 모드가 시작됩니다.');
   }catch(error){appendLog('hardware','수동 모드 전환 실패: '+error.message);toast('수동 모드 전환을 확인하지 못했습니다.')}
  }
  dualSerial=false;liveChannel.close();`)
 .replace('if(port){await disconnect();return}', 'if(port){await disconnect({handOff:true});return}')
 .replace('initHardwareUpload({getBoard:', 'initHardwareUpload({requiresLaserFirmware,getBoard:'));
edit('live-runner.js', source => source
 .replace("if(![`CL:LIVE:${LIVE_VERSION}`,'CL:LIVE:1.2.0-dual1'].includes(version))", "if(!['CL:LIVE:1.1.0',`CL:LIVE:${LIVE_VERSION}`,'CL:LIVE:1.2.0-dual1'].includes(version))")
 .replace("this.dual=version===", "if(version==='CL:LIVE:1.1.0'&&walkProject(this.project).some(node=>['motor','servo'].includes(node.type)))throw Error('모터와 서보 블록은 라이브 펌웨어 1.2.0이 필요합니다.');this.dual=version==="));
edit('hardware-ui.js', source => source
 .replace('initHardwareUpload({getBoard', 'initHardwareUpload({requiresLaserFirmware,getBoard')
 .replace("없거나 버전이 다를 때만 자동 설치합니다. 최신 펌웨어가 있으면 설치하지 않고 바로 연결 준비를 합니다.", "설치된 펌웨어가 호환되면 바로 연결합니다. 응답이 없는 경우 보드와 펌웨어를 확인하세요.")
 .replace('button.disabled=value', "button.disabled=value||(button===$('hardwareUpload')&&requiresLaserFirmware())")
 .replace("async function run(mode){", "async function run(mode){if(mode==='upload'&&requiresLaserFirmware())return;")
 .replace("ensureLiveFirmware({profile:profile.value,port:port.value})", "ensureLiveFirmware({profile:profile.value,port:port.value,requireDual:requiresLaserFirmware()})")
 .replace("async function detect(){", "function selectDetectedBoard(ports){\n  const selected=ports.find(item=>item.address===port.value);\n  const fqbn=selected?.boards?.find(board=>/^arduino:avr:(uno|nano)(:|$)/.test(board.fqbn))?.fqbn;\n  if(!fqbn)return;\n  const board=fqbn.startsWith('arduino:avr:uno')?'uno':'nano';\n  setProfiles(board);profile.value=board==='nano'&&fqbn.includes('atmega328old')?'nano-old':board;\n }\n async function detect(){")
 .replace('function setProfiles(){const items=profilesForBoard(getBoard());', 'function setProfiles(board=getBoard()){const items=profilesForBoard(board);')
 .replace('setPorts(result.ports);', 'setPorts(result.ports);selectDetectedBoard(result.ports);port.onchange=()=>selectDetectedBoard(result.ports);'));

edit('hardware-bridge.js', source => source
 .replace('ensureLiveFirmware({profile,port})', 'ensureLiveFirmware({profile,port,requireDual=false})')
 .replace("json('/firmware/ensure',{method:'POST',body:JSON.stringify({profile,port})", "json('/firmware/ensure',{method:'POST',body:JSON.stringify({profile,port,requireDual})"));
