'use strict';

/*
 * Shared YouTube downloader for play, song, video and play3.
 *
 * It asks several download services for the file. Services are asked three
 * at a time and the first one that works wins, so one dead service never
 * stops a command.
 *
 * Add your own service with these variables on your host
 * (use {url} where the video link goes):
 *   YT_API_AUDIO=https://example.com/ytmp3?url={url}
 *   YT_API_VIDEO=https://example.com/ytmp4?url={url}
 *
 * Send  .musictest  to the bot to see which services work from your server.
 */

const axios = require('axios');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const PROVIDER_TIMEOUT = 15000;
const BATCH_SIZE = 3;
const MAX_MEDIA_BYTES = 60 * 1024 * 1024;

// u = encoded video link, t = encoded song title
const AUDIO_PROVIDERS = [
  u => `https://api.nexray.eu.cc/downloader/ytplay?q=${u}`,
  u => `https://yt-dl.officialhectormanuel.workers.dev/?url=${u}`,
  u => `https://apiskeith2-production-ec66.up.railway.app/download/audio?url=${u}`,
  u => `https://api.cod3uchiha.com/downloaders/ytmp3?url=${u}&format=mp3`,
  u => `https://apissupreme.vercel.app/media/ytmp3?apikey=supreme&url=${u}`,
  u => `https://api.siputzx.my.id/api/d/ytmp3?url=${u}`,
  u => `https://api.ryzumi.vip/api/downloader/ytmp3?url=${u}`,
  u => `https://api.vreden.my.id/api/ytmp3?url=${u}`,
  u => `https://apis.davidcyriltech.my.id/youtube/mp3?url=${u}`,
  u => `https://api.giftedtech.co.ke/api/download/ytmp3?apikey=gifted&url=${u}`,
  (u, t) => `https://api.nexray.eu.cc/downloader/ytplay?q=${t}`,
  (u, t) => `https://api.nexray.eu.cc/downloader/spotifyplay?q=${t}`
];

const VIDEO_PROVIDERS = [
  u => `https://apissupreme.vercel.app/media/ytmp4?apikey=supreme&url=${u}`,
  u => `https://apiskeith2-production-ec66.up.railway.app/download/video?url=${u}&quality=best`,
  u => `https://api.siputzx.my.id/api/d/ytmp4?url=${u}`,
  u => `https://api.ryzumi.vip/api/downloader/ytmp4?url=${u}`,
  u => `https://api.vreden.my.id/api/ytmp4?url=${u}`,
  u => `https://apis.davidcyriltech.my.id/youtube/mp4?url=${u}`,
  u => `https://api.giftedtech.co.ke/api/download/ytmp4?apikey=gifted&url=${u}`
];

function providerList(kind) {
  const custom = kind === 'audio' ? process.env.YT_API_AUDIO : process.env.YT_API_VIDEO;
  const list = kind === 'audio' ? [...AUDIO_PROVIDERS] : [...VIDEO_PROVIDERS];

  if (custom && custom.includes('{url}')) {
    list.unshift(u => custom.replace('{url}', u));
  }

  return list;
}

// Finds the download link inside whatever JSON a service sends back.
function pickMediaUrl(data) {
  const found = [];

  const walk = (node, key) => {
    if (typeof node === 'string') {
      if (/^https?:\/\//i.test(node.trim())) {
        found.push({ key: String(key || '').toLowerCase(), url: node.trim() });
      }
    } else if (Array.isArray(node)) {
      node.forEach(item => walk(item, key));
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, k);
    }
  };

  walk(data, '');

  const bad = /\.(jpe?g|png|webp|gif)(\?|$)|ytimg\.com|thumb|cover|poster|image|youtube\.com\/watch|youtu\.be\//i;
  const good = found.filter(f => !bad.test(f.url) && !bad.test(f.key));

  const rank = f =>
    /download|^dl$|dlink/.test(f.key) ? 0 :
    /mp3|mp4|audio|video|media|file/.test(f.key) ? 1 :
    /url|link/.test(f.key) ? 2 : 3;

  good.sort((a, b) => rank(a) - rank(b));

  return good[0]?.url || null;
}

// Asks one service for a download link. Returns { host, link, origin }.
async function askProvider(build, encodedUrl, encodedTitle) {
  const requestUrl = build(encodedUrl, encodedTitle);
  const parsed = new URL(requestUrl);

  const res = await axios.get(requestUrl, {
    timeout: PROVIDER_TIMEOUT,
    headers: { 'User-Agent': UA, Accept: 'application/json, */*' }
  });

  const link = pickMediaUrl(res.data);
  if (!link) throw new Error('no download link in the reply');

  return { host: parsed.hostname, link, origin: parsed.origin };
}

async function fetchMedia(link, origin) {
  const r = await axios.get(link, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxContentLength: MAX_MEDIA_BYTES,
    maxBodyLength: MAX_MEDIA_BYTES,
    headers: { 'User-Agent': UA, Referer: `${origin || new URL(link).origin}/` }
  });

  const type = String(r.headers['content-type'] || '').toLowerCase();

  if (/text\/html|application\/json/.test(type)) {
    throw new Error('the link was a web page, not a file');
  }

  const buf = Buffer.from(r.data);

  if (buf.length < 20000) throw new Error('the file was empty or too small');

  return buf;
}

function hostOf(build, encodedUrl, encodedTitle) {
  try {
    return new URL(build(encodedUrl, encodedTitle)).hostname;
  } catch {
    return 'service';
  }
}

// kind = 'audio' or 'video'. Returns a Buffer with the file.
async function getYoutubeFile(videoUrl, kind, title) {
  const encodedUrl = encodeURIComponent(videoUrl);
  const encodedTitle = encodeURIComponent(String(title || '').slice(0, 120));
  const builders = providerList(kind);

  for (let i = 0; i < builders.length; i += BATCH_SIZE) {
    const batch = builders.slice(i, i + BATCH_SIZE);

    const results = await Promise.allSettled(
      batch.map(build => askProvider(build, encodedUrl, encodedTitle))
    );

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
        console.log(`[${kind}] ${result.value.host} gave a link but the file failed: ${e.message}`);
      }
    }
  }

  throw new Error('every download service failed');
}

// Checks every service once without downloading the file.
async function probeProviders() {
  const testUrl = encodeURIComponent('https://youtu.be/60ItHLz5WEA');
  const testTitle = encodeURIComponent('Alan Walker Faded');
  const lines = [];

  for (const kind of ['audio', 'video']) {
    const builders = kind === 'audio' ? AUDIO_PROVIDERS : VIDEO_PROVIDERS;

    const results = await Promise.allSettled(
      builders.map(build => askProvider(build, testUrl, testTitle))
    );

    lines.push(kind === 'audio' ? '🎵 *Audio*' : '🎬 *Video*');

    results.forEach((result, index) => {
      const host = hostOf(builders[index], testUrl, testTitle);

      lines.push(
        result.status === 'fulfilled'
          ? `✅ ${host}`
          : `❌ ${host} — ${String(result.reason?.message || 'failed').slice(0, 50)}`
      );
    });

    lines.push('');
  }

  return lines.join('\n').trim();
}

module.exports = { getYoutubeFile, probeProviders };
