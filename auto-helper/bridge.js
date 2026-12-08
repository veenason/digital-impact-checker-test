'use strict';
(() => {
  if (window !== top || !/^\/digital-impact-checker-test\/(?:index\.html)?$/.test(location.pathname)) return;
  const el=id=>document.getElementById(id);
  const options=el('auto-options'), input=el('source-url'), note=el('auto-status');
  if (!options) return;
  options.hidden=false;
  let intent=false, pending='', enabledPaste=false;
  el('auto-on-paste').addEventListener('change',e=>{if(e.isTrusted) enabledPaste=e.target.checked;});
  function arm(e){
    if(!e.isTrusted)return;
    intent={raw:input.value,paste:e.type==='paste'};
    options.dataset.requested='yes';
    const ticket=intent;
    setTimeout(()=>{if(intent===ticket){intent=false;delete options.dataset.requested;}},2000);
  }
  el('start-review').addEventListener('click',arm,true);
  input.addEventListener('keydown',e=>{if(e.key==='Enter')arm(e);},true);
  input.addEventListener('paste',e=>{if(enabledPaste)arm(e);},true);
  function cancel(){
    if(pending) chrome.runtime.sendMessage({op:'cancel',run:pending}).catch(()=>{});
    pending='';note.textContent='';
  }
  document.addEventListener('dic-reset-local',cancel);
  document.addEventListener('dic-auto-ready',()=>{
    if (!intent) return;
    const requested=intent;intent=false;delete options.dataset.requested;
    if(!requested.paste && requested.raw!==input.value)return;
    const address=el('measure-with-helper').dataset.address;
    if (!address || el('source-file').files.length) return;
    const run=crypto.randomUUID();pending=run;
    note.textContent='Measuring a fresh page load locally… Keep the checker tab open.';
    el('helper-status').textContent=note.textContent;
    chrome.runtime.sendMessage({op:'measure',address,run}).then(answer=>{
      if(pending!==run)return;
      pending='';
      if(!answer?.receipt){
        const reason=answer?.reason || 'Measurement unavailable. Check browser policy or use a local capture.';
        note.textContent=reason;el('helper-status').textContent=reason;return;
      }
      el('page-bytes-total').value=answer.receipt;
      document.dispatchEvent(new Event('dic-auto-receipt'));
      note.textContent='Measurement complete. The grade and calculation are below.';
      el('helper-status').textContent=note.textContent;
    }).catch(()=>{if(pending===run){pending='';note.textContent='Helper disconnected. Reload the checker and try again.';el('helper-status').textContent=note.textContent;}});
  });
})();
