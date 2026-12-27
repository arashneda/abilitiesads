// Reproducible derivatives. Requires FFmpeg with libwebp; originals are read-only.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const kind = process.argv[2] || 'all';
if (!['video', 'photo', 'all'].includes(kind)) throw Error('Usage: node script/generate-preview-media.mjs [video|photo|all]');
const assets = [];
function generate(source, target, isVideo) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const scale = isVideo ? 800 : 1100;
  const convert = (seek, output = target) => spawnSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
    ...(isVideo ? ['-ss', String(seek)] : []),
    '-i', source, '-an', '-sn', '-frames:v', '1',
    '-vf', 'scale=' + scale + ':' + scale + ':force_original_aspect_ratio=decrease:force_divisible_by=2',
    '-c:v', 'libwebp', '-quality', isVideo ? '69' : '76', '-compression_level', '6', output
  ], { encoding: 'utf8' });
  if (isVideo) {
    // Avoid the frequently blank/title-only opening frame. Sample three
    // positions and retain the most detailed still (encoded size proxy).
    const probe = spawnSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',source], {encoding:'utf8'});
    const duration = Number(probe.stdout?.trim());
    const positions = duration > 1 ? [0.18, 0.35, 0.55].map(f => Math.min(duration*f, duration-0.2)) : [0];
    const sample = target.replace(/\.webp$/, '.sample.webp');
    let best = null;
    for (const seek of positions) {
      const result = convert(seek, sample);
      if (result.status !== 0 || !fs.existsSync(sample)) continue;
      const frame = fs.readFileSync(sample);
      if (!best || frame.length > best.length) best = frame;
    }
    if (fs.existsSync(sample)) fs.unlinkSync(sample);
    if (!best) throw Error('No video frame extracted from '+source);
    fs.writeFileSync(target,best);
  } else {
    const result = convert(0);
    if (result.status !== 0 || !fs.existsSync(target)) throw Error('FFmpeg failed: ' + source + ': ' + (result.stderr || result.error));
  }
  const bytes = fs.readFileSync(target);
  if (bytes.length < 20 || bytes.length >= fs.statSync(source).size) throw Error('Invalid or non-reducing derivative ' + target);
  console.log('PREVIEW_SIZE ' + target + ' ' + bytes.length + ' original=' + fs.statSync(source).size);
  assets.push({ path: target, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
  if (process.env.PREVIEW_EXPORT === '1') {
    // Chunk only public portfolio derivatives; original media is retained unchanged.
    const b64 = bytes.toString('base64');
    for (let offset=0, index=0; offset<b64.length; offset+=1800, index++)
      console.log('PREVIEW_DATA ' + target + ' ' + index + ' ' + b64.slice(offset,offset+1800));
  }
}
if (kind === 'all' || kind === 'video') {
  for (const n of ['001','003','005','007','009','011'])
    generate('videoAi/'+n+'.mp4','videoAi/posters/'+n+'.webp',true);
}
if (kind === 'all' || kind === 'photo') {
  for (const n of ['017','103','105','109'])
    generate('photo/'+n+'.webp','photo/previews/'+n+'.webp',false);
}
console.log('PREVIEW_MANIFEST ' + JSON.stringify(assets));
