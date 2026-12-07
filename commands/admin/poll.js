/**
 * Poll Command - Create a native WhatsApp group poll
 */

module.exports = {
  name: 'poll',
  aliases: ['vote', 'survey'],
  category: 'admin',
  description: 'Create a poll in a group',
  usage: '.poll <question> | <option 1> | <option 2> [...options]',
  groupOnly: true,
  async execute(sock, msg, args, extra) {
    const parts = args.join(' ').split('|').map(part => part.trim()).filter(Boolean);
    const question = parts.shift();
    const options = [...new Set(parts)];

    if (!question || options.length < 2) {
      return extra.reply(
        '❌ Please provide a question and at least two options.\n\n' +
        '*Usage:* .poll <question> | <option 1> | <option 2>\n' +
        '*Example:* .poll Best meal? | Pilau | Chicken | Chapati'
      );
    }

    if (options.length > 12) {
      return extra.reply('❌ A poll can have no more than 12 options.');
    }

    try {
      await sock.sendMessage(extra.from, {
        poll: {
          name: question,
          values: options,
          selectableCount: 1
        }
      }, { quoted: msg });
    } catch (error) {
      console.error('[poll]', error.message);
      await extra.reply(`❌ Could not create the poll: ${error.message}`);
    }
  }
};
