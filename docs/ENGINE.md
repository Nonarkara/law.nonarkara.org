# Run the Thai rights reader

Install Node.js 22 or later and run these commands from the repository root.

```sh
npm ci
npm test
npm run validate
npm run build -- --target preview
npm run preview
```

Open [the local preview](http://127.0.0.1:8468/rights/). It contains two fictional scenarios with choices and changed facts, a sample help directory, and text versions. The preview listens only on loopback. From a second terminal, check it with `npm run smoke -- --base http://127.0.0.1:8468`.

Serve the official source directory and an empty lesson catalogue locally with a separate public runtime.

```sh
npm run build -- --target public
npm start
npm run smoke -- --base http://127.0.0.1:8469 --public --empty
```

Run the smoke command in a second terminal while the server is running. Open [the public entry](http://127.0.0.1:8469/) on the local server. An explicit lesson selection and current approvals are required to populate the public catalogue. The shell links to `/rights/` when the server can serve at least one text edition.

## Install a private library

Set `RIGHTS_CONTENT_DIR` to an operator-controlled directory outside the checkout. Install the existing `pilot.json`, `library.mjs` and `art/` directory there. The module exports `pilotTopics`, `sources`, `referrals` and `lessons`. The adapter combines the pilot and the expanded library in memory. The module is executable JavaScript and should come from a trusted editorial workspace. A new process loads any edits. The browser CSS, JavaScript and licensed font come from this checkout.

Set `RIGHTS_REVIEW_FILE` in your shell to your chosen private ledger path. Pass it explicitly to editorial commands. The ledger may contain additional `sources`, per-ID `claims` and `referrals` overrides, `ready` lesson IDs, and `approvals`. Each approval contains `lesson`, `role`, `reviewer`, `approvedOn`, `expires`, `digest` and, for illustrated lessons, `artDigest`. The required roles are `thai-editor`, `thai-legal`, `field-lead`, `visual-auditor` and, when the lesson uses artwork, `art-owner`.

Make the legal version and referral decisions before generating the digest. Use `ready` for the editorial status being reviewed, generate the packet, and record the reviewers' decisions against that packet. Replace `reviewed-lesson-id` with the actual lesson ID.

```sh
npm run review -- --review-file "$RIGHTS_REVIEW_FILE" --lesson reviewed-lesson-id
npm run build -- --target public --review-file "$RIGHTS_REVIEW_FILE" --lesson reviewed-lesson-id
npm start
```

A comma-separated `--lesson` selects multiple reviewed lessons. Sending a private preview through the public server fails its target check. The server serves only manifest entries, and source and review inputs are not web routes.

## Source checks and withdrawals

The checker records reachability, raw content digests and destination changes. Two distinct failed readings or an unexpected redirect hold a source. The checker cannot establish legal applicability. Review the queue before applying findings to an active release.

```sh
npm run check:sources -- --review-file "$RIGHTS_REVIEW_FILE" --out data/rights-monitor
npm run review:queue -- --review-file "$RIGHTS_REVIEW_FILE" --out data/rights-monitor
```

A populated public edition requires initialized `source-state.json` and `withdrawals.json` beside `active.json`. The directory may start empty on a new installation. Record two explicit empty objects only when the operator has verified it is a first release with no outstanding holds. An active public lesson installation that has lost either file withholds its lesson, text, art and navigation routes. The homepage still supplies the agency directory and worked example. Recover from the latest authoritative editorial state before restoring routes. Reconcile newer withdrawals against any older backup before using it.

For a withdrawal, atomically replace `withdrawals.json` in the serving directory with a JSON object mapping a lesson, claim, source, referral or asset ID to a truthy record. Preserve other entries. The public server reads this file on each request. A withdrawn route returns HTTP 410, navigation hides its link, and editions that depend on a held source also disappear. Approved text, illustrated and artwork routes respond to holds and expiry. If you switch `active.json` to an older approved release, leave the current withdrawals and source state in place.

## Use the live domain for an approved edition

The Cloudflare asset deployment publishes only the official directory from `site/`. To announce the first approved lesson, run `npm start` on the intended managed Node origin with `RIGHTS_PUBLIC_DIR` pointing to the separately managed public runtime directory. Set `PORT` and `HOST` for the origin or reverse proxy. Route the domain's `/`, homepage assets and `/rights/` to that origin over HTTPS. Forward both GET and HEAD, and preserve the runtime's `Cache-Control: no-store`. Verify the homepage link, a reviewed lesson and its text edition, the unavailable routes, and the continued hold after a rollback before opening the origin to readers.

## Browser geometry check

The HTTP smoke check uses only Node. For actual Chromium geometry, supply a local Playwright module entry and Chrome executable, then run the check against the preview. An optional comma-separated lesson list and one illustrated lesson ID enable the oversized-image regression check for a private edition.

```sh
node scripts/rights/geometry.mjs http://127.0.0.1:8468 "$PLAYWRIGHT_ENTRY" "$CHROME_PATH"
```

A public help page must have a referral covered by a selected lesson's approval. It disappears when its last eligible supporting lesson expires or is withdrawn. A repeat build verifies an existing bundle before activating it. A failed integrity check leaves the active pointer in place. Rebuild from the reviewed inputs into a clean output directory before switching to a replacement.
