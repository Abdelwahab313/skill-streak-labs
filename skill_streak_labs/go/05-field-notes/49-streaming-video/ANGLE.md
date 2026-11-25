# Streaming Video to Every Screen: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Needs `ffmpeg` (`brew install ffmpeg`) and any `in.mp4` (≥ 1 min). `-g 48` is a frame count, so it means "a keyframe every 2 s" only at 24 fps; `-r 24` forces that rate. Without it, a 30 fps source gets keyframes every 1.6 s and `-hls_time 4` cuts 4.8 s segments (measured with ffmpeg 9.0.2, 2026-10-28). Use `-hls_time 6` to match Apple's 6 s target (`-hls_time 4` also works; segment boundaries must land on keyframes, and 4 and 6 are both multiples of 2 s).

`-pix_fmt yuv420p` keeps the output playable everywhere: Main profile has no 4:4:4, and a 4:4:4 source (screen recordings, synthetic test clips) otherwise stops libx264 with `main profile doesn't support 4:4:4` (checked with ffmpeg 9.0.2, 2026-10-29). `-maxrate`/`-bufsize` cap the peak bitrate, because a master playlist's `BANDWIDTH` must be the peak, not the average. `-master_pl_name` makes ffmpeg write a master playlist with *measured* values; the last line merges the two. On a 60 s 30 fps test clip it produced `BANDWIDTH=1010938,AVERAGE-BANDWIDTH=939271,RESOLUTION=640x360,CODECS="avc1.4d401f,mp4a.40.2"` for 360p (`avc1.4d401f` is H.264 Main at level 3.1, `mp4a.40.2` is AAC-LC). `CODECS` lets a player skip variants it can't decode without downloading them.

```bash
for r in 360:800k 720:2800k; do h=${r%%:*}; b=${r##*:}
ffmpeg -y -i in.mp4 -vf scale=-2:$h -c:v libx264 -profile:v main -level:v 3.1 -pix_fmt yuv420p \
  -b:v $b -maxrate $b -bufsize $(( ${b%k} * 2 ))k -r 24 -g 48 -keyint_min 48 -sc_threshold 0 \
  -c:a aac -b:a 128k -hls_time 6 -hls_playlist_type vod -master_pl_name master_$h.m3u8 \
  -hls_segment_filename ${h}p_%03d.ts ${h}p.m3u8; done
{ echo '#EXTM3U'; echo '#EXT-X-VERSION:3'; grep -h -A1 EXT-X-STREAM-INF master_360.m3u8 master_720.m3u8; } > master.m3u8
go run serve.go   # below; run it from this folder
```

`serve.go` is a stdlib static server (`go run serve.go`, no module needed) that adds `Access-Control-Allow-Origin: *`, sets HLS content types, and marks segments `immutable` while playlists are `no-cache`. Smoke-tested on go1.27.1, 2026-10-28: playlist and segment return 200 with the CORS header and the right `Content-Type`; a `../` traversal returns 404 (`http.Dir` confines paths to the folder).

```go
package main

import (
	"log"
	"mime"
	"net/http"
	"path/filepath"
)

func main() {
	mime.AddExtensionType(".m3u8", "application/vnd.apple.mpegurl")
	mime.AddExtensionType(".ts", "video/mp2t")
	fs := http.FileServer(http.Dir("."))
	log.Fatal(http.ListenAndServe(":8000", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		if filepath.Ext(r.URL.Path) == ".m3u8" {
			w.Header().Set("Cache-Control", "no-cache")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		fs.ServeHTTP(w, r)
	})))
}
```

Checks:
1. `ffprobe -select_streams v -show_frames -show_entries frame=pict_type,pts_time -of csv 720p_000.ts | grep ',I'` → three I-frames exactly 2 s apart (absolute `pts_time` may start at a non-zero offset in MPEG-TS; compare the differences).
2. `grep EXTINF 720p.m3u8 | head` → durations ≈ 6.0 s, matching the 360p playlist line by line (aligned).
3. Open the hls.js demo page (https://hls-js.netlify.app/demo/) with `http://localhost:8000/master.m3u8`. The demo page is another origin, so the playlist must carry `Access-Control-Allow-Origin`; `python3 -m http.server` never sends it, which is why the lab uses `serve.go`. In DevTools Network, throttle to "Slow 4G" → requests switch from `720p_xxx.ts` to `360p_xxx.ts`; un-throttle → back to 720p after a few segments.

## How to test your understanding here

2. Hands-on: with `ffmpeg`, produce two renditions:
   ```
   ffmpeg -i in.mp4 -vf scale=-2:360 -c:v libx264 -profile:v main -level:v 3.1 -pix_fmt yuv420p -b:v 800k -maxrate 800k -bufsize 1600k -r 24 -g 48 -keyint_min 48 -sc_threshold 0 -c:a aac -b:a 128k -hls_time 6 -hls_playlist_type vod -master_pl_name master_360.m3u8 -hls_segment_filename 360p_%03d.ts 360p.m3u8
   ffmpeg -i in.mp4 -vf scale=-2:720 -c:v libx264 -profile:v main -level:v 3.1 -pix_fmt yuv420p -b:v 2800k -maxrate 2800k -bufsize 5600k -r 24 -g 48 -keyint_min 48 -sc_threshold 0 -c:a aac -b:a 128k -hls_time 6 -hls_playlist_type vod -master_pl_name master_720.m3u8 -hls_segment_filename 720p_%03d.ts 720p.m3u8
   ```
   Then merge the two generated masters (measured `BANDWIDTH`, `AVERAGE-BANDWIDTH` and `CODECS`) into `master.m3u8`: `{ echo '#EXTM3U'; echo '#EXT-X-VERSION:3'; grep -h -A1 EXT-X-STREAM-INF master_360.m3u8 master_720.m3u8; } > master.m3u8`. `-r 24` makes `-g 48` a 2 s keyframe interval whatever the source frame rate, so each 6 s segment (Apple's recommended target) holds exactly three GOPs; `-maxrate` caps the peak that `BANDWIDTH` must describe.
   - Serve the folder with the stdlib `serve.go` from NOTES.md (adds `Access-Control-Allow-Origin: *`; `python3 -m http.server` doesn't, so the hls.js demo page, another origin, can't load the playlist) and play it with the hls.js demo page.
   - Throttle the network in DevTools. Expect a switch from 720p to 360p segments in the Network tab.
