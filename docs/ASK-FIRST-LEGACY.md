# Replay the pinned Non-Laws lookup

The preview adapter can exercise the original Non-Laws retrieval code against offline fixtures. It returns candidate passages. The question service must independently corroborate them in its reviewed local registry before using them for a material claim. Candidate packets carry no review date.

Use Node.js 22.15 or later. From this checkout, put only the listed files in a separate trusted local directory. The following assumes `LEGACY_REPO` is the path to a private checkout containing the pinned revision.

```sh
snapshot=$(mktemp -d)
git -C "$LEGACY_REPO" archive b32b7ad2f3e599a75bd653249c5b30cf9ae4c1da \
  server/ask/constitution.js server/ask/constitution-th.json \
  server/ask/laws.js server/ask/research.js server/ask/thaiLegal.js \
  server/non-search/index.js server/non-search/sources.js server/non-search/dedup.js \
  | tar -x -C "$snapshot"
ASK_FIRST_LEGACY_DIR="$snapshot" node --test test/question-legacy.test.mjs
```

The adapter checks each file against its pinned digest before it imports anything. The optional lookup remains disabled unless the operator supplies both the local snapshot and a fixture set when constructing `createLegacyLookup`. The snapshot contains private code and source material. This repository carries the pin, a transport adapter, and invented test fixtures. A separate rights decision would be needed to distribute the snapshot or pass third-party retrieved text to visitors.

The legacy classifier and writing corpus are disabled. Fixture responses supply the legal search, optional official web search and optional reranker. The original constitution selection, forced Thai-law retrieval, source deduplication, legal host filtering, and ranking run against those responses. Fixture tests cover excerpt ordering, citation indices, a pinned exception, missing corpus and cancellation. The legacy answer postprocessor and translation prompt are tested as pure functions. The shared job queue, prompt authoring from the legacy writing corpus, persistent store, and generation providers do not run in this adapter. Full old-service and independent legal benchmark comparisons are later launch checks.
