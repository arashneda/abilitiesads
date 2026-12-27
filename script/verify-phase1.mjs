import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const text = p => fs.readFileSync(p, 'utf8');
const video = text('addVideoAi.html');
const photo = text('Photography.html');
const videos = [...video.matchAll(/<button\b[^>]*class="video-preview"[^>]*data-video-src="([^"]+)"[^>]*>/g)];
assert.equal(videos.length, 6);
assert.equal((video.match(/<video\b/g)||[]).length, 1, 'Only the lightbox is a video element.');
assert.doesNotMatch(video, /<video\b[^>]*\bsrc\s*=/i, 'No video has a source at initial render.');
for (const [, source] of videos) {
  assert.ok(fs.existsSync(source), source);
  const poster = source.replace('videoAi/','videoAi/posters/').replace('.mp4','.webp');
  assert.ok(video.includes('src="'+poster+'"'), poster);
  assert.ok(fs.existsSync(poster), poster);
  assert.ok(fs.statSync(poster).size < fs.statSync(source).size, poster);
}
for (const n of ['017','103','105','109']) {
  const full = 'photo/'+n+'.webp', preview = 'photo/previews/'+n+'.webp';
  assert.ok(photo.includes('src="'+preview+'" data-full-src="'+full+'"'), preview);
  assert.ok(fs.existsSync(preview), preview);
  assert.ok(fs.statSync(preview).size < fs.statSync(full).size, preview);
}
assert.equal((text('script/photography.js').match(/dataset\.fullSrc/g)||[]).length, 2);
for (const p of ['script/addVideoAi.js','script/photography.js']) {
  const result = spawnSync(process.execPath, ['--check',p], {encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr);
}
const sitemap=text('sitemap.xml');
const articleFiles=fs.readdirSync('.').filter(p=>/^article-.*\.html$/.test(p));
for (const p of articleFiles) assert.ok(sitemap.includes('https://abilitiesads.com/'+p),p);
console.log('PASS: 6 click-to-load videos, 4 non-destructive image previews, HTML references, JavaScript syntax, all '+articleFiles.length+' article sitemap URLs.');
