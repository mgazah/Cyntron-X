const moodEngine = require('../../utils/personalityMood');

function statusText() {
  const config = moodEngine.getConfig();
  const moods = Object.entries(moodEngine.MOODS)
    .map(([name, value]) => `• ${value.emoji} ${name} — ${value.description}`)
    .join('\n');
  return `🧠 *Cyntron-X Personality*\n━━━━━━━━━━━━━━━━━━━━\n` +
    `*Name:* ${config.name}\n` +
    `*Traits:* ${config.traits.join(', ')}\n` +
    `*Style:* ${config.style}\n` +
    `*Emojis:* ${config.emojis ? 'ON' : 'OFF'}\n\n` +
    `*Available moods:*\n${moods}\n\n` +
    `*Usage:*\n` +
    `• .personality status\n` +
    `• .personality mood <calm|happy|excited|curious|empathetic|focused>\n` +
    `• .personality name <bot name>\n` +
    `• .personality traits <trait1, trait2, trait3>\n` +
    `• .personality style <short style description>\n` +
    `• .personality emojis on|off\n` +
    `• .personality reset`;
}

module.exports = {
  name: 'personality',
  aliases: ['mood', 'botmood'],
  category: 'ai',
  description: 'Configure Cyntron-X personality and dynamic response moods',
  usage: '.personality status | mood <mood> | name <name> | traits <a, b> | style <style> | emojis on/off | reset',
  ownerOnly: true,
  async execute(sock, msg, args, extra) {
    const action = String(args[0] || 'status').toLowerCase();

    if (action === 'status' || action === 'help') {
      return extra.reply(statusText());
    }

    if (action === 'mood') {
      const mood = String(args[1] || '').toLowerCase();
      if (!moodEngine.MOODS[mood]) {
        return extra.reply(`❌ Unknown mood. Choose: ${Object.keys(moodEngine.MOODS).join(', ')}`);
      }
      const state = moodEngine.saveState(extra.from, { mood, intensity: 0.8 });
      return extra.reply(`✅ Mood set to *${state.mood}* for this chat.`);
    }

    if (action === 'name') {
      const name = args.slice(1).join(' ').trim();
      if (!name) return extra.reply('⚠️ Usage: .personality name <bot name>');
      moodEngine.saveConfig({ name });
      return extra.reply(`✅ Personality name set to *${moodEngine.getConfig().name}*.`);
    }

    if (action === 'traits') {
      const traits = args.slice(1).join(' ').split(',').map(item => item.trim()).filter(Boolean);
      if (!traits.length) return extra.reply('⚠️ Usage: .personality traits friendly, witty, helpful');
      moodEngine.saveConfig({ traits });
      return extra.reply(`✅ Traits updated: *${moodEngine.getConfig().traits.join(', ')}*`);
    }

    if (action === 'style') {
      const style = args.slice(1).join(' ').trim();
      if (!style) return extra.reply('⚠️ Usage: .personality style concise and playful');
      moodEngine.saveConfig({ style });
      return extra.reply('✅ Response style updated.');
    }

    if (action === 'emojis') {
      const value = String(args[1] || '').toLowerCase();
      if (!['on', 'off'].includes(value)) return extra.reply('⚠️ Usage: .personality emojis on|off');
      moodEngine.saveConfig({ emojis: value === 'on' });
      return extra.reply(`✅ Personality emojis turned *${value.toUpperCase()}*.`);
    }

    if (action === 'reset') {
      moodEngine.saveConfig(moodEngine.DEFAULT_PERSONALITY);
      moodEngine.reset(extra.from);
      return extra.reply('✅ Personality and this chat\'s mood have been reset to defaults.');
    }

    return extra.reply(statusText());
  }
};
