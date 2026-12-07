/**
 * SetRules Command - Save group rules
 */

const database = require('../../database');

module.exports = {
  name: 'setrules',
  aliases: ['ruleset', 'addrules'],
  category: 'admin',
  description: 'Set or reset the group rules',
  usage: '.setrules <rules> | .setrules reset',
  groupOnly: true,
  adminOnly: true,
  async execute(sock, msg, args, extra) {
    const rules = args.join(' ').trim();
    const current = database.getGroupSettings(extra.from).rules || '';

    if (!rules) {
      return extra.reply(
        `📜 *Current Group Rules*\n\n${current || '_No rules have been set._'}\n\n` +
        '*Usage:* .setrules <rules>\n*Reset:* .setrules reset'
      );
    }

    if (rules.toLowerCase() === 'reset') {
      database.updateGroupSettings(extra.from, { rules: '' });
      return extra.reply('✅ Group rules have been reset.');
    }

    if (rules.length > 4000) {
      return extra.reply('❌ Rules are too long. Please keep them under 4,000 characters.');
    }

    database.updateGroupSettings(extra.from, { rules });
    return extra.reply(`✅ *Group rules updated.*\n\n${rules}`);
  }
};
