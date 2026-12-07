'use strict';

const os = require('os');

function formatBytes(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

function getCpuSnapshot() {
  return os.cpus().reduce(
    (snapshot, cpu) => {
      const { user, nice, sys, irq, idle } = cpu.times;
      snapshot.idle += idle;
      snapshot.total += user + nice + sys + irq + idle;
      return snapshot;
    },
    { idle: 0, total: 0 }
  );
}

function getCpuUsage(delayMs = 500) {
  return new Promise(resolve => {
    const start = getCpuSnapshot();

    setTimeout(() => {
      const end = getCpuSnapshot();
      const idleDelta = end.idle - start.idle;
      const totalDelta = end.total - start.total;
      const usage = totalDelta === 0 ? 0 : 100 - (idleDelta / totalDelta) * 100;

      resolve(Math.max(0, Math.min(100, usage)));
    }, delayMs);
  });
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
}

module.exports = {
  name: 'system',
  aliases: ['resources', 'sysinfo', 'usage'],
  category: 'tools',
  description: 'Display system RAM and CPU usage',
  usage: '.system',

  async execute(sock, msg, args, extra) {
    try {
      const cpuUsage = await getCpuUsage();
      const totalRam = os.totalmem();
      const freeRam = os.freemem();
      const usedRam = totalRam - freeRam;
      const ramUsage = (usedRam / totalRam) * 100;
      const processMemory = process.memoryUsage();

      const text = [
        '╭━━〔 ⚜️ 𝐂𝐘𝐍𝐓𝐑𝐎𝐍-𝐗 ⚜️ 〕━━⬣',
        '┃ 📊 *SYSTEM RESOURCE USAGE*',
        '┃',
        '┃ ╭━━〔 🖥️ *SYSTEM STATUS* 〕━━⬣',
        '┃ ┃',
        `┃ ┃ 🧠 *CPU Usage:* ${cpuUsage.toFixed(2)}%`,
        `┃ ┃ ⚙️ *CPU Cores:* ${os.cpus().length}`,
        `┃ ┃ 💾 *RAM Usage:* ${formatBytes(usedRam)} / ${formatBytes(totalRam)}`,
        `┃ ┃ 📈 *RAM Percentage:* ${ramUsage.toFixed(2)}%`,
        `┃ ┃ 🟢 *Free RAM:* ${formatBytes(freeRam)}`,
        '┃ ┃',
        '┃ ┃ 📦 *Bot Process Memory*',
        `┃ ┃ ├─ RSS: ${formatBytes(processMemory.rss)}`,
        `┃ ┃ ├─ Heap Used: ${formatBytes(processMemory.heapUsed)}`,
        `┃ ┃ └─ Heap Total: ${formatBytes(processMemory.heapTotal)}`,
        '┃ ┃',
        `┃ ┃ 🕒 *Bot Uptime:* ${formatUptime(process.uptime())}`,
        `┃ ┃ 🟢 *Node.js:* ${process.version}`,
        `┃ ┃ 💻 *Platform:* ${process.platform}`,
        `┃ ┃ 🏗️ *Architecture:* ${process.arch}`,
        '┃ ╰━━━━━━━━━━━━━━━━━━⬣',
        '┃',
        '┃ _𝐂𝐘𝐍𝐓𝐑𝐎𝐍-𝐗 • System resource monitor_',
        '╰━━━━━━━━━━━━━━━━⬣',
        '',
        '> Powered by ⚜️𝐂𝐘𝐍𝐓𝐑𝐎𝐍-𝐗⚜️'
      ].join('\n');

      return sock.sendMessage(extra.from, { text }, { quoted: msg });
    } catch (error) {
      console.error('[SYSTEM COMMAND ERROR]', error);
      return extra.reply('❌ Unable to retrieve system resource information.');
    }
  }
};
