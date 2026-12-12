# Public release and verification

The deployed site is the Thai directory. The public code includes a separately runnable lesson engine. A private working edition, reviewer decisions, source observations and original art belong outside the published Git tree. The font is distributed under the SIL Open Font License delivered alongside it.

## Directory

`site/index.html` contains the official destinations. An editor opens each destination, verifies the institution and purpose, and dates the directory after that check. The weekly **Official directory observations** Action records HTTP status, host changes and failures in a downloadable artifact retained for 30 days. It covers both the primary links and the alternate Gazette search. It retries a transient connection failure once and preserves the first attempt. Certificate errors and unexpected hosts go directly to the review report. The Action can also run on demand. An editor investigates changed destinations and errors and proposes corrections through a reviewed commit. Reachability alone cannot establish a legal rule or that a particular case will be accepted. Local reproduction uses `node deploy/watch-directory.mjs`.

To release from a reviewed checkout with a Cloudflare account authorized for this hostname:

```sh
npm ci
npm test
node deploy/export.mjs
wrangler deploy --dry-run
wrangler deploy --tag "$(git rev-parse --short HEAD)"
node deploy/verify-live.mjs
```

The export has a fixed inventory in the release script. It includes the HTML, styles, Thai font files, art, browser modules, and response headers. Wrangler uploads only that directory. Request paths outside it return a Thai 404 page. The live probe checks status, exact response digests, response headers and the absence of response cookies. When checking a past revision, run the probe from the matching checkout. To revert, use the last known-good directory revision, rerun its export and deploy, then compare its live bytes. The lesson withdrawal ledger lives in the separate reader runtime and survives directory releases.

## When the first lesson clears review

Deploy the public-mode Node runtime described in the engine guide at the intended host, or route requests through that runtime for both the directory and the reader. Its home route reveals approved lessons and its reader checks dependencies on every request. Smoke-test the public manifest, hold a source and confirm its illustrated and text routes withdraw. Keep preview and review files on private storage. A static export of lesson pages would bypass those checks. The directory-only live probe above describes the initial host, so extend its expected route set in the same release that introduces approved lessons.
