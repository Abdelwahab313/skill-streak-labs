# Streaming Video to Every Screen

Full notes: [NOTES.md](NOTES.md)

_Field Note · Infrastructure, Distributed Systems · ~40 min_

## What it covers
Uploading a video is the easy 5%. The other 95%:
- a transcoding pipeline that turns one file into a dozen bitrate/codec variants;
- a CDN that serves the right chunk to a phone on bad wifi;
- a player that never lets the viewer see a buffering spinner.

## Core ideas to own
- Upload: resumable multipart upload straight to object storage via presigned URLs, then checksum and probe/validate. Video state machine: uploaded → processing → ready / failed.
- Transcoding is a DAG run by a workflow orchestrator with retries and idempotent tasks:
  - probe;
  - split into GOP-aligned chunks;
  - transcode chunks in parallel to a bitrate ladder (240p … 4K) and codecs (H.264, VP9/AV1);
  - package into HLS/DASH (CMAF) segments plus manifests; one CMAF copy serves both only if all DRMs use `cbcs` encryption (FairPlay requires it);
  - generate thumbnails.
- Adaptive bitrate: the player reads the master manifest and picks a rendition per segment from measured throughput and buffer level. Segments are typically 2–6 s, with keyframes aligned across renditions so switching is seamless.
- Delivery:
  - Segments are immutable, so cache them at the CDN with long TTLs.
  - Live manifests get short TTLs.
  - Add an origin shield; consider multi-CDN.
- Cost: egress dominates, then storage per rendition, then compute (use spot instances for transcoding). Per-title encoding ladders save bandwidth.
- Live streaming differs: RTMP/SRT ingest, a real-time transcode, LL-HLS for low latency.
- Access control: signed URLs or cookies, DRM for premium content.
- QoE metrics: startup time, rebuffer ratio, average bitrate, error rate.

## Classic traps interviewers probe
- Transcoding the whole file serially on one machine.
- Serving segments from origin.
- Keyframes not aligned across renditions, causing glitches when switching.
- Long-cached live manifests.
- Ignoring egress cost.

## How to test your understanding here
1. Self-quiz
   1. Why chunk before transcoding?
   2. How does the player decide which quality to fetch next?
   3. What is cached at the CDN, and for how long?
   4. A transcode worker dies mid-job. What happens?
   5. Where does most of the cost go?
   <details><summary>Answers</summary>

   1. To parallelize across workers. A 2-hour film finishes in minutes, and a failed chunk retries alone.
   2. ABR logic based on recent throughput and buffer occupancy.
   3. Segments: long TTL (immutable). VOD manifests: long. Live manifests: seconds.
   4. The orchestrator lease expires and the task retries on another worker. Output keys are deterministic, so the retry is idempotent.
   5. CDN egress.
   </details>
2. Hands-on: stack-specific lab in `ANGLE.md` in this folder.

## Links to practice items
- Workbench: Job Queue That Survives Crashes
- Field Notes: How Object Stores Work (39); Caching at the Edge (30)
