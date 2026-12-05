# Evidence-consistency fixtures

- `good/` is a consistent record: the probe and the browser evidence show a
  signed-in run with final URLs, an article title, the lesson flow, and
  endpoint requests, and the plan text records the signed-in outcome.
- `bad/` keeps the same signed-in records but the plan text still defers
  the signed-in probe and browser flow, so the checker must fail.
