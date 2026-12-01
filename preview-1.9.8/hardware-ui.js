import {BRIDGE_URL,compileSketch,connectBridge,ensureLiveFirmware,profilesForBoard,uploadSketch} from './hardware-bridge.js?v=bridge-recovery2';

const $=id=>document.getElementById(id);
export function initHardwareUpload({getBoard,getCode,getErrors,stopLive,isSerialConnected,releaseSerial,resumeSerial,selectHardwareMonitor,appendHardwareLog,toast}){
 const dialog=$('hardwareDialog'),profile=$('hardwareProfile'),port=$('hardwarePort'),status=$('hardwareStatus'),log=$('hardwareLog');
 const prepared=document.createElement('button');prepared.type='button';prepared.textContent='USB 연결 또는 실시간 실행';prepared.hidden=true;$('hardwareRealtime').after(prepared);
 const buttons=[$('hardwareRefresh'),$('hardwareCompile'),$('hardwareUpload'),$('hardwareRealtime'),prepared];let busy=false;
 function setBusy(value){busy=value;buttons.forEach(button=>button.disabled=value);$('hardwareClose').disabled=value}
 function write(message,replace=false){if(replace)log.textContent='';log.textContent+=(log.textContent?'\n':'')+message;log.scrollTop=log.scrollHeight}
 function state(kind,message){status.dataset.state=kind;status.textContent=message}
 function setProfiles(){const items=profilesForBoard(getBoard());profile.replaceChildren(...items.map(item=>{const option=document.createElement('option');option.value=item.value;option.textContent=item.label;return option}))}
 function setPorts(ports,unavailable=false){const previous=port.value;port.replaceChildren();for(const item of ports){const option=document.createElement('option');option.value=item.address;const board=item.boards?.map(value=>value.name||value.fqbn).filter(Boolean).join(', ');option.textContent=item.address+(board?' · '+board:'');port.append(option)}if(previous&&ports.some(item=>item.address===previous))port.value=previous;else if(ports.length>1){const choice=document.createElement('option');choice.value='';choice.textContent='실제 연결할 COM 포트를 선택하세요';port.prepend(choice);port.value='';}if(!ports.length){const option=document.createElement('option');option.value='';option.textContent=unavailable?'브릿지 미연결 · COM 검색 불가':'연결된 보드를 찾지 못했습니다';port.append(option)}}
 async function detect(){prepared.hidden=true;setBusy(true);state('working','브리지와 Arduino 보드를 확인하는 중…');try{const result=await connectBridge();setPorts(result.ports);state('ready',`브리지 ${result.health.bridgeVersion||'버전 미확인'} 연결됨 · Arduino CLI ${result.health.cliVersion||'확인됨'}`);write('✓ CubeLink Starter Bridge '+(result.health.bridgeVersion||'')+' 연결\n✓ 보드 목록을 새로 읽었습니다.'+(result.ports.length?'':'\nCOM 포트가 없습니다. USB 데이터 케이블과 장치 관리자의 포트 항목을 확인하세요.'),true)}catch(error){setPorts([],true);state('error',isSerialConnected()?'USB 연결됨 · 브릿지 연결 실패':'브릿지 연결 실패');write('브리지 연결 실패: '+error.message+'\n\n처음 사용하는 PC라면 아래 통합 EXE 설치 파일을 받아 한 번 실행하세요. 설치되어 있다면 시작 메뉴의 Start Bridge를 실행하고 Chrome/Edge의 로컬 네트워크 접근 권한을 확인한 뒤 ‘보드 다시 확인’을 누르세요.\n주소: '+BRIDGE_URL,true)}finally{setBusy(false)}}
 async function run(mode){const issues=getErrors();if(issues.length){toast('블록 오류를 먼저 수정하세요');return}if(mode!=='compile'&&!port.value){toast('업로드할 COM 포트를 선택하세요');return}setBusy(true);write('',true);let savedPort=null;try{await stopLive();
   if(mode==='compile'){state('working','Arduino C++를 컴파일하는 중…');write('1/1 필요한 지원 라이브러리 자동 준비 후 컴파일 검사 시작');const result=await compileSketch({source:getCode(),profile:profile.value});write(result.output||'컴파일 성공');state('success','컴파일 성공');toast('Arduino 코드 컴파일을 통과했습니다');return}
   if(isSerialConnected()){state('working','업로드를 위해 시리얼 포트를 잠시 닫는 중…');savedPort=await releaseSerial()}
   state('working','컴파일 후 보드에 업로드하는 중…');write('1/2 컴파일\n2/2 '+port.value+' 업로드');const result=await uploadSketch({source:getCode(),profile:profile.value,port:port.value});write(result.output||'업로드 성공');state('success','업로드 및 검증 성공');appendHardwareLog('── 새 코드 업로드 완료 · '+port.value+' ──');
   if(savedPort){state('working','시리얼 모니터를 다시 연결하는 중…');await resumeSerial(savedPort);selectHardwareMonitor();state('success','업로드 완료 · USB 모니터 다시 연결됨')}
   toast('아두이노 업로드가 완료됐습니다.');
  }catch(error){state('error',mode==='compile'?'컴파일 실패':'업로드 실패');write('오류: '+error.message);appendHardwareLog('⚠ '+error.message);if(savedPort)try{await resumeSerial(savedPort)}catch{}}
  finally{setBusy(false)}
 }
 async function startLive(){prepared.hidden=true;if(!port.value){toast('브릿지 연결 및 COM 포트 선택이 필요합니다. 기존 라이브 펌웨어가 설치된 경우 메인 실시간 실행 버튼을 사용하세요.');return}setBusy(true);write('',true);let savedPort=null;try{
   if(isSerialConnected()){state('working','펌웨어 검사를 위해 USB 시리얼을 잠시 닫는 중…');savedPort=await releaseSerial()}
   state('working','CubeLink Live 펌웨어를 검사하는 중…');write('1/3 펌웨어 응답과 버전 확인');
   const result=await ensureLiveFirmware({profile:profile.value,port:port.value});
   if(result.installed)write(`2/3 펌웨어 ${result.version} 자동 설치 완료${result.previousVersion?' · 이전 '+result.previousVersion:''}`);
   else write(`2/3 최신 펌웨어 ${result.version} 확인 · 설치 생략`);
   appendHardwareLog(`── CubeLink Live ${result.version} · ${result.installed?'자동 설치':'기존 펌웨어 사용'} ──`);
   if(savedPort){state('working','3/3 실제 USB 라이브 연결을 복원하는 중…');await resumeSerial(savedPort);selectHardwareMonitor();state('success',`라이브 모드 준비 완료 · 펌웨어 ${result.version}`);write('3/3 실제 USB 연결 완료 · 창을 닫고 실시간 실행을 누르세요.');}
   else{selectHardwareMonitor();state('success',`라이브 펌웨어 ${result.version} 준비 완료 · USB 연결 필요`);write('3/3 아래 USB 연결 또는 실시간 실행 버튼으로 같은 보드를 선택하세요.');}
   prepared.textContent=isSerialConnected()?'▶ 실시간 실행':'USB 연결 (같은 보드 선택)';prepared.hidden=false;
   toast(result.installed?'라이브 펌웨어를 자동 설치했습니다.':'최신 라이브 펌웨어가 있어 설치를 생략했습니다.');
  }catch(error){state('error','라이브 모드 준비 실패');write('오류: '+error.message);appendHardwareLog('⚠ '+error.message);if(savedPort)try{await resumeSerial(savedPort)}catch{}}
  finally{setBusy(false)}
 }
 const oldHelp=[...document.querySelectorAll('#helpDialog p')].find(item=>item.textContent.includes('이 앱에는 직접 업로드 기능이 없습니다'));
 if(oldHelp)oldHelp.textContent='업로드 모드는 완성 코드를 보드에 기록해 PC 연결 없이 실행합니다. 라이브 모드는 CubeLink Live 펌웨어를 먼저 검사하고, 없거나 버전이 다를 때만 자동 설치합니다. 최신 펌웨어가 있으면 설치하지 않고 바로 연결 준비를 합니다.';
 const help=document.querySelector('.hardware-help'),download=document.createElement('a');download.className='bridge-download';download.href='https://github.com/eoreum/CubeLink-Starter-Web/releases/download/bridge-offline-1.3.3/CubeLink-Starter-Bridge-1.3.3-x64.exe';download.target='_blank';download.rel='noopener noreferrer';download.textContent='브릿지 1.3.3 EXE 바로 받기 ↓';help.prepend(download);
 const check=document.createElement('a');check.href='http://127.0.0.1:32145/health';check.target='_blank';check.rel='noopener noreferrer';check.textContent='브릿지 서버 작동 확인';check.style.marginLeft='12px';help.insertBefore(check,download.nextSibling);const explanation=document.createElement('p');explanation.textContent='서버 작동 확인에서 접속 거부는 브릿지 미실행, 허용되지 않은 웹사이트 메시지는 서버 실행 중이라는 뜻입니다. 서버가 실행 중인데 연결이 안 되면 주소창 사이트 설정에서 로컬 네트워크 접근을 확인하세요.';help.append(explanation);
 const steps=help.querySelectorAll('li');if(steps[0])steps[0].textContent='위 버튼에서 검증된 Bridge 1.3.3 Windows x64 EXE를 바로 받습니다. 최초 한 번만 설치합니다.';if(steps[1])steps[1].textContent='설치 후 브리지는 자동 실행됩니다. Chrome/Edge가 로컬 네트워크 접근을 요청하면 이 사이트에 한해 허용하세요. 학교 PC에서 설치 또는 접근이 정책으로 차단되면 관리자에게 문의하세요.';
 const recovery=document.createElement('p');recovery.textContent='이미 설치한 경우 시작 메뉴에서 CubeLink Starter → Start Bridge를 실행하고 보드 다시 확인을 누르세요. 기존 브리지가 실행 중이면 작업을 정지하고 종료한 뒤 새 브리지를 시작하세요. Windows 보안 기능을 끄지 마세요.';help.append(recovery);
 prepared.onclick=()=>{if(busy)return;dialog.close();$('liveStart').click()};
 $('hardwareOpen').onclick=()=>{setProfiles();dialog.showModal();detect()};$('hardwareClose').onclick=()=>dialog.close();$('hardwareRefresh').onclick=detect;$('hardwareCompile').onclick=()=>run('compile');$('hardwareUpload').onclick=()=>run('upload');$('hardwareRealtime').onclick=startLive;
}
