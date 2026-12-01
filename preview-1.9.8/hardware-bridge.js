const BRIDGE_URL='http://127.0.0.1:32145';
let token='';

// Only the local bridge receives requests. Keep browser permission checks and
// the server-side origin and token checks intact.
function request(path,options={}){
 const needsToken=path!=='/health'&&path!=='/session';
 const headers={Accept:'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(needsToken&&token?{'X-CubeLink-Token':token}:{}),...options.headers};
 const init={...options,headers,mode:'cors',cache:'no-store',targetAddressSpace:'loopback'};
 return fetch(new Request(BRIDGE_URL+path,init));
}
async function json(path,options={},retry=true){
 let response;
 try{response=await request(path,options)}catch(error){
  if(error.name==='TimeoutError'||error.name==='AbortError')throw Error('브리지 응답 시간 초과: 설치 및 실행 상태를 확인하고 다시 시도하세요.');
  if(error instanceof TypeError)throw Error('브리지에 접근하지 못했습니다. Windows 브리지 실행 여부와 Chrome/Edge의 로컬 네트워크 접근 권한을 확인하세요.');
  throw error;
 }
 const data=await response.json().catch(()=>({}));
 // A restarted bridge invalidates its previous session. A 401 is rejected
 // before the server starts a hardware job, so only this response may retry.
 if(response.status===401&&retry&&path!=='/health'&&path!=='/session'){
  token='';
  const session=await json('/session',{signal:AbortSignal.timeout(15000)},false);
  if(typeof session.token!=='string'||!session.token)throw Error('브리지 세션 응답이 올바르지 않습니다.');
  token=session.token;
  return json(path,options,false);
 }
 if(!response.ok)throw Error(data.error||`브리지 응답 오류 (${response.status})`);
 return data;
}
export function profilesForBoard(board){
 if(board==='nano')return [{value:'nano-old',label:'Nano Classic · Old Bootloader (CH340 권장)'},{value:'nano',label:'Nano Classic · New Bootloader'}];
 if(board==='mega')return [{value:'mega',label:'Mega 2560'}];
 return [{value:'uno',label:'Uno R3'}];
}
export async function connectBridge(){
 token='';
 const health=await json('/health',{signal:AbortSignal.timeout(20000)});
 if(!health.ok)throw Error('CubeLink Starter Bridge 상태 응답을 확인하지 못했습니다.');
 if(!health.cliAvailable)throw Error('브리지는 실행 중이지만 Arduino CLI 준비가 필요합니다. 최신 Windows 통합 설치기를 다시 실행하세요.');
 const session=await json('/session',{signal:AbortSignal.timeout(15000)});
 if(typeof session.token!=='string'||!session.token)throw Error('브리지 세션 응답이 올바르지 않습니다.');
 token=session.token;
 // The server allows the Arduino CLI board scan up to 30 seconds.
 const ports=await json('/ports',{signal:AbortSignal.timeout(45000)});
 return {health,ports:ports.ports||[]};
}
export async function compileSketch({source,profile}){return json('/compile',{method:'POST',body:JSON.stringify({source,profile})})}
export async function uploadSketch({source,profile,port}){return json('/upload',{method:'POST',body:JSON.stringify({source,profile,port})})}
export async function checkLiveFirmware({profile,port}){return json('/firmware/check',{method:'POST',body:JSON.stringify({profile,port})})}
export async function ensureLiveFirmware({profile,port}){try{return await json('/firmware/ensure',{method:'POST',body:JSON.stringify({profile,port})})}catch(error){if(error.message.includes('지원하지 않는 브리지 주소'))throw Error('자동 펌웨어 검사를 지원하는 최신 Windows 브리지를 다시 받아 실행하세요.');throw error}}
export {BRIDGE_URL};
