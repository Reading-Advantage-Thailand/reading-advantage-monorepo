Signed-in browser run.
| `/en/student/read` | 200 | 0 | 0 |
| `/en/student/read/8b4778e3-679b-436f-914c-113e70966e25` | 200 | 0 | 0 |
Title: "River Valley Travel".
The lesson flow opens the read page, then the article detail page.
Endpoint requests: /api/auth/login, /api/v1/articles, /api/v1/articles/<id>/questions/mcq.
Review image `reading-standard-base-review:local` (build `deadbeef1234`).
The two pages rendered zero <img> elements and one `<audio>` element with
`src=/demo-lesson/demo-lesson-1.mp3`. The play event fired on the signed-in
article detail page with `audio_play_result=pass` and no console errors.
