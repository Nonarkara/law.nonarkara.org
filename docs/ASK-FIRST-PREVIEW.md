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

The browser tests cover seven viewport widths, enlarged Thai text, keyboard order, and a JavaScript-free directory and worked example. The actual POST walkthrough covers the agency jump, claim-adjacent passage, changed-fact exercise, clarification, abstention and erasure on a new question or reload. The preview API sends no external requests and is available only from a same-origin loopback server enabled with ASK_FIRST_PREVIEW=1. The public Worker serves the static question example and returns 503 from its question endpoint. Keep the question benchmark and the private legacy snapshot out of the exported assets.

The portrait crop is 254×230, derived from the upper-left pose in the approved study. Its SHA-256 is `2ac3ed92241ff171dbae31fbbe79ce1bb5cba47a37e2cf40f18ace59fc1fda25`. At phone width the modular opening puts the picture and field in one row and gives the privacy and submission controls the full content width. At doubled text on small phones the grid stacks so Thai labels stay readable. The no-JavaScript browser audit deliberately hides the pose and inflates the pose to 508 px to confirm the size rule catches both failures.

## Baseline and launch evidence

The old worked examples present prose and a separate statute and judgment appendix. Its night-theft sample has an 824-character answer and seven appendix records. The preview places each supported claim with an expandable excerpt and provides one adjacent exercise. The visual comparison is a rendering check. Blind evaluation of the same questions with a Thai legal reviewer and a reader pilot is still required by the approved plan. [Original examples](https://nonwriter.nonarkara.org/api/laws/examples)
