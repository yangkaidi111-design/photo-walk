'use strict';
// Shared by both exporters and the offline preflight. No installs or downloads.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createRequire}=require('node:module');
function executable(file){
  try{
    if(!file||!fs.statSync(file).isFile()||(process.platform==='win32'&&!/\.exe$/i.test(file)))return false;
    fs.accessSync(file,fs.constants.X_OK);return true;
  }catch{return false}
}
function findBrowser(){
  const home=os.homedir();
  const runtime=path.join(home,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node');
  const options=[createRequire(path.join(process.cwd(),'photo-walk.cjs')),require];
  if(fs.existsSync(path.join(runtime,'node_modules')))options.push(createRequire(path.join(runtime,'probe.cjs')));
  let first=null;
  for(const source of options){
    for(const name of ['playwright','playwright-core']){
      try{
        const api=source(name).chromium;if(!api)continue;
        const item={api,name};first??=item;
        if(process.env.CHROME_PATH)return {...item,file:process.env.CHROME_PATH};
        if(executable(api.executablePath()))return {...item,file:api.executablePath()};
      }catch{}
    }
  }
  const system=process.platform==='darwin'?['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',path.join(home,'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),'/Applications/Chromium.app/Contents/MacOS/Chromium']:
    process.platform==='win32'?[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).flatMap(root=>[path.join(root,'Google/Chrome/Application/chrome.exe'),path.join(root,'Microsoft/Edge/Application/msedge.exe')]):
    ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'];
  return {...first,file:process.env.CHROME_PATH||system.find(executable)};
}
function browser(){
  const {api,file}=findBrowser();
  if(!api)throw Error('找不到 Playwright。先按 references/setup.md 安装或指定已有目录，再运行 check_setup.cjs --test。');
  // Specify the tested full Chromium binary explicitly; a headless shell is optional.
  return {launch:opts=>api.launch({...opts,executablePath:file||undefined})};
}
module.exports={findBrowser,browser,executable};
