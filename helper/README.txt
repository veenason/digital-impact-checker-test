MEASURE THIS TAB — Digital Impact Checker, v1.3.0

Install once (desktop Chrome or Edge)
  1. Extract this ZIP to a folder that you will keep.
  2. On a work device, follow your organization's extension policy. If unpacked
     extensions are not allowed, ask IT rather than changing managed settings.
  3. At chrome://extensions or edge://extensions, turn on Developer mode if
     permitted. Choose Load unpacked and select the folder containing manifest.json.
     This is an unpacked preview, not a Chrome Web Store or Edge Add-ons listing.

From GitHub Pages (no manual totals)
  Open https://veenason.github.io/digital-impact-checker-test/ after installation.
  Paste an HTTPS page or Figma frame under Paste a reference URL and select
  Check score → Open and measure locally. In the new tab, sign in if needed,
  then follow steps 2–3 below. Return to your original checker tab for the grade.
  Keep that tab open. If redirected to a different final document, start again
  with that URL. No grade is invented for incomplete or unsupported captures.

Standalone use
  1. Go to the page yourself. Save any unsaved work before reloading.
  2. Open Developer Tools (F12 or the browser menu). Find Measure this tab;
     look in the extra tabs (>>) or More tools if needed. If DevTools was
     already open when you installed the extension, close and reopen it.
  3. Select Reload & measure, wait for the page to settle, then Show result.
     The grade and estimated grams appear in the panel. No exported file is needed.
  4. Optional: select the totals under “Use these totals in the checker”,
     copy them and paste into the checker's page-transfer field. The summary
     contains only bytes, requests and zero-transfer request count, never the
     URL. Select the correct page yourself; totals cannot identify a page.
     The extension never reads or writes your clipboard automatically.

What it means
  Measured: response transfer bytes and the number of recorded requests for
  one browser load. Estimated: g CO2e = bytes / 1,000,000,000 x 148.2.
  SWDM v4 transfer model: 0.300 kWh/GB x 494 g CO2e/kWh; no green hosting
  or repeat-visit discount. The grade is based on the unrounded result.
  Reference: https://sustainablewebdesign.org/estimating-digital-emissions/
  Limits: https://sustainablewebdesign.org/digital-carbon-ratings/
  This is not an electricity reading, a whole-site score or a
  measurement of AI inference or an individual Figma component. Compare the
  same task under the same cache conditions. Incomplete or ambiguous evidence
  yields Not measured. Streams and service-worker traffic may not be supported.

Privacy
  Only use the panel in a tab you intend to measure. The extension reads the
  active DevTools network log in memory after you request a result. It does not
  ask for response bodies, run content scripts on target sites, or upload results.
  A bridge runs only on the checker path. A short-lived local pairing uses a
  hashed document address and tab IDs. Only counters return to the requesting
  checker tab. The checker can retain measured Figma frames in this profile;
  use its Forget button to delete those results.
  Normal site and third-party requests still happen when your browser reloads.
  Your browser's own DevTools and history are separate from the extension.

Remove it at chrome://extensions or edge://extensions. No account is needed.
