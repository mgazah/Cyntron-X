/**
 * Shared presence settings — backed by database/bot-settings.json via database.js
 * Modes: 'off' | 'typing' | 'recording' | 'recordtype'
 */
const db = require('../database');
const KEY = 'presenceMode';
const MODES = new Set(['off', 'typing', 'recording', 'recordtype']);
function load() {
  return {
    mode: db.getBotSetting(KEY) || 'off'
  };
}
function save(data) {
  db.setBotSetting(KEY, data.mode || 'off');
}
function getMode() {
  const mode = db.getBotSetting(KEY);
  return MODES.has(mode) ? mode : 'off';
}
function setMode(mode) {
  const normalized = String(mode || '').toLowerCase();
  if (!MODES.has(normalized)) throw new Error(`Invalid presence mode: ${mode}`);
  db.setBotSetting(KEY, normalized);
  return normalized;
}
module.exports = {
  load,
  save,
  getMode,
  setMode,
  MODES
};
