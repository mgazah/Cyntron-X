const yts = require('yt-search');
const config = require('../../config');
const { getYoutubeFile } = require('../../utils/ytdownload');

module.exports = {
  name: 'play3',
  aliases: ['song3', 'yt3', 'mp3doc'],
  category: 'media',
  description: 'Download a YouTube audio and send it as a document (MP3)',
  usage: '.play3 <youtube url or search>',
  ownerOnly: false,

  async execute(sock, msg, args, extra) {
    const chatId = extra.from;
    const query = args.join(' ').trim();

    if (!query) return extra.reply(`Usage: ${config.prefix || '.'}play3 <song name>`);

    try { await sock.sendMessage(chatId, { react: { text: '⏳', key: msg.key } }); } catch {}

    try {
      const search = await yts(query);
      const video = search.videos[0];
      if (!video) throw new Error('No results found');

      const buffer = await getYoutubeFile(video.url, 'audio', video.title);
      const safeTitle = video.title.replace(/[<>:"/\\|?*]/g, '').trim().slice(0, 80) || 'song';

      await sock.sendMessage(chatId, {
        document: buffer,
        mimetype: 'audio/mpeg',
        fileName: `${safeTitle}.mp3`
      }, { quoted: msg });

      try { await sock.sendMessage(chatId, { react: { text: '✅', key: msg.key } }); } catch {}
    } catch (err) {
      console.error('[Play3]', err.message);
      try { await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } }); } catch {}
      await extra.reply(`❌ ${err.message}`);
    }
  }
};
