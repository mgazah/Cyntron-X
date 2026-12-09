'use strict';

/* Shared YouTube downloader for play/song/video. */
const axios = require('axios');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36';
const PROVIDER_TIMEOUT = 15000;
const BATCH_SIZE = 3;
const MAX_MEDIA_BYTES = 60 * 1024 * 1024;

// Keep only providers that currently expose the response shape used below. Hosts
// that frequently disappear are intentionally not hard-coded: operators can add
// one with YT_API_AUDIO / YT_API_VIDEO ({url} is replaced with an encoded URL).
const AUDIO_PROVIDERS = [
  u => `https://api.nexray.eu.cc/downloader/ytplay?q=${u}`,
  u => `https://apissupreme.vercel.app/media/ytmp3?apikey=supreme&url=${u}`,
  (u, t) => `https://api.nexray.eu.cc/downloader/ytplay?q=${t}`,
  (u, t) => `https://api.nexray.eu.cc/downloader/spotifyplay?q=${t}`
];
const VIDEO_PROVIDERS = [
  u => `https://apissupreme.vercel.app/media/ytmp4?apikey=supreme&url=${u}`
];

function providerList(kind) {
  const custom = kind === 'audio' ? process.env.YT_API_AUDIO : process.env.YT_API_VIDEO;
  const list = kind === 'audio' ? [...AUDIO_PROVIDERS] : [...VIDEO_PROVIDERS];
  if (custom && custom.includes('{url}')) list.unshift((u) => custom.replaceAll('{url}', u));
  return list;
}

function pickMediaUrl(data) {
  const found = [];
  const walk = (node, key = '') => {
    if (typeof node === 'string') {
      const value = node.trim();
      if (/^https?:\/\//i.test(value)) found.push({ key: String(key).toLowerCase(), url: value });
    } else if (Array.isArray(node)) node.forEach(item => walk(item, key));
    else if (node && typeof node === 'object') Object.entries(node).forEach(([k, v]) => walk(v, k));
  };
  walk(data);
  const bad = /\.(jpe?g|png|webp|gif)(\?|$)|ytimg\.com|youtube\.com\/watch|youtu\.be\//i;
  const good = found.filter(f => !bad.test(f.url) && !/(thumbnail|thumb|cover|poster|image|preview)/i.test(f.key));
  const rank = f => /download|^dl$|dlink/.test(f.key) ? 0 : /mp3|mp4|audio|video|media|file/.test(f.key) ? 1 : /url|link/.test(f.key) ? 2 : 3;
  good.sort((a, b) => rank(a) - rank(b));
  return good[0]?.url || null;
}

async function askProvider(build, encodedUrl, encodedTitle) {
  const requestUrl = build(encodedUrl, encodedTitle);
  const parsed = new URL(requestUrl);
  const res = await axios.get(requestUrl, {
    timeout: PROVIDER_TIMEOUT,
    headers: { 'User-Agent': UA, Accept: 'application/json, text/plain, */*' }
  });
  const link = pickMediaUrl(res.data);
  if (!link) throw new Error('no download link in the reply');
  return { host: parsed.hostname, link, origin: parsed.origin };
}

async function fetchMedia(link, origin) {
  const r = await axios.get(link, {
    responseType: 'arraybuffer', timeout: 120000,
    maxContentLength: MAX_MEDIA_BYTES, maxBodyLength: MAX_MEDIA_BYTES,
    headers: { 'User-Agent': UA, Referer: `${origin || new URL(link).origin}/` }
  });
  const type = String(r.headers['content-type'] || '').toLowerCase();
  const buf = Buffer.from(r.data);
  if (/text\/html|application\/json/.test(type) || buf.length < 20000) throw new Error('download link did not return a media file');
  // Reject common error pages that lie about their content type.
  const head = buf.subarray(0, 32).toString('utf8').toLowerCase();
  if (head.includes('<html') || head.includes('{"error')) throw new Error('download link returned an error page');
  return buf;
}

function hostOf(build, encodedUrl, encodedTitle) {
  try { return new URL(build(encodedUrl, encodedTitle)).hostname; } catch { return 'service'; }
}

async function getYoutubeFile(videoUrl, kind, title) {
  const encodedUrl = encodeURIComponent(videoUrl);
  const encodedTitle = encodeURIComponent(String(title || '').slice(0, 120));
  const builders = providerList(kind);
  for (let i = 0; i < builders.length; i += BATCH_SIZE) {
    const batch = builders.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map(build => askProvider(build, encodedUrl, encodedTitle)));
    for (let j = 0; j < results.length; j++) {
      const result = results[j];
      if (result.status === 'rejected') {
        console.log(`[${kind}] ${hostOf(batch[j], encodedUrl, encodedTitle)} failed: ${result.reason?.message}`);
        continue;
      }
      try {
        const buf = await fetchMedia(result.value.link, result.value.origin);
        console.log(`[${kind}] ${result.value.host} worked`);
        return buf;
      } catch (e) {
        console.log(`[${kind}] ${result.value.host} gave a bad file: ${e.message}`);
      }
    }
  }
  throw new Error('every download service failed');
}

async function probeProviders() {
  const testUrl = encodeURIComponent('https://youtu.be/60ItHLz5WEA');
  const testTitle = encodeURIComponent('Alan Walker Faded');
  const lines = [];
  for (const kind of ['audio', 'video']) {
    const builders = providerList(kind);
    const results = await Promise.allSettled(builders.map(build => askProvider(build, testUrl, testTitle)));
    lines.push(kind === 'audio' ? '🎵 *Audio*' : '🎬 *Video*');
    results.forEach((result, index) => lines.push(result.status === 'fulfilled' ? `✅ ${hostOf(builders[index], testUrl, testTitle)}` : `❌ ${hostOf(builders[index], testUrl, testTitle)} — ${String(result.reason?.message || 'failed').slice(0, 60)}`));
    lines.push('');
  }
  return lines.join('\n').trim();
}
module.exports = { getYoutubeFile, probeProviders };
