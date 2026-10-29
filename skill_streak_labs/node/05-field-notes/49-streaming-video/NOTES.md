# Streaming Video to Every Screen

_Field Note · Infrastructure, Distributed Systems · ~40 min_

## Mental model

Streaming video is mostly a **batch transcoding pipeline** plus a **giant static-file CDN**, with the intelligence in the **player**. An upload is turned once into a "bitrate ladder": several resolutions/bitrates, each cut into short segments with aligned keyframes, described by manifests (HLS `.m3u8`, DASH `.mpd`). After that, playback is just HTTP GETs of small files from the nearest edge; the player measures throughput and buffer level and picks which rendition's next segment to fetch (adaptive bitrate, ABR). The servers never "stream" in the socket sense — they serve files, which is why it scales.

```
 upload (resumable, chunked) ─> object storage (original)
        │ event
        v
 transcode DAG: split into chunks ─> parallel encode per rung (1080p/720p/480p/360p) ─> package (HLS/DASH)
        │                                                    + thumbnails, captions, DRM
        v
 origin (object storage + packager) ─> CDN edges ─> player
                                                 GET master.m3u8 -> choose rung
                                                 GET 720p/seg_041.ts ... (switch rung per segment by bandwidth/buffer)
```

## Mechanics

1. **Upload.** Resumable chunked uploads (multipart to object storage via presigned URLs, or the tus protocol). Validate container/codec, compute checksums, store the original untouched.
2. **Transcoding as a DAG.** Split the source at keyframes into chunks (e.g. tens of seconds), encode chunks in parallel across a worker fleet for each ladder rung, then concatenate. This turns a 2-hour encode into minutes. Jobs are idempotent per (video, rung, chunk) so retries are safe.
3. **Bitrate ladder.** Typical rungs 240p → 1080p (4K for premium), each with a target bitrate; per-title/per-shot encoding tunes the ladder to content complexity (cartoons need fewer bits than sports).
4. **Segments and keyframes.** All renditions must have keyframes at the same timestamps so the player can switch rungs at any segment boundary. Apple's HLS authoring spec for Apple devices says target durations SHOULD be 6 seconds, key frames (IDRs) SHOULD be present every two seconds, and segments MUST NOT exceed the target duration by more than 0.5 s (verified developer.apple.com HLS Authoring Specification, items 7.5, 1.13, 7.7, 2026-10-27). Short segments = faster start and switching, more requests and manifest overhead.
5. **Manifests.** A master playlist lists variants with `#EXT-X-STREAM-INF` (bandwidth, resolution, codecs); each media playlist lists segments. Live streams use a sliding window playlist the player re-fetches.
6. **ABR in the player.** Throughput-based (estimate bandwidth from recent segment downloads), buffer-based (BOLA: choose bitrate from buffer occupancy), or hybrids. Goals: avoid rebuffering first, then maximize quality, then avoid oscillation.
7. **CDN.** Segments are immutable → long cache TTLs, high hit ratios. Popular titles pre-positioned at edges (Netflix Open Connect appliances inside ISPs); long-tail served from regional caches/origin. Origin shield in front of storage collapses edge misses.
8. **Packaging formats.** CMAF (fragmented MP4) lets one set of segments serve both HLS and DASH, halving storage and improving cache efficiency. DRM (Widevine/FairPlay/PlayReady) via encrypted segments + license server. The sharing only holds if every DRM uses the same encryption scheme: Common Encryption has two incompatible modes, `cenc` (AES-CTR) and `cbcs` (AES-CBC pattern). FairPlay requires `cbcs`, and current Widevine and PlayReady clients accept it, so one `cbcs` copy serves all three; supporting old clients that only decrypt `cenc` means storing a second encrypted copy.
9. **Codec choice.** H.264 (AVC) plays everywhere and is the baseline rung. HEVC (H.265) and AV1 need noticeably fewer bits for the same quality, but only on devices with hardware decoders; AV1 is royalty-free, HEVC is licensed and is what Apple devices use for HDR. VP9 covers browsers and Android. So a service encodes H.264 for every title and adds HEVC or AV1 ladders for popular titles, where the bandwidth saved pays for the extra encode and storage; the master playlist's `CODECS` tells each player which variants it can use.
10. **Live and low latency.** Live uses the same segments with a short window; low-latency HLS/DASH use partial segments/chunked transfer to get glass-to-glass latency down from ~20–30 s toward a few seconds.
10. **Metrics.** Startup time, rebuffer ratio, average bitrate, rendition switches, playback failures — collected from the player (client-side QoE beacons).

## Trade-offs

| Decision | Option A | Option B |
|---|---|---|
| Segment length | 2 s (fast switch, more requests) | 6 s (Apple target; efficient, slower adapt) |
| Encoding | Fixed ladder (simple) | Per-title/per-shot (fewer bits, more compute) |
| Packaging | Separate HLS + DASH (duplicate storage) | CMAF shared segments |
| Transcode timing | Eager all rungs (instant playback) | Lazy rare rungs on demand (cheaper long tail) |
| Delivery | Commercial CDN (fast start) | Own edge/ISP appliances (cost at huge scale) |
| ABR | Throughput-based (reactive) | Buffer-based (stable) |

## Failure modes in production

1. **Stalls when bandwidth dips** → ABR too aggressive, buffer too small → buffer-aware ABR, conservative up-switching.
2. **Visual glitch/freezes on quality switch** → keyframes not aligned across renditions (scene-cut keyframes) → fixed GOP, `-sc_threshold 0`, closed GOPs.
3. **Upload of a 4 GB file fails at 95% and restarts** → single PUT → resumable chunked/multipart upload.
4. **Origin overloaded on a premiere** → simultaneous edge misses → origin shield, pre-warming, request collapsing at the CDN.
5. **Transcode backlog for hours** → serial per-video encoding → chunked parallel encoding, priority queues (paid/creators first), autoscaling spot workers with idempotent chunk jobs.
6. **High storage bill** → every rung × HLS and DASH × all titles forever → CMAF, lazy rungs for cold content, cold storage tiers for originals.

## Worked interview answer

"Design YouTube's upload-to-playback pipeline."

"Upload is resumable and goes straight to object storage via presigned multipart URLs; the original is stored untouched. Completion fires an event into a transcoding orchestrator that builds a DAG: split at keyframes into chunks, encode each chunk for every rung of the bitrate ladder in parallel across a worker fleet, stitch, package into CMAF segments with HLS and DASH manifests, plus thumbnails and captions. Chunk jobs are idempotent, so retries and spot-instance preemption are fine. All rungs share keyframe positions so the player can switch at any segment boundary; segments are a few seconds long — Apple's spec targets 6 with keyframes every 2. Delivery is a CDN: segments are immutable, so caches hold them for a long time; an origin shield protects storage on a premiere. The player does adaptive bitrate per segment from bandwidth and buffer level. I'd prioritize the transcode queue, transcode rare rungs lazily for the long tail, and track startup time and rebuffer ratio from player beacons as the real SLOs."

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
node /path/to/05-field-notes/49-streaming-video/lab/serve.ts 8000
```

`lab/serve.ts` is a zero-dep static server that adds `Access-Control-Allow-Origin: *` (so the hls.js demo page can load local playlists), sets HLS content types, and marks segments `immutable` while playlists are `no-cache`. Smoke-tested on Node v22.22.3, 2026-10-27: playlist and segment return 200 with the CORS header; a `../` traversal attempt returns 404.

Checks:
1. `ffprobe -select_streams v -show_frames -show_entries frame=pict_type,pts_time -of csv 720p_000.ts | grep ',I'` → three I-frames exactly 2 s apart (absolute `pts_time` may start at a non-zero offset in MPEG-TS; compare the differences).
2. `grep EXTINF 720p.m3u8 | head` → durations ≈ 6.0 s, matching the 360p playlist line by line (aligned).
3. Open the hls.js demo page (https://hls-js.netlify.app/demo/) with `http://localhost:8000/master.m3u8` (`lab/serve.ts` already sends the CORS header). In DevTools Network, throttle to "Slow 4G" → requests switch from `720p_xxx.ts` to `360p_xxx.ts`; un-throttle → back to 720p after a few segments.

## Node.js angle

- Node is the control plane, not the encoder: the API issues presigned multipart upload URLs, records metadata, and enqueues transcode jobs; `ffmpeg` runs in separate workers/containers. If a Node worker drives ffmpeg, use `child_process.spawn` with an argument array (never a shell string built from user input) and stream its stderr for progress.
- Never proxy video bytes through the Node API; let the CDN/object store serve segments. If you must serve files (as in the lab), stream with `createReadStream().pipe(res)` and support `Range` requests for MP4.
- Playback beacons (startup time, rebuffer events) arrive at high volume: accept them with a tiny handler that batches into a queue, and return 204 immediately.
- Signed playback URLs/cookies for paid content are generated per session in Node (HMAC over path + expiry); keep their TTL longer than a typical viewing session or the player fails mid-movie.

## Further reading

- Apple, "HLS Authoring Specification for Apple Devices": https://developer.apple.com/documentation/http-live-streaming/hls-authoring-specification-for-apple-devices
- RFC 8216 "HTTP Live Streaming": https://www.rfc-editor.org/rfc/rfc8216
- Netflix Tech Blog, "Per-Title Encode Optimization" (2015) and Open Connect overview.
- Spiteri, Urgaonkar, Sitaraman, "BOLA: Near-Optimal Bitrate Adaptation for Online Videos", INFOCOM 2016.
- Huang et al., "A Buffer-Based Approach to Rate Adaptation", SIGCOMM 2014.
