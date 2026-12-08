Digital Impact Checker — automatic local measurement, v2.0.0

Extract this folder, load it as an unpacked extension in Chrome/Edge 125+
if your organization allows it, then reload the hosted checker:
https://veenason.github.io/digital-impact-checker-test/

Paste a URL in the local reference field and choose Check score. To start
immediately on each paste, enable the checkbox for this checker tab.
The automatic helper is separate from the manual DevTools helper.

Use only links you intend to visit. This uses the normal browser profile:
the target may receive your normal sign-in cookies, and navigation may
appear in browser history. No sign-in is performed for you. HTTP caching
is disabled in the temporary tab. No URL, result, or trace is sent to a
scoring service. The checker can remember Figma measurements in local
site storage; Forget removes them. Do not enable auto-paste on untrusted links.

Why a debugger permission? To read browser-reported response transfer sizes
across origins without opening DevTools. The browser may show a warning.
The helper attaches only to its own new tab after a requested measurement;
it never attaches to an existing personal tab. It does not request response
bodies, cookies or page content, run scripts in the target page, or export logs.
The timeout is 45 seconds after navigation starts. The checker reports no
new grade for redirects, failed transfers, unsupported streams, service-worker
responses, or an incomplete load. Pages that display a sign-in or consent
screen at the same URL can only be measured as actually delivered.
