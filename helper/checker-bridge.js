'use strict';
// Only a deliberate button click can open a target tab. No page-load or paste trigger.
const launch = document.getElementById('measure-with-helper');
if (launch && window === window.top) {
  const status = document.getElementById('helper-status');
  let pending = '';
  launch.hidden = false;
  document.getElementById('helper-setup').hidden = true;
  launch.addEventListener('click', async event => {
    if (!event.isTrusted || launch.disabled) return;
    const run = crypto.randomUUID();
    pending = run;
    const address = launch.dataset.address;
    if (!address) return;
    try {
      launch.disabled = true;
      const answer = await chrome.runtime.sendMessage({op:'start',run,address});
      if (pending !== run || launch.dataset.address !== address) return;
      status.textContent = answer?.ok ? 'In the new tab, open DevTools → Measure this tab → Reload & measure. Once the intended page is visible, choose Show result. The grade will appear here automatically.' : 'Could not start. Use an HTTPS page without credentials or a fragment.';
    } catch { status.textContent = 'Helper unavailable. Reload this checker after installing or updating the helper.'; }
    finally { launch.disabled = false; }
  });
  document.addEventListener('dic-reset-local', () => { pending = ''; });
  chrome.runtime.onMessage.addListener((msg,sender,reply) => {
    if (sender.id !== chrome.runtime.id || msg.op !== 'totals' || !pending || msg.run !== pending) return;
    pending = '';
    if (msg.error) { status.textContent = 'The measured document did not match the pasted link. After sign-in or a redirect, paste the final page URL and start again.';reply({ok:false});return; }
    const field = document.getElementById('page-bytes-total');
    field.value = msg.receipt;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    document.dispatchEvent(new Event('dic-matched-local-receipt'));
    status.textContent = 'Matched the recorded document locally. No URL or totals were uploaded.';
    reply({ok:true});
  });
}
