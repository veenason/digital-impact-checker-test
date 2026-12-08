'use strict';
// Fixed, read-only network accounting. No debugger commands from messages; no bodies,
// cookies, headers, remote evaluation, saved network logs or existing-tab attachment.
const active=new Map(), owners=new Map();
const pageRoot='https://veenason.github.io/digital-impact-checker-test/';
const incomplete='The load was incomplete or used unsupported traffic. No grade was assigned.';
const different='The main document redirected or changed. Open the final page, sign in yourself if necessary, then check its final URL.';
const send=(session,method,params={})=>chrome.debugger.sendCommand(session,method,params);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function stop(s,reason){if(!s.error)s.error=reason;}
function primary(source){return !source.sessionId;}
async function watch(session){
  await send(session,'Network.enable');
  await send(session,'Network.setCacheDisabled',{cacheDisabled:true});
  await send(session,'Target.setAutoAttach',{autoAttach:true,flatten:true,waitForDebuggerOnStart:true,
    filter:[{type:'iframe'},{type:'worker'},{type:'shared_worker'},{type:'service_worker'},{exclude:true}]});
}
chrome.debugger.onEvent.addListener((source,method,p)=>{
  const s=active.get(source.tabId);if(!s || s.error)return;
  const key=(source.sessionId||'root')+':'+p.requestId;
  if(method==='Target.attachedToTarget'){
    const child={tabId:source.tabId,sessionId:p.sessionId};
    if(p.targetInfo.type!=='iframe' && p.targetInfo.type!=='worker'){stop(s,incomplete);return;}
    s.setting++;s.touch=Date.now();
    watch(child).then(()=>send(child,'Runtime.runIfWaitingForDebugger')).catch(()=>stop(s,incomplete)).finally(()=>s.setting--);
  }else if(method==='Network.requestWillBeSent'){
    if(!/^https?:\/\//i.test(p.request.url))return;
    if(p.type==='EventSource')return stop(s,incomplete);
    if(primary(source)&&p.type==='Document'&&p.frameId===s.frame){
      if(s.main || p.request.url!==s.address || p.request.method!=='GET')return stop(s,different);
      s.main=key;
    }
    if(p.redirectResponse){
      if(!s.pending.has(key) || !Number.isSafeInteger(p.redirectResponse.encodedDataLength) || p.redirectResponse.encodedDataLength<0)return stop(s,incomplete);
      count(s,p.redirectResponse.encodedDataLength);
    }
    s.pending.add(key);s.touch=Date.now();
  }else if(method==='Network.responseReceived' && s.pending.has(key)){
    if(p.response.fromServiceWorker || p.response.mimeType==='text/event-stream')return stop(s,incomplete);
    if(key===s.main){
      if(p.response.status<200 || p.response.status>=300 || !/^(text\/html|application\/xhtml\+xml)$/i.test(p.response.mimeType))return stop(s,'The server did not return a successful HTML page. No grade was assigned.');
      s.mainOK=true;
    }
  }else if(method==='Network.loadingFinished' && s.pending.delete(key)){
    count(s,p.encodedDataLength);s.touch=Date.now();
  }else if(method==='Network.loadingFailed' && s.pending.has(key)){
    stop(s,incomplete);
  }else if(method==='Network.webSocketCreated'||method==='Network.webTransportCreated'){
    stop(s,incomplete);
  }else if(primary(source)&&method==='Page.frameNavigated'&&!p.frame.parentId && s.main){
    if(p.frame.url!==s.address || p.frame.unreachableUrl)return stop(s,different);
    s.committed=true;
  }else if(primary(source)&&method==='Page.navigatedWithinDocument'&&p.frameId===s.frame&&p.url!==s.address){
    stop(s,different);
  }else if(primary(source)&&method==='Page.loadEventFired'&&s.committed){
    s.loaded=true;s.touch=Date.now();
  }
});
function count(s,n){
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(s.bytes+n))return stop(s,incomplete);
  s.bytes+=n;s.requests++;if(n===0)s.zero++;
}
chrome.debugger.onDetach.addListener(source=>{const s=active.get(source.tabId);if(s)stop(s,'Browser measurement stopped. No grade was assigned.');});
chrome.tabs.onRemoved.addListener(id=>{const s=owners.get(id)||active.get(id);if(s)stop(s,'Measurement tab closed. No grade was assigned.');});
async function handle(m,sender){
  if(sender.id!==chrome.runtime.id || sender.frameId!==0 || !Number.isInteger(sender.tab?.id))return;
  const origin=new URL(sender.url);if(![pageRoot,pageRoot+'index.html'].includes(origin.origin+origin.pathname))return;
  const owner=sender.tab.id, prev=owners.get(owner);
  if(m.op==='cancel'){if(prev?.run===m.run)stop(prev,'Cancelled.');return;}
  if(m.op!=='measure'||typeof m.address!=='string'||m.address.length>8192||!/^[\da-f-]{36}$/.test(m.run))return;
  const target=new URL(m.address);
  if(!['https:','http:'].includes(target.protocol)||target.username||target.password||target.hash)return {reason:'Use a web page URL without embedded credentials or a route fragment.'};
  if(prev)stop(prev,'Superseded.');
  const s={run:m.run,address:target.href,bytes:0,requests:0,zero:0,pending:new Set(),setting:0,touch:Date.now(),error:''};
  owners.set(owner,s);
  let session,attached=false;
  try{
    const tab=await chrome.tabs.create({url:'about:blank',active:false});session={tabId:tab.id};active.set(tab.id,s);
    await chrome.debugger.attach(session,'1.3');attached=true;
    await watch(session);await send(session,'Page.enable');
    s.frame=(await send(session,'Page.getFrameTree')).frameTree.frame.id;
    if(s.error)return {reason:s.error};
    const nav=await send(session,'Page.navigate',{url:s.address});
    if(nav.errorText)return {reason:incomplete};
    const limit=Date.now()+45000;
    while(!s.error && Date.now()<limit){
      if(s.loaded&&s.mainOK&&!s.setting&&!s.pending.size&&s.requests&&Date.now()-s.touch>=1500){
        const f=(await send(session,'Page.getFrameTree')).frameTree.frame;
        if(f.url!==s.address||f.urlFragment||f.unreachableUrl)return {reason:different};
        if(!s.error&&!s.pending.size&&!s.setting&&Date.now()-s.touch>=1500)return {receipt:'DIC-PAGE/1 bytes='+s.bytes+' requests='+s.requests+' zero='+s.zero};
      }
      await pause(150);
    }
    return {reason:s.error||'Traffic did not settle within 45 seconds. No grade was assigned.'};
  }catch{return {reason:s.error||'The browser could not measure this page. Check access and helper permissions, or use a local capture.'};}
  finally{
    if(owners.get(owner)===s)owners.delete(owner);
    if(session){active.delete(session.tabId);if(attached)await chrome.debugger.detach(session).catch(()=>{});await chrome.tabs.remove(session.tabId).catch(()=>{});}
  }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{handle(m,s).then(reply,()=>reply({reason:incomplete}));return true;});
