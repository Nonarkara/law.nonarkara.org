# Release check, 7 December 2026

The directory deployed from `76c0147` served the same bytes as the public checkout on the hosted HTTPS check. The test fetched the homepage, font, stylesheet and font license, confirmed three nonpublic paths returned the Thai 404 page, and followed the HTTP upgrade only as far as its 308 response. [Hosted HTTPS results](https://github.com/Nonarkara/law.nonarkara.org/actions/runs/47747547828)

An anonymous HTTPS clone with Git credential helpers disabled installed from the lockfile and passed all ten tests. The hosted runner built both the demonstration preview and empty public edition, started their separate servers and exercised their routes. The test suite checks edited approvals, expiry, source holds across a rebuild, and withdrawal after a rollback. The public package contains two fictional exercises. The separately installed private library also built 18 regular and 18 text routes in an isolated preview. That last integration check requires the private library. [Hosted reader results](https://github.com/Nonarkara/law.nonarkara.org/actions/runs/47747547076)

At default text size on a 390 × 844 phone, the first three agency links ended 261, 334 and 429 pixels from the top. The seven destinations fit in that viewport. With 200% text on a 320-pixel-wide phone, the first link required a short scroll. Independent visual review covered phone, tablet, desktop and enlarged Thai text. A second walkthrough against the live domain used Chrome’s native 16px and 32px text settings with JavaScript disabled at five widths. It confirmed the first agency link, native exercise, keyboard order and absence of third-party requests before navigation. For a new browser pass, install Playwright locally and run the script with its JavaScript entry file and a Chrome executable:

```sh
node scripts/verify-directory.mjs http://127.0.0.1:8469 "$PLAYWRIGHT_ENTRY" "$CHROME_PATH"
```

The first weekly source-check rehearsal returned HTTP 200 for four of seven destinations from GitHub's runner. Its requests to the Ombudsman and Labour Department timed out. Its certificate verifier could not validate the Council of State certificate chain. A separate check returned HTTP 200 on all seven and explicitly verified TLS for those three. Keep the individual observations available when checking from another network. The directory publisher verifies what the linked page offers before editing the Thai description. [Source observation run and artifact](https://github.com/Nonarkara/law.nonarkara.org/actions/runs/47747457873)

## Follow-up audit, 8 December 2026

The new release tests use fictional cases to exercise the lifetime of a help page, approved image bytes, an invalid withdrawal ledger, conflicting page names and a damaged release directory. Each test reproduced a failure in the previous implementation. The source checks also reproduce an isolated outage that never left the queue, a pending editorial change that disappeared after a timeout, and a later amendment that postponed an earlier review date. Run `npm test` to repeat the checks without agency network access.

The directory includes two phone alternatives and a Royal Gazette lookup. The Ombudsman publishes 1676 for contacting its office. The Ministry of Labour lists 1546 for the Department of Labour Protection and Welfare. The Gazette search covers published announcements. The checks reviewed the agencies' published information and did not place calls. [Ombudsman](https://oic.ombudsman.go.th/) · [Ministry contact directory](https://www.mol.go.th/แนะนำกระทรวงแรงงาน/contact/contact_ministry) · [Royal Gazette search](https://ratchakitcha.soc.go.th/search-result/)

The browser walkthrough opens the fallback section and tabs through its links with JavaScript disabled. Independent visual review inspected the opened section at 390, 768 and 1440 pixels and at double text size on a phone. For review of an individual network failure, compare the workflow summary and JSON artifact with a second connection. [Pre-change source observation](https://github.com/Nonarkara/law.nonarkara.org/actions/runs/48013236172)
