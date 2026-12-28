# สิทธิในชีวิตจริง

เล่าปัญหาที่เจอเป็นภาษาธรรมดา แล้วดูว่าต้องทำอะไร ไปที่ไหน ภายในเมื่อไร และเอาอะไรไปด้วย ทุกคำตอบมีตัวบทกฎหมายที่ใช้ตอบให้อ่านข้าง ๆ เว็บนี้ให้ข้อมูลเพื่อความเข้าใจ ไม่ใช่คำปรึกษาทางกฎหมาย [เปิดเว็บไซต์](https://law.nonarkara.org/)

## The one rule

Every section, deadline and amount a reader sees, in an answer or in a message, is found in the official law text quoted beside it or is a blank the reader fills. If it is not, `server/ask/card.mjs` removes the line, and the reader still gets a place to go.

## How it works

| Part | Where |
|---|---|
| Exact law text from the Council of State database | `server/ask/laws.json`, built by `scripts/law/` |
| Notices copied by hand from the Royal Gazette (the weekly law check does not cover these) | `server/ask/notices.json` |
| Offices and phone numbers | `server/ask/places.mjs` |
| 30 ready answers and the messages to send | `content/answers/drafts.mjs` |
| Example questions that teach the search which answer fits and when someone is in danger | `content/questions/`; after a change run `node scripts/learn-questions.mjs`, which rewrites `site/topics.js` |
| Finding the closest answer on the reader's own device; nothing is sent | `site/match.js` |
| 18 stories | `content/lessons/` |
| Live AI answers, closed (`DAILY_DOLLARS = "0"`): pick sections, load their text, write the card, check it | `server/ask/engine.mjs` |
| Spending cap and visitor limits | `server/ask/budget.mjs`, `wrangler.toml` |
| The answer card, used by the build and the browser | `site/card.js` |
| What may be published | `deploy/pages.mjs`, `content/approvals.json` |

An answer or story is public only when `content/approvals.json` holds the owner's approval of its exact words. Editing it, or a change in the law under it, takes it down until it is approved again. The owner is not a lawyer, and the site must never claim legal review.

## Run it

Node.js 22.15 or later.

```sh
npm ci
npm test
node deploy/export.mjs --preview                  # everything, approved or not
node deploy/approve.mjs                           # adds the owner's reading page at /approve
node scripts/serve-public.mjs .preview-site 8501
```

`scripts/check-page.mjs` measures the rendered pages: what to do is the largest thing, nothing unranked is louder, no sideways scroll, controls are big enough to tap. Release steps are in [docs/RELEASE.md](docs/RELEASE.md).

To report a mistake, use GitHub issues. They are public, so leave out names, case documents and ID numbers.
