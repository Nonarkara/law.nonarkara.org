# Question desk preview

Open http://127.0.0.1:8472/ after starting the local service. The portfolio of reviewed questions is intentionally small for this stage. It covers the wage discrepancy check, the location of the wage complaint portal and how to identify a document in an information request. The inquiry may call for a practical comparison or a clarification before a claim can be supported. The portal and documents answers link to government guidance.

```sh
npm ci
ASK_FIRST_PREVIEW=1 PORT=8472 npm start
```

Try “สมมติว่าร้านจ่ายเงินเดือนไม่ครบ ควรเริ่มสอบถามหน่วยงานไหน” and open the OPDC passage immediately below the claim. The agency action jumps to the actual labour agency row in the directory. The second choice exercise changes one fact to show what to check next. For a question requiring a legal conclusion, try “ฟ้องค่าจ้างได้ภายในกี่วัน” and check the abstention and help link.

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

The portrait crop is 254×230, derived from the upper-left pose in the approved study. Its SHA-256 is `a67eac4f1ea27c2c43e4ba8fee268a9b01f2cd69ea02c6da5371137b59bee996`. The crop is the same pose and the same pixels of the character; the cream panel ground is keyed to real alpha so the picture sits on the paper instead of on a plate. The previous opaque bytes remain in git at `e31743f` (SHA-256 `2ac3ed92241ff171dbae31fbbe79ce1bb5cba47a37e2cf40f18ace59fc1fda25`). At phone width the modular opening puts the picture and field in one row and gives the privacy and submission controls the full content width. At doubled text on small phones the grid stacks so Thai labels stay readable. The no-JavaScript browser audit deliberately hides the pose and inflates the pose to 508 px to confirm the size rule catches both failures.

## Type

One family, IBM Plex Sans Thai, in two real weights: `plex-thai.woff2` (400) and `plex-thai-700.woff2` (700). Both are subsets of the same OFL release and both cover the Thai block, Latin, Latin-1 punctuation and the arrows the pages use. Before this change the shipped subset held 87 Thai glyphs and no Latin at all, so every digit, every Latin word and every arrow fell back to a platform face, and the 700 and 800 weights were synthesised from the 400 file.

## Decisions a reviewer should not re-open

- **Reading measure stays at 38rem (608px).** An audit flagged 87 Thai characters on the longest line against the canon's "~30–45 characters for Thai". That figure is written for Chinese, whose glyphs are about twice as wide as Thai ones; applying it to Thai would give a 210–315px column, which is not what "Thai and Chinese keep the same physical width" means. 608px is 63.3ch, inside the 45–75ch band, so the physical rule is the one that governs.
- **The submit button sits below the fold at 200% text on a phone.** The approved acceptance criterion asks for the pose, the labelled question and the submit together *at default size*, which holds. Enlarged text has zero horizontal overflow and keeps the exit in the first screen; shrinking the title against the reader's chosen text size would be the wrong trade.
- **The empty strip right of the desk at 49rem and wider** is the reading measure, not a void. Its largest rectangle is 14.3% of the first screen at 1440, against a one-third limit.

## Baseline and launch evidence

The old worked examples present prose and a separate statute and judgment appendix. Its night-theft sample has an 824-character answer and seven appendix records. The preview places each supported claim with an expandable excerpt and provides one adjacent exercise. The visual comparison is a rendering check. Blind evaluation of the same questions with a Thai legal reviewer and a reader pilot is still required by the approved plan. [Original examples](https://nonwriter.nonarkara.org/api/laws/examples)
