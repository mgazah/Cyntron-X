const { probeProviders } = require('../../utils/ytdownload');

module.exports = {
  name: 'musictest',
  aliases: ['apitest'],
  category: 'media',
  description: 'Checks which music download services work from this server',
  usage: '.musictest',

  async execute(sock, msg, args, extra) {
    if (!extra.isOwner && !msg.key.fromMe) {
      return extra.reply('❌ Owner only.');
    }

    await extra.reply('🔎 Testing the music services from this server. This takes about 15 seconds...');

    try {
      await extra.reply(await probeProviders());
    } catch (e) {
      await extra.reply(`❌ Test failed: ${e.message}`);
    }
  }
};
