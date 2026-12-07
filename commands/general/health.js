/**
 * Health Command - Show basic bot health information
 */

const os = require('os');
const { loadCommands } = require('../../utils/commandLoader');

const formatUptime = seconds => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
};

const formatBytes = bytes => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

module.exports = {
  name: 'health',
  aliases: ['diagnostics'],
  category: 'general',
  description: 'Show bot health and runtime information',
  usage: '.health',
  async execute(sock, msg, args, extra) {
    const memory = process.memoryUsage();
    let commandCount = 'N/A';

    try {
      commandCount = loadCommands().size;
    } catch (error) {
      console.error('[health] command count:', error.message);
    }

    return extra.reply(
      `💚 *${require('../../config').botName || 'Bot'} Health*\n\n` +
      `📡 Status: *Online*\n` +
      `⏱️ Uptime: *${formatUptime(process.uptime())}*\n` +
      `🧠 Heap: *${formatBytes(memory.heapUsed)} / ${formatBytes(memory.heapTotal)}*\n` +
      `💾 System free: *${formatBytes(os.freemem())}*\n` +
      `⚙️ Node.js: *${process.version}*\n` +
      `📦 Commands: *${commandCount}*`
    );
  }
};
