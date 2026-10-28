// Run from the folder holding master.m3u8: node /path/to/lab/serve.ts [port]
// Static HLS server with CORS so the hls.js demo page can load local playlists.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const root = process.cwd();
const port = Number(process.argv[2] ?? 8000);
const types: Record<string, string> = {
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.m4s': 'video/iso.segment',
  '.mp4': 'video/mp4',
};

createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)));
  const headers: Record<string, string> = { 'Access-Control-Allow-Origin': '*' };
  if (path !== root && !path.startsWith(root + sep)) {
    res.writeHead(403, headers).end();
    return;
  }
  try {
    const st = await stat(path);
    if (!st.isFile()) throw new Error('not a file');
    const ext = extname(path);
    headers['Content-Type'] = types[ext] ?? 'application/octet-stream';
    headers['Content-Length'] = String(st.size);
    // Segments never change once written; playlists of a VOD are also final, live ones are not.
    headers['Cache-Control'] = ext === '.m3u8' ? 'no-cache' : 'public, max-age=31536000, immutable';
    res.writeHead(200, headers);
    createReadStream(path).pipe(res);
    console.log(`200 ${req.url}`);
  } catch {
    res.writeHead(404, headers).end();
    console.log(`404 ${req.url}`);
  }
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port} (CORS *)`));
