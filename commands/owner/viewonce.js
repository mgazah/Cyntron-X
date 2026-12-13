/**
 * View-once retrieval.
 *
 * .vv       — reveal in the current chat
 * .vv dm    — reveal in the bot owner's private chat
 * .vv2      — legacy alias; reveal in the current chat
 */

const fs = require('fs');
const {
  downloadContentFromMessage,
  downloadMediaMessage
} = require('@whiskeysockets/baileys');
const {
  createTempFilePath,
  deleteTempFile
} = require('../../utils/tempManager');
const viewOnceCache = require('../../utils/viewOnceCache');

const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage'
];

const MEDIA = {
  imageMessage: { type: 'image', ext: 'jpg' },
  videoMessage: { type: 'video', ext: 'mp4' },
  audioMessage: { type: 'audio', ext: 'mp4' }
};

const quietLogger = {
  level: 'silent',
  child() { return this; },
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {}
};

function unwrap(message) {
  let current = message;
  let wrapped = false;

  for (let i = 0; i < 12 && current; i += 1) {
    const wrapper = WRAPPERS.find(key => current[key]?.message);
    if (!wrapper) break;
    if (wrapper.startsWith('viewOnceMessage')) wrapped = true;
    current = current[wrapper].message;
  }

  return { message: current, wrapped };
}

function extractMedia(message) {
  if (!message) return null;
  const { message: inner, wrapped } = unwrap(message);
  if (!inner) return null;

  const key = Object.keys(MEDIA).find(type => inner[type]);
  if (!key) return null;

  const node = inner[key];
  if (!wrapped && !node.viewOnce) return null;
  return { key, node, ...MEDIA[key] };
}

function getContext(msg) {
  const candidates = [
    msg.message?.extendedTextMessage?.contextInfo,
    msg.message?.buttonsResponseMessage?.contextInfo,
    msg.message?.templateButtonReplyMessage?.contextInfo,
    msg.message?.listResponseMessage?.contextInfo,
    msg.message?.imageMessage?.contextInfo,
    msg.message?.videoMessage?.contextInfo,
    msg.message?.stickerMessage?.contextInfo
  ];
  return candidates.find(context => context?.quotedMessage) || null;
}

function selfJid(sock) {
  const id = sock.user?.id || '';
  return `${id.split(':')[0]}@s.whatsapp.net`;
}

function syntheticQuoted(context, fallbackJid) {
  return {
    key: {
      remoteJid: context.remoteJid || fallbackJid,
      id: context.stanzaId,
      participant: context.participant,
      fromMe: Boolean(context.fromMe)
    },
    message: context.quotedMessage
  };
}

async function streamToFile(info) {
  const path = createTempFilePath('vv', info.ext);
  try {
    const stream = await downloadContentFromMessage(info.node, info.type);
    const output = fs.createWriteStream(path);
    await new Promise((resolve, reject) => {
      stream.pipe(output);
      stream.on('error', reject);
      output.on('error', reject);
      output.on('finish', resolve);
    });
    if (!fs.statSync(path).size) throw new Error('empty media stream');
    return path;
  } catch (error) {
    deleteTempFile(path);
    throw error;
  }
}

async function bufferFallback(sock, context, info, remoteJid) {
  const cached = viewOnceCache.get(context.stanzaId);
  const quoted = cached || syntheticQuoted(context, remoteJid);
  const reuploadRequest = typeof sock.updateMediaMessage === 'function'
    ? sock.updateMediaMessage.bind(sock)
    : undefined;

  const buffer = await downloadMediaMessage(quoted, 'buffer', {}, {
    logger: quietLogger,
    ...(reuploadRequest ? { reuploadRequest } : {})
  });
  if (!buffer?.length) throw new Error('WhatsApp returned an empty media file');
  return { buffer, info };
}

function captionFor(info) {
  if (info.node.caption) return info.node.caption;
  if (info.type === 'image') return '🖼️ *ViewOnce Image*';
  if (info.type === 'video') return '🎬 *ViewOnce Video*';
  return '';
}

async function sendMedia(sock, destination, media, options) {
  const { info } = media;
  const common = info.type === 'audio'
    ? { mimetype: info.node.mimetype || 'audio/mp4', ptt: Boolean(info.node.ptt) }
    : { caption: captionFor(info) };

  if (media.path) {
    const payload = info.type === 'image'
      ? { image: { url: media.path }, ...common }
      : info.type === 'video'
        ? { video: { url: media.path }, mimetype: info.node.mimetype || 'video/mp4', ...common }
        : { audio: { url: media.path }, ...common };
    await sock.sendMessage(destination, payload, options);
    return;
  }

  const payload = info.type === 'image'
    ? { image: media.buffer, ...common }
    : info.type === 'video'
      ? { video: media.buffer, mimetype: info.node.mimetype || 'video/mp4', ...common }
      : { audio: media.buffer, ...common };
  await sock.sendMessage(destination, payload, options);
}

module.exports = {
  name: 'viewonce',
  aliases: ['vv', 'vv2', 'rvo', 'readvo', 'readviewonce'],
  category: 'owner',
  ownerOnly: true,
  description: 'Reveal view-once media; use .vv dm to send it privately',
  usage: '.vv (reply to view-once) | .vv dm',

  async execute(sock, msg, args, extra) {
    const chatId = extra.from || msg.key.remoteJid;
    const command = String(extra.command || '').toLowerCase();
    const sendPrivately = command === 'vv' && String(args[0] || '').toLowerCase() === 'dm';
    const destination = sendPrivately ? selfJid(sock) : chatId;
    const context = getContext(msg);

    if (!context?.quotedMessage) {
      return extra.reply?.(`❌ Reply directly to a view-once photo, video or audio with *${extra.prefix || '.'}vv*.`);
    }

    let info = extractMedia(context.quotedMessage);
    const cached = viewOnceCache.get(context.stanzaId);
    if (!info && cached) info = extractMedia(cached.message);
    if (!info) {
      return extra.reply?.('❌ That message is not a supported view-once photo, video or audio.');
    }

    let path = null;
    try {
      let media;
      try {
        path = await streamToFile(info);
        media = { path, info };
      } catch (directError) {
        console.log(`[VV] direct stream failed: ${directError.message}; trying cached fallback`);
        media = await bufferFallback(sock, context, info, chatId);
      }

      await sendMedia(sock, destination, media, destination === chatId ? { quoted: msg } : undefined);
      await extra.react?.('✅');
      if (sendPrivately) {
        await extra.reply?.('✅ Retrieved and sent to the bot owner’s private chat.');
      }
    } catch (error) {
      console.error('[VV] retrieval failed:', error);
      await extra.reply?.(`❌ Could not retrieve that media: ${error.message || 'Unknown error'}`);
    } finally {
      if (path) deleteTempFile(path);
    }
  }
};
