# Chibi intro media

A change that Daniel names in the Sprouts look Task replaces only these media files.

Storytime had no `public/` folder before Task 1.1. Task 1.3 will add it to the standalone image.

## Sources

- `chibi-quest-intro-14s.mp4`: 12,402,537 bytes.
- `chibi-quest-loading-loop-3s.mp4`: 2,029,596 bytes.
- `chibi-sprouts-intro-14s.mp4`: 7,544,316 bytes.
- `chibi-sprouts-loading-loop-3s.mp4`: 1,861,049 bytes.

## Output checks

FFprobe confirmed all codecs, dimensions and sizes. Each video retains the source frame count and duration within 0.1 s. Both loops retain all 90 frames and their music. The Quest intro starts on black, so its poster uses 0.5 s. Both loop posters use frame zero. Sprouts intro poster: frame at 1 s, because frame zero is white.

FFmpeg reported `Error parsing Opus packet header.` for each WebM. Full decoding with `-xerror` exited successfully. Libopus produced 14.016 s and 3.008 s of stereo audio at 48 kHz. Check playback with sound in the browser.

Each intro meets the 3,000,000-byte limit. Each loop meets the 1,000,000-byte limit. Each poster meets the 120,000-byte limit.

- `primary-advantage`: 7,467,857 bytes of 8,000,000 bytes.
- `storytime`: 7,435,685 bytes of 8,000,000 bytes.

| Path | Bytes | Codec | Duration | Dimensions |
|---|---:|---|---|---|
| `apps/primary-advantage/public/chibi-intro/intro-poster.jpg` | 119,919 | mjpeg | Still | 1280×720 |
| `apps/primary-advantage/public/chibi-intro/intro.mp4` | 2,767,397 | h264 + aac | 14.016000 s | 1280×720 |
| `apps/primary-advantage/public/chibi-intro/intro.webm` | 2,779,357 | vp9 + opus | 14.024000 s | 1280×720 |
| `apps/primary-advantage/public/chibi-intro/loop-poster.jpg` | 113,295 | mjpeg | Still | 1280×720 |
| `apps/primary-advantage/public/chibi-intro/loop.mp4` | 863,319 | h264 + aac | 3.008000 s | 1280×720 |
| `apps/primary-advantage/public/chibi-intro/loop.webm` | 824,570 | vp9 + opus | 3.016000 s | 1280×720 |
| `apps/storytime/public/chibi-intro/intro-poster.jpg` | 26,474 | mjpeg | Still | 1280×720 |
| `apps/storytime/public/chibi-intro/intro.mp4` | 2,775,295 | h264 + aac | 14.016000 s | 1280×720 |
| `apps/storytime/public/chibi-intro/intro.webm` | 2,829,049 | vp9 + opus | 14.024000 s | 1280×720 |
| `apps/storytime/public/chibi-intro/loop-poster.jpg` | 96,480 | mjpeg | Still | 1280×720 |
| `apps/storytime/public/chibi-intro/loop.mp4` | 863,080 | h264 + aac | 3.008000 s | 1280×720 |
| `apps/storytime/public/chibi-intro/loop.webm` | 845,307 | vp9 + opus | 3.016000 s | 1280×720 |

## Two-pass encoding with FFmpeg 8.0.1

```bash
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-intro-14s.mp4 -vf scale=1280:720 -ss 0.5 -frames:v 1 -q:v 7 -update 1 apps/primary-advantage/public/chibi-intro/intro-poster.jpg
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 1510k -passlogfile /tmp/opencode/chibi11193-quest-intro.mp4 -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 1510k -passlogfile /tmp/opencode/chibi11193-quest-intro.mp4 -pass 2 -c:a aac -b:a 64k -movflags +faststart apps/primary-advantage/public/chibi-intro/intro.mp4
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 1510k -passlogfile /tmp/opencode/chibi11193-quest-intro.webm -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 1510k -passlogfile /tmp/opencode/chibi11193-quest-intro.webm -pass 2 -c:a libopus -b:a 64k  apps/primary-advantage/public/chibi-intro/intro.webm
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-loading-loop-3s.mp4 -vf scale=1280:720  -frames:v 1 -q:v 3 -update 1 apps/primary-advantage/public/chibi-intro/loop-poster.jpg
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 2250k -passlogfile /tmp/opencode/chibi11193-quest-loop.mp4 -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 2250k -passlogfile /tmp/opencode/chibi11193-quest-loop.mp4 -pass 2 -c:a aac -b:a 48k -movflags +faststart apps/primary-advantage/public/chibi-intro/loop.mp4
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 2250k -passlogfile /tmp/opencode/chibi11193-quest-loop.webm -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-quest-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 2250k -passlogfile /tmp/opencode/chibi11193-quest-loop.webm -pass 2 -c:a libopus -b:a 32k  apps/primary-advantage/public/chibi-intro/loop.webm
ffmpeg -v error -y -ss 1 -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-intro-14s.mp4 -vf scale=1280:720 -frames:v 1 -q:v 9 -update 1 apps/storytime/public/chibi-intro/intro-poster.jpg
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 1510k -passlogfile /tmp/opencode/chibi11193-sprouts-intro.mp4 -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 1510k -passlogfile /tmp/opencode/chibi11193-sprouts-intro.mp4 -pass 2 -c:a aac -b:a 64k -movflags +faststart apps/storytime/public/chibi-intro/intro.mp4
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 1510k -passlogfile /tmp/opencode/chibi11193-sprouts-intro.webm -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-intro-14s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 1510k -passlogfile /tmp/opencode/chibi11193-sprouts-intro.webm -pass 2 -c:a libopus -b:a 64k  apps/storytime/public/chibi-intro/intro.webm
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-loading-loop-3s.mp4 -vf scale=1280:720  -frames:v 1 -q:v 2 -update 1 apps/storytime/public/chibi-intro/loop-poster.jpg
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 2250k -passlogfile /tmp/opencode/chibi11193-sprouts-loop.mp4 -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libx264 -preset medium -b:v 2250k -passlogfile /tmp/opencode/chibi11193-sprouts-loop.mp4 -pass 2 -c:a aac -b:a 48k -movflags +faststart apps/storytime/public/chibi-intro/loop.mp4
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 2250k -passlogfile /tmp/opencode/chibi11193-sprouts-loop.webm -pass 1 -an -f null /dev/null
ffmpeg -v error -y -i /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/chibi-sprouts-loading-loop-3s.mp4 -vf scale=1280:720 -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -cpu-used 3 -threads 6 -b:v 2250k -passlogfile /tmp/opencode/chibi11193-sprouts-loop.webm -pass 2 -c:a libopus -b:a 32k  apps/storytime/public/chibi-intro/loop.webm
```
