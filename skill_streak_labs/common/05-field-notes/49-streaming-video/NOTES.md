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

Stack-specific lab and notes: `ANGLE.md` in this folder.

## Further reading

- Apple, "HLS Authoring Specification for Apple Devices": https://developer.apple.com/documentation/http-live-streaming/hls-authoring-specification-for-apple-devices
- RFC 8216 "HTTP Live Streaming": https://www.rfc-editor.org/rfc/rfc8216
- Netflix Tech Blog, "Per-Title Encode Optimization" (2015) and Open Connect overview.
- Spiteri, Urgaonkar, Sitaraman, "BOLA: Near-Optimal Bitrate Adaptation for Online Videos", INFOCOM 2016.
- Huang et al., "A Buffer-Based Approach to Rate Adaptation", SIGCOMM 2014.
