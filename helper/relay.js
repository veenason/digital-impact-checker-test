'use strict';
const checker = new URL('https://veenason.github.io/digital-impact-checker-test/');
const slot = id => 'capture:' + id;
const ttl = 15 * 60 * 1000;
async function addressDigest(address) {
  const data = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(address));
  return Array.from(new Uint8Array(data), b => b.toString(16).padStart(2,'0')).join('');
}
async function handle(message,sender) {
  if (sender.id !== chrome.runtime.id) return {ok:false};
  if (message.op === 'start') {
    const source = new URL(sender.url), target = new URL(message.address);
    if (sender.frameId !== 0 || !Number.isInteger(sender.tab?.id) || source.origin !== checker.origin ||
        ![checker.pathname,checker.pathname+'index.html'].includes(source.pathname) ||
        target.protocol !== 'https:' || target.username || target.password || target.hash ||
        !/^[0-9a-f-]{36}$/.test(message.run)) return {ok:false};
    const hash = await addressDigest(target.href);
    const tab = await chrome.tabs.create({url:target.href, active:true});
    await chrome.storage.session.set({[slot(tab.id)]:{hash,from:sender.tab.id,run:message.run,at:Date.now()}});
    return {ok:true};
  }
  if (message.op !== 'complete' || sender.url !== chrome.runtime.getURL('panel.html') ||
      !Number.isInteger(message.tabId) || !/^DIC-PAGE\/1 bytes=\d{1,16} requests=\d{1,16} zero=\d{1,16}$/.test(message.receipt)) return {ok:false};
  const key = slot(message.tabId), capture = (await chrome.storage.session.get(key))[key];
  if (!capture) return {ok:false};
  await chrome.storage.session.remove(key);
  if (Date.now()-capture.at > ttl) return {ok:false};
  const matched = message.hash === capture.hash;
  return await chrome.tabs.sendMessage(capture.from, {op:'totals', run:capture.run,
    ...(matched ? {receipt:message.receipt} : {error:true})},{frameId:0});
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{handle(m,s).then(reply,()=>reply({ok:false}));return true;});
chrome.tabs.onRemoved.addListener(id=>{chrome.storage.session.remove(slot(id));});
