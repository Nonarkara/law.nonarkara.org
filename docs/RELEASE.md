# Public release

```sh
npm ci
npm test
node deploy/export.mjs            # only approved answers and stories
wrangler deploy --dry-run
wrangler deploy --tag "$(git rev-parse --short HEAD)"
node deploy/verify-live.mjs       # compares every live page with this checkout
```

To revert, check out the last good commit and run the same steps. To take one page down, run `node deploy/approve.mjs --withdraw answers/<slug>` and release.

## Live answers

They stay closed until both exist: the key, entered by the owner with `wrangler secret put ANTHROPIC_API_KEY`, and a daily limit above 0 in `wrangler.toml` (`DAILY_DOLLARS`). The question box always looks on the reader's own device first. The button that sends a question to the AI appears as soon as a limit above 0 is released, so enter the key first. A question holds $0.65 while it runs, so a daily limit under $0.65 answers nothing. Set `DAILY_DOLLARS` to the monthly limit divided by 31. Setting it to `"0"` and releasing closes the box again.

Try the real AI before opening it, and after any change to `server/ask/`: `node scripts/try-live.mjs <questions.json> <most dollars> <out.json>`, then have someone who did not write the change judge every answer against its quoted law.

A question goes to Anthropic's API, which may keep it for up to 30 days, or up to 2 years if its safety system flags it. This site stores no question and no address, only a daily scrambled visitor count and the day's spending.

## Weekly checks

The **Official directory observations** Action opens every agency link, and rebuilds the law file from the official database to compare it word for word. It fails when a quoted section or an act's edition changed: rebuild with `scripts/law/`, reread the answers that quote it, and ask for approval again. A refused connection is only a warning, because agencies often block GitHub's network.
