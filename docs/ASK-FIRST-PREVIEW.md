# Question desk preview

Open http://127.0.0.1:8472/ after starting the local service. The portfolio of reviewed questions is intentionally small for this stage. It covers the wage discrepancy check, the location of the wage complaint portal and how to identify a document in an information request. The inquiry may call for a practical comparison or a clarification before a claim can be supported. The portal and documents answers link to government guidance.

```sh
npm ci
ASK_FIRST_PREVIEW=1 PORT=8472 npm start
```

Try “สมมติว่าร้านจ่ายเงินเดือนไม่ครบ ควรเริ่มสอบถามหน่วยงานไหน” and open the OPDC passage immediately below the claim. The agency action jumps to the actual labour agency row in the directory. The second choice exercise changes one fact to show what to check next. In the clarification state, selecting whether the two amounts match produces a different next step. For a question requiring a legal conclusion, try “ฟ้องค่าจ้างได้ภายในกี่วัน” and check the abstention and help link.

Source review for this preview used the Office of the Public Sector Development Commission and the Office of the Official Information Commission. The excerpts are labelled as agency guidance. The preview answers that rely on them expire on 11 January 2027 unless an editor reviews them again. [Labour e-Service guidance](https://www.opdc.go.th/vdo-channel/e-service_labor/) · [Information Commission guidance](https://www.oic.go.th/content/cmt_gov.html)

## Verification

```sh
npm test
node deploy/export.mjs
node scripts/verify-directory.mjs http://127.0.0.1:8472 "$PLAYWRIGHT_ENTRY" "$CHROME_PATH"
node scripts/verify-question.mjs http://127.0.0.1:8472 "$PLAYWRIGHT_ENTRY" "$CHROME_PATH"
```

The standard suite includes 30 fictional Thai prompts within one test. Use the [pinned replay instructions](ASK-FIRST-LEGACY.md) for three additional test cases requiring the private code snapshot. The legacy adapter replays the original Thai-law retrieval and citation logic with test responses. The interactive preview uses the checked local registry and authored responses. Public live generation and the independent Thai legal comparison require the approved corpus, provider access and human review.

The browser tests cover seven viewport widths, enlarged Thai text, keyboard order, and a JavaScript-free directory and worked example. The directory verification also reads the platform fonts Chrome actually used for every text node and fails if any glyph came from a fallback face; it reports `IBM Plex Sans Thai` alone on the current build and fails on the previous subset with `Tahoma` and `PingFang SC`. The actual POST walkthrough covers the agency jump, claim-adjacent passage, changed-fact exercise, clarification, abstention and erasure on a new question or reload. The preview API sends no external requests and is available only from a same-origin loopback server enabled with ASK_FIRST_PREVIEW=1. The public Worker serves the static question example and returns 503 from its question endpoint. Keep the question benchmark and the private legacy snapshot out of the exported assets.

The original study crop was 254×230, derived from the upper-left pose in the approved study. Its SHA-256 is `a67eac4f1ea27c2c43e4ba8fee268a9b01f2cd69ea02c6da5371137b59bee996`. The crop is the same pose and the same pixels of the character; the cream panel ground is keyed to real alpha so the picture sits on the paper instead of on a plate. The previous opaque bytes remain in git at `e31743f` (SHA-256 `2ac3ed92241ff171dbae31fbbe79ce1bb5cba47a37e2cf40f18ace59fc1fda25`). At phone width the modular opening puts the picture beside the title and gives the desk the full reading width. At doubled text on small phones the grid stacks so Thai labels stay readable. The no-JavaScript browser audit deliberately hides the pose and inflates the pose to 508 px to confirm the size rule catches both failures.

## Type

One family, IBM Plex Sans Thai, in two real weights: `plex-thai.woff2` (400) and `plex-thai-700.woff2` (700). Both are subsets of the same OFL release and both cover the Thai block, Latin, Latin-1 punctuation and the arrows the pages use. Before this change the shipped subset held 87 Thai glyphs and no Latin at all, so every digit, every Latin word and every arrow fell back to a platform face, and the 700 and 800 weights were synthesised from the 400 file.

## Reading and release checks

The opening figure takes 25–60% of its frame at default text. The result portrait speaks for the answer, with practice following as a short text turn. The directory stacks on phones and at enlarged text where columns no longer fit. Rows share the desktop columns. At 200% text, the document may scroll and the exit stays accessible. The static fallback and enabled desk also use the same two current local Thai font weights.

The preview uses a curated local lookup, with a separately runnable fixture replay of Non-Writer retrieval. The public Worker continues serving the no-script case and directory. The example practices checking two records and links to the agency's own reference. It can work when the associated answer has expired or been held because it carries no quoted service claim.

The question endpoint reads an optional private file from `ASK_FIRST_HOLD_FILE` per request. Use a JSON array of source IDs, such as `["opdc-wages-service"]`. Initialize the file to `[]` before starting with that flag. Replace it atomically to hold a passage before review. The desk withdraws dependent claims on the next request and leaves other eligible topics available. To clear an approved hold, return its ID to review first and update the file after review. An invalid or missing configured file makes the endpoint temporarily unavailable. Source observation reports a missing or expired passage without extending the review date.

The production checks verify the static asset inventory and Thai 404. The first-screen and answer-state verifiers exercise the rendered interaction. Run the private replay using the pinned snapshot. Before a public question pilot, bring the blind comparison, Thai legal review, reader pilot and release approval described in the candidate plan.


## Clarifications and reviewed editions

The local desk answers from the two approved guidance sources in `server/question/catalogue.mjs`. A clarification offers two authored choices. Clicking one sends the original question and its choice ID to the same local endpoint. The server resolves the original clarification again and accepts only its offered choices. It checks expiry and the hold file again before returning a claim. The page keeps the other choice available and clears the question and choices on reset, exit or restored navigation.

The public browser bundle carries hashes of the authored preview packets in `site/question-result.js`. An edition seal binds the whole packet, including the summary, action, quotation, authority, reference URL, date, choices and practice. Update a seal only as part of reviewing the catalogue change. The normal test suite verifies that the checked-in seals still match. The seal records the authored text revision under test. Thai legal sign-off and source approval have their own review process.

The private Non-Writer replay test passes a candidate passage into this same gate. The candidate must match the approved URL and exact excerpt. A candidate from the same page with different text does not produce a claim. Normal preview answering works from the local catalogue.


For a combined private question and lesson preview, set `RIGHTS_PREVIEW_DIR` to a completed preview build when starting with `ASK_FIRST_PREVIEW=1`. The homepage labels this library as a trial. The draft stories and their local files use an operator-supplied input. Preview routes remain loopback only.

A worker who mentions a missing payslip or a reason they cannot safely approach the employer gets a way to prepare using information already available to them. The comparison also offers that choice. Copying includes the source and official destination when present. It omits the reader’s question. The question is also omitted from the printed result.
