/* Local DevTools HAR arithmetic. No content, persistence, network or dependencies. */
(() => {
  'use strict';
  const FACTOR = 148.2; // SWDM v4: 0.300 kWh/GB (operational + embodied) × 494 g CO₂e/kWh.
  const bands = [[0.040,'A+','Ideal'], [0.079,'A','Great'], [0.145,'B','Moderate'],
    [0.209,'C','Moderate'], [0.278,'D','Moderate'], [0.359,'E','Heavy'], [Infinity,'F','Failing threshold']];
  function ratePageLoad(grams) {
    if (!Number.isFinite(grams) || grams < 0) return null;
    const [,letter,label] = bands.find(([maximum]) => grams <= maximum);
    return {letter,label};
  }
  const no = reason => ({ok: false, reason});
  const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const positiveTime = v => Number.isFinite(v) && v >= 0;
  const stamp = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? Date.parse(v) : NaN;
  const address = v => {
    if (typeof v !== 'string' || !/^https?:\/\//i.test(v)) return null;
    try { const u = new URL(v); return u.origin + u.pathname + u.search; } catch { return null; }
  };
  const destination = req => {
    const h = Array.isArray(req?.headers) && req.headers.find(v => typeof v?.name === 'string' && v.name.toLowerCase() === 'sec-fetch-dest');
    return typeof h?.value === 'string' ? h.value.trim().toLowerCase() : '';
  };
  function evaluate(harLog, sinceMs, options = {}) {
    if (!positiveTime(sinceMs) || !record(options)) return no('Start a new measurement before reloading.');
    const now = options.nowMs ?? Infinity;
    if (now !== Infinity && (!Number.isFinite(now) || now < sinceMs)) return no('The measurement timestamps are inconsistent. Start again.');
    const log = harLog?.log ?? harLog;
    if (!Array.isArray(log?.pages) || !Array.isArray(log.entries) || !log.entries.length) return no('No page capture is available. Keep DevTools open and measure a fresh reload.');
    const ids = new Map(), fresh = [];
    for (const p of log.pages) {
      const t = stamp(p?.startedDateTime);
      if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id) || !Number.isFinite(t) || t > now) return no('The browser supplied ambiguous page records. Start a fresh measurement.');
      ids.set(p.id, t);
      if (t >= sinceMs) fresh.push(p);
    }
    if (!fresh.length) return no('No new navigation was captured after measurement started. Reload the tab and try again.');
    if (fresh.length > 1) return no('More than one navigation was captured. Measure one reload without navigating again.');
    const p = fresh[0], start = ids.get(p.id), load = p.pageTimings?.onLoad;
    if (!positiveTime(load) || start + load > now + 1) return no('The page load has not completed in this recording. Wait for it to finish, then measure again.');
    const entries = [];
    for (const e of log.entries) {
      const t = stamp(e?.startedDateTime), d = e?.time;
      if (!record(e) || !Number.isFinite(t) || !positiveTime(d)) return no('Request timing is incomplete. Wait for the load to settle, then try again.');
      if (e.pageref !== p.id) {
        // Ignore only demonstrably earlier traffic. Never discard an unattributed fresh request.
        if (t < sinceMs && ((ids.has(e.pageref) && ids.get(e.pageref) < sinceMs) || t + d < sinceMs)) continue;
        return no('Requests from different or unidentified page loads overlap. Start a new measurement.');
      }
      if (t < sinceMs || t > now || t + d > now + 1) return no('A request falls outside the measurement window. Start a fresh measurement.');
      entries.push({e, t});
    }
    const docs = [], pageAddress = address(p.title);
    let earliest = Infinity, bytes = 0, zeroCount = 0;
    for (const {e,t} of entries) {
      const r = e.response, req = e.request;
      if (!record(req) || !record(r)) return no('Request or response evidence is missing. Capture the entire reload again.');
      const type = typeof e._resourceType === 'string' ? e._resourceType.toLowerCase() : '';
      const dest = destination(req), docLike = type === 'document' || ['document','iframe','frame'].includes(dest);
      if (docLike && !['iframe','frame'].includes(dest)) docs.push({req,r,t,dest});
      if (!type && !dest) return no('An unclassified request prevents this capture from being attributed to one page load.');
      const local = typeof req.url === 'string' && /^(?:data|blob):/i.test(req.url);
      const http = typeof req.url === 'string' && /^https?:\/\//i.test(req.url);
      if ((!http && !local) || ['websocket','eventsource','webtransport'].includes(type) || e._webSocketMessages || e._eventSourceMessages ||
          (typeof r.content?.mimeType === 'string' && /^text\/event-stream(?:;|$)/i.test(r.content.mimeType))) return no('A streaming or unsupported request prevents a complete response-transfer estimate.');
      if (e._fromServiceWorker || r._fromServiceWorker || r._fetchedViaServiceWorker || r._serviceWorkerResponseSource) return no('Service-worker traffic cannot be attributed completely from this snapshot; no estimate is shown.');
      if (e._error || r._error || !Number.isInteger(r.status) || (!(local && r.status === 0) && (r.status < 200 || r.status > 599))) return no('A request failed or is unfinished. Wait for a complete reload and try again.');
      const n = r._transferSize;
      if (!Number.isSafeInteger(n) || n < 0 || (local && n !== 0) || !Number.isSafeInteger(bytes+n)) return no('Verified transferred bytes are unavailable for one or more requests. Decoded file sizes are not a substitute.');
      earliest = Math.min(earliest,t);
      bytes += n;
      if (n === 0) zeroCount++;
    }
    if (docs.length !== 1) return no('A single top-level document could not be verified. Multiple navigations, redirects or unidentified frames cannot be combined.');
    const doc = docs[0], nav = address(doc.req.url);
    if (!nav || doc.req.method !== 'GET' || (doc.dest && doc.dest !== 'document') ||
        (!pageAddress && doc.dest !== 'document') || (pageAddress && pageAddress !== nav) ||
        (options.expectedUrl != null && address(options.expectedUrl) !== nav) ||
        Math.abs(doc.t-start) > 1000 || earliest < doc.t-1) return no('The captured requests cannot be tied to the initial document of this tab reload.');
    if (!(doc.r.status === 304 || (doc.r.status >= 200 && doc.r.status < 300 && ![204,205,206].includes(doc.r.status)))) return no('The main document redirected, failed, or did not return a complete page.');
    // Used only to match the inspected document locally; never include its URL in the receipt.
    if (options.onDocument) options.onDocument(nav);
    return {ok: true, bytes, requests: entries.length, grams: bytes / 1_000_000_000 * FACTOR, zeroCount};
  }
  globalThis.MeasureTab = Object.freeze({evaluate,ratePageLoad});
})();
