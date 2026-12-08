'use strict';
(() => {
  const el = id => document.getElementById(id);
  const start = el('measure'), finish = el('finish'), clear = el('clear');
  const receipt = el('receipt');
  for (const event of ['focus', 'click']) receipt.addEventListener(event, () => receipt.select());
  const api = globalThis.chrome?.devtools;
  let epoch = 0, since = null, navigations = 0, phase = 'idle', quietTimer, readTimer;
  function reset(message) {
    clearTimeout(quietTimer); clearTimeout(readTimer);
    epoch++; since = null; phase = 'idle'; navigations = 0;
    finish.disabled = clear.disabled = true;
    el('score').textContent = 'Not measured'; el('status').textContent = message;
    el('metrics').hidden = true;
    receipt.value = '';
    for (const id of ['grams','bytes','requests','working','next']) el(id).textContent = '';
  }
  if (!api?.network?.getHAR || !api?.inspectedWindow?.reload) {
    reset('Open Measure this tab inside the Developer Tools of an HTTP or HTTPS webpage.'); start.disabled = true; return;
  }
  function format(g) {
    return (g > 0 && g < 0.000001 ? '<0.000001' : g.toLocaleString('en-US',{minimumFractionDigits:3,maximumFractionDigits:6})) + ' g CO₂e';
  }
  function show(result) {
    phase = 'done'; finish.disabled = true;
    const grade = MeasureTab.ratePageLoad(result.grams);
    el('score').textContent = grade.letter + ' · ' + grade.label;
    el('grams').textContent = format(result.grams) + ' per recorded page load (estimated)';
    el('status').textContent = result.bytes === 0 ? 'Zero recorded transfer is not zero environmental impact.' : 'Based on the browser’s recorded response traffic, not the URL or an assumed page size.';
    el('bytes').textContent = result.bytes.toLocaleString() + ' B';
    el('requests').textContent = result.requests.toLocaleString();
    el('working').textContent = result.bytes.toLocaleString() + ' B ÷ 1,000,000,000 × 148.2 g CO₂e/GB ≈ ' + format(result.grams) + '. ' + result.zeroCount + ' request(s) reported zero transfer bytes. Grade uses unrounded grams.';
    el('next').textContent = 'To reduce this footprint, use the Network panel to find large responses, resize media or defer optional downloads, then repeat the same load.';
    receipt.value = 'DIC-PAGE/1 bytes=' + result.bytes + ' requests=' + result.requests + ' zero=' + result.zeroCount;
    el('metrics').hidden = false;
  }
  api.network.onNavigated.addListener(() => {
    if (phase === 'idle') return;
    if (phase === 'done' || ++navigations > 1) {
      reset('The tab navigated again. Select Reload & measure for a new single-page recording.');
    }
  });
  start.addEventListener('click', () => {
    reset('Reloading the inspected tab. Once loading finishes, select Show result.');
    since = Date.now(); phase = 'recording'; clear.disabled = finish.disabled = false;
    try { api.inspectedWindow.reload({ignoreCache: false}); }
    catch { reset('Reload was unavailable. Open an ordinary HTTP or HTTPS page and try again.'); }
  });
  finish.addEventListener('click', () => {
    if (phase !== 'recording') return;
    const token = ++epoch; finish.disabled = true;
    el('status').textContent = 'Reading transfer sizes in this browser…';
    const again = message => {
      if (token !== epoch) return;
      clearTimeout(quietTimer); clearTimeout(readTimer); epoch++;
      finish.disabled = false; el('status').textContent = message;
    };
    function read(previous) {
      try { api.network.getHAR(log => {
        if (token !== epoch || phase !== 'recording') return;
        if (globalThis.chrome.runtime?.lastError || !log) { again('DevTools did not return a network recording. Check that network recording is on, then reload and measure again.'); return; }
        try {
          let nav;
          const result = MeasureTab.evaluate(log, since, {nowMs: Date.now(), onDocument: value => {nav=value;}});
          if (!result.ok) { again(result.reason); return; }
          if (!previous) {
            // Keep only aggregate numbers while waiting, never a network log.
            const {bytes, requests, zeroCount} = result;
            quietTimer = setTimeout(() => { if (token === epoch) read({bytes,requests,zeroCount}); }, 750);
          } else if (previous.bytes !== result.bytes || previous.requests !== result.requests || previous.zeroCount !== result.zeroCount) {
            again('The recorded traffic is still changing. Let the page settle, then select Show result again.');
          } else {
            clearTimeout(readTimer); show(result);
            const counts = receipt.value;
            crypto.subtle.digest('SHA-256',new TextEncoder().encode(nav)).then(digest => {
              if (token !== epoch) return;
              const hash = Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('');
              return chrome.runtime.sendMessage({op:'complete',tabId:api.inspectedWindow.tabId,hash,receipt:counts});
            }).then(answer=>{
              if (token === epoch && answer?.ok) el('status').textContent = 'Grade ready in your original checker tab. Nothing was uploaded.';
            }).catch(()=>{ /* Standalone grading remains available. */ });
          }
        } catch { again('This recording could not be verified. Wait for loading to finish or start another measurement.'); }
      }); } catch { again('No network recording is available. Check the Network panel and try again.'); }
    }
    readTimer = setTimeout(() => again('The browser did not complete the network reading. Check that Network recording is enabled, then try again.'), 12000);
    read(null);
  });
  clear.addEventListener('click', () => reset('Cleared. No assessment was saved.'));
})();
