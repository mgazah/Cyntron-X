const entries = new Map();
const TTL_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 200;

function set(id, message) {
  if (!id || !message) return;
  entries.set(String(id), { message, expires: Date.now() + TTL_MS });

  while (entries.size > MAX_ENTRIES) {
    entries.delete(entries.keys().next().value);
  }
}

function get(id) {
  if (!id) return null;
  const key = String(id);
  const entry = entries.get(key);
  if (!entry) return null;
  if (entry.expires <= Date.now()) {
    entries.delete(key);
    return null;
  }
  return entry.message;
}

function remove(id) {
  if (id) entries.delete(String(id));
}

module.exports = { set, get, remove };
