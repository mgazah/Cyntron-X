const yts = require('yt-search');
const config = require('../../config');
const { getYoutubeFile } = require('../../utils/ytdownload');

/**
 * Music / song downloader
 * Works with .play, .song, .music, .ytmp3, .yta, .audio
 */

const MAX_SECONDS = 20 * 60;

function youtubeId(text) {
  const m = String(text || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

async function findVideo(query) {
  const id = youtubeId(query);

  if (id) {
    try {
      const info = await yts({ videoId: id });
      if (info && info.title) {
        return {
          url: `https://www.youtube.com/watch?v=${id}`,
          title: info.title,
          seconds: info.seconds
        };
      }
    } catch {}

    return { url: `https://www.youtube.com/watch?v=${id}`, title: 'song', seconds: 0 };
  }

  const search = await yts(query);
  return search?.videos?.[0] || {
    // The audio provider can resolve a title directly when yt-search is blocked.
    url: query,
    title: query,
    seconds: 0
  };
}

async function execute(sock, msg, args, extra) {
  const chatId = extra?.from || msg.key?.remoteJid;
  if (!chatId) return;

  let query = args && args.length ? args.join(' ').trim() : '';

  // Reply to a message with .play to use its text
  if (!query) {
    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    query = quoted?.conversation || quoted?.extendedTextMessage?.text || '';
  }

  if (!query) {
    const prefix = config.prefix || '.';
    return extra.reply(
      `🎵 *MUSIC & SONG DOWNLOADER*\n\n` +
      `*Usage:*\n` +
      `• \`${prefix}play <song name or link>\`\n` +
      `• \`${prefix}song <song name or link>\`\n\n` +
      `*Examples:*\n` +
      `• \`${prefix}play Alan Walker Faded\`\n` +
      `• \`${prefix}play https://youtu.be/60ItHLz5WEA\``
    );
  }

  try { await sock.sendPresenceUpdate('recording', chatId); } catch {}
  try { await sock.sendMessage(chatId, { react: { text: '🎵', key: msg.key } }); } catch {}

  let video;

  try {
    video = await findVideo(query);

    if (!video) {
      try { await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } }); } catch {}
      return extra.reply(`❌ No results found for: _${query}_`);
    }

    if (video.seconds && video.seconds > MAX_SECONDS) {
      return extra.reply('❌ That track is longer than 20 minutes. Please pick a shorter one.');
    }

    const buffer = await getYoutubeFile(video.url, 'audio', video.title);
    const safeTitle = String(video.title).replace(/[<>:"/\\|?*]/g, '').trim().slice(0, 80) || 'song';

    await sock.sendMessage(chatId, {
      audio: buffer,
      mimetype: 'audio/mpeg',
      fileName: `${safeTitle}.mp3`,
      ptt: false
    }, { quoted: msg });

    try { await sock.sendMessage(chatId, { react: { text: '✅', key: msg.key } }); } catch {}
  } catch (err) {
    console.error('[PLAY] Error:', err.message);
    try { await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } }); } catch {}

    const info = video?.url ? `\n\n🎵 *${video.title}*\n🔗 ${video.url}` : '';
    await extra.reply(`❌ I could not download that song right now. The download services are busy or blocked.${info}\n\n_Try again in a minute._`);
  }
}

module.exports = {
  name: 'play',
  aliases: ['song', 'music', 'ytmp3', 'yta', 'audio'],
  category: 'media',
  description: 'Play and download music from YouTube',
  usage: '.play <song name or URL>',
  execute
};
