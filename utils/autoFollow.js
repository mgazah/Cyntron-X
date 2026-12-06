'use strict';

/*
 * Auto-follow: makes the bot's number follow the PRIMACY SPX channels,
 * and only these channels.
 *
 * Each entry is the code from the channel link:
 *   https://whatsapp.com/channel/<CODE>
 * To add or remove a channel, edit this list.
 */

const CHANNELS = [
  '0029Vb8sraAH5JM5WTpz0X0z',
  '0029Vb84TR9IXnltkyhYEC3R'
];

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const roleOf = meta => meta?.viewer_metadata?.role || meta?.viewerMeta?.role || meta?.role;

async function followChannels(sock) {
  const phone = String(sock?.user?.id || '').split(':')[0].split('@')[0] || 'bot';

  // Wait a little after connecting so WhatsApp does not rate-limit the account.
  await delay(15000);

  for (const code of CHANNELS) {
    let jid = null;

    try {
      // The codes above are invite codes, so look up the real channel id first.
      const meta = await sock.newsletterMetadata('invite', code);
      jid = meta?.id;
      if (!jid) throw new Error('could not find the channel for this code');

      const role = roleOf(meta);
      if (role && role !== 'GUEST') {
        console.log(`[AUTO-FOLLOW] ${phone} already follows ${jid}`);
        continue;
      }

      await sock.newsletterFollow(jid);
      console.log(`[AUTO-FOLLOW] ${phone} followed ${jid}`);
    } catch (e) {
      // WhatsApp sometimes follows the channel but sends a reply this library
      // cannot read. Check the real state before reporting a failure.
      if (jid && /unexpected response structure/i.test(e.message)) {
        try {
          await delay(2000);
          const meta = await sock.newsletterMetadata('jid', jid);
          const role = roleOf(meta);

          if (role && role !== 'GUEST') {
            console.log(`[AUTO-FOLLOW] ${phone} followed ${jid} (confirmed)`);
          } else {
            console.log(`[AUTO-FOLLOW] follow not confirmed for ${code}`);
          }
        } catch (e2) {
          console.log(`[AUTO-FOLLOW] follow not confirmed for ${code}: ${e2.message}`);
        }
      } else {
        console.log(`[AUTO-FOLLOW] follow failed for ${code}: ${e.message}`);
      }
    }

    await delay(3000);
  }
}

module.exports = { followChannels, CHANNELS };
