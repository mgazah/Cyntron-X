const yts = require('yt-search');
const { getYoutubeFile } = require('../../utils/ytdownload');

const MAX_SECONDS = 10 * 60;

function youtubeId(text) {
  const m = String(text || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

module.exports = {
  name: 'ytvideo',
  aliases: ['ytv', 'ytmp4', 'ytvid', 'video'],
  category: 'media',
  description: 'Download video from YouTube',
  usage: '.video <video name or URL>',

  async execute(sock, msg, args, extra) {
    const chatId = extra?.from || msg.key.remoteJid;
    const query = args.join(' ').trim();

    if (!query) {
      return sock.sendMessage(chatId, {
        text: '🎬 Please provide a video name or YouTube URL.'
      }, { quoted: msg });
    }

    try { await sock.sendMessage(chatId, { react: { text: '🎬', key: msg.key } }); } catch {}

    let video;

    try {
      const id = youtubeId(query);

      if (id) {
        let title = 'video';
        let seconds = 0;

        try {
          const info = await yts({ videoId: id });
          if (info?.title) { title = info.title; seconds = info.seconds || 0; }
        } catch {}

        video = { url: `https://www.youtube.com/watch?v=${id}`, title, seconds };
      } else {
        const { videos } = await yts(query);
        video = videos?.[0];
      }

      if (!video) {
        return sock.sendMessage(chatId, { text: '❌ No videos found for that search.' }, { quoted: msg });
      }

      if (video.seconds && video.seconds > MAX_SECONDS) {
        return sock.sendMessage(chatId, { text: '❌ Videos longer than 10 minutes are not supported.' }, { quoted: msg });
      }

      const buffer = await getYoutubeFile(video.url, 'video', video.title);
      const safeTitle = String(video.title).replace(/[^\w\s\-()]/g, '').trim() || 'video';

      if (buffer.length > 16 * 1024 * 1024) {
        await sock.sendMessage(chatId, {
          document: buffer,
          mimetype: 'video/mp4',
          fileName: `${safeTitle}.mp4`,
          caption: video.title
        }, { quoted: msg });
      } else {
        await sock.sendMessage(chatId, {
          video: buffer,
          mimetype: 'video/mp4',
          caption: video.title
        }, { quoted: msg });
      }
    } catch (error) {
      console.error('[VIDEO] Error:', error?.message || error);
      try { await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } }); } catch {}

      const info = video?.url ? `\n\n🎬 *${video.title}*\n🔗 ${video.url}` : '';

      await sock.sendMessage(chatId, {
        text: `❌ I could not download that video right now. The download services are busy or blocked.${info}\n\n_Try again in a minute._`
      }, { quoted: msg });
    }
  }
};
