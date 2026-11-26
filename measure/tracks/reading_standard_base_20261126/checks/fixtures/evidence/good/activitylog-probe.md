Signed-in probe.
`POST /api/auth/login` returned 200.
| Payload | Body | Status |
| known-read | `ARTICLE_READ` | 200 |
| known-mcq | `MC_QUESTION` | 200 |
| unknown-target | `ARTICLE_READ` | 400 |
| reserved-target | `ARTICLE_READ` | 400 |
