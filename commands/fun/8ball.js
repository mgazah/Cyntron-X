/**
 * Magic 8-Ball Command
 */

module.exports = {
  name: '8ball',
  aliases: ['ask', 'magic8'],
  category: 'fun',
  description: 'Answer a yes-or-no question',
  usage: '.8ball <question>',
  async execute(sock, msg, args, extra) {
    const question = args.join(' ').trim();

    if (!question) {
      return extra.reply(
        '🎱 Ask me a yes-or-no question.\n\n' +
        '*Example:* .8ball Will I become successful?'
      );
    }

    const answers = [
      '✅ Definitely yes.',
      '✅ Most likely.',
      '🤔 Maybe.',
      '⚠️ Ask again later.',
      '❌ Probably not.',
      '❌ Definitely not.',
      '😅 The future is unclear.'
    ];

    const answer = answers[Math.floor(Math.random() * answers.length)];
    return extra.reply(`🎱 *Magic 8-Ball*\n\n❓ ${question}\n\n💬 ${answer}`);
  }
};
