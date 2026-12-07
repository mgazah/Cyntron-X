/**
 * Rules Command - Display saved group rules
 */

const database = require('../../database');

module.exports = {
  name: 'rules',
  aliases: ['grouprules', 'rule'],
  category: 'admin',
  description: 'Show the group rules',
  usage: '.rules',
  groupOnly: true,
  async execute(sock, msg, args, extra) {
    const settings = database.getGroupSettings(extra.from);
    const rules = settings.rules || '';
    const title = extra.groupName || 'This group';

    return extra.reply(
      `📜 *${title} — Group Rules*\n\n` +
      (rules || '_No rules have been set yet._') +
      '\n\n_Ask an admin to use .setrules to update them._'
    );
  }
};
