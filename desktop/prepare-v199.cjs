const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),src=path.join(root,'web199','preview-1.9.8');
const edit=(p,fn)=>{let s=fs.readFileSync(p,'utf8'),n=fn(s);if(n===s)throw Error('No change: '+p);fs.writeFileSync(p,n)};
for(const f of fs.readdirSync(src,{withFileTypes:true}))if(f.isFile()&&/\.(js|css|html)$/.test(f.name))fs.copyFileSync(path.join(src,f.name),path.join(root,f.name));
for(const dir of ['vendor','bridge','tests']){fs.rmSync(path.join(root,dir),{recursive:true,force:true});fs.cpSync(path.join(src,dir),path.join(root,dir),{recursive:true});}
fs.copyFileSync(path.join(src,'laser-preview-199.html'),path.join(root,'index.html'));
fs.copyFileSync(path.join(src,'laser-preview-app-199.js'),path.join(root,'app.js'));
edit(path.join(root,'index.html'),s=>s.replace(/laser-preview-app-199\.js[^"]*/,'app.js?v=desktop199').replace('<body>','<body>').replace(/<title>[^<]*<\/title>/,'<title>CubeLink Starter v1.9.9 Windows</title>').replace('WEB TEST / v1.9.9 · D12 LED TEST','WINDOWS / v1.9.9 · D12 LED TEST'));
edit(path.join(root,'desktop','prepare-ui.cjs'),s=>s.replace('async function json(path,options={}){','async function json(path,options={},retry=true){').replaceAll('1.9.5','1.9.9'));
edit(path.join(root,'desktop','main.cjs'),s=>s.replaceAll('arduino-tools-1.8.0','arduino-tools-1.9.9').replace("writeFile(marker,'1.8.0')","writeFile(marker,'1.9.9')").replace("const token=randomBytes(32)","process.env.CUBELINK_BRIDGE_VERSION='1.3.3';\n const token=randomBytes(32)").replace("includes('/18')","includes('/19')"));
for(const f of ['package.json','package-lock.json']){const p=path.join(root,'desktop',f),j=JSON.parse(fs.readFileSync(p,'utf8'));j.version='1.9.9';if(j.packages?.[''])j.packages[''].version='1.9.9';fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n');}
edit(path.join(root,'desktop','classroom-smoke.cjs'),s=>s.replace("includes('/18')","includes('/19')").replace("const ledState=", "check(Boolean(Blockly.Blocks.starter_laser_setup)&&Boolean(Blockly.Blocks.starter_laser_preview),'D12 blocks missing');\n const ledState="));

/* Dual mode bench firmware: explicit arm, periodic heartbeat, never overwrite via ensure. */
edit(path.join(root,'app.js'),s=>s.replace('if(version!==`CL:LIVE:${LIVE_VERSION}`)','if(![`CL:LIVE:${LIVE_VERSION}`,\'CL:LIVE:1.2.0-dual1\'].includes(version))'));
edit(path.join(root,'live-runner.js'),s=>s.replace('if(version!==`CL:LIVE:${LIVE_VERSION}`)','if(![`CL:LIVE:${LIVE_VERSION}`,\'CL:LIVE:1.2.0-dual1\'].includes(version))').replace("await this.request('CL:RESET');for(const pin","this.dual=version==='CL:LIVE:1.2.0-dual1';await this.request('CL:RESET');if(this.dual)await this.request('CL:ARM');for(const pin").replace("async pause(ms){const end=Date.now()+ms;while(this.active&&Date.now()<end)await new Promise(r=>setTimeout(r,Math.min(25,end-Date.now())));}","async pause(ms){const end=Date.now()+ms;while(this.active&&Date.now()<end){if(this.dual&&Date.now()-(this.lastPing||0)>250){await this.request('CL:PING');this.lastPing=Date.now();}await new Promise(r=>setTimeout(r,Math.max(0,Math.min(25,end-Date.now()))));}}"));
edit(path.join(root,'bridge','server.mjs'),s=>s.replace('before.present&&before.version===LIVE_FIRMWARE_VERSION',"before.present&&[LIVE_FIRMWARE_VERSION,'1.2.0-dual1'].includes(before.version)"));
const dual=path.join(root,'desktop','dual-mode','CubeLink_Laser_DualMode');
fs.cpSync(dual,path.join(root,'bridge','firmware','CubeLink_Laser_DualMode'),{recursive:true});
