require('dotenv').config();

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { fork } = require('child_process');
const express = require('express');
const crypto = require('crypto');
const { decodeSessionBundle } = require('./utils/sessionBundle');

const ROOT = __dirname;
const ACCOUNTS_DIR = path.join(ROOT, process.env.ACCOUNTS_DIR || 'sessions');
const WORKER = path.join(ROOT, 'index.js');
const PORT = Number(process.env.PORT) || 3000;
const MANAGER_TOKEN = process.env.MANAGER_TOKEN || '';
const workers = new Map();

function safeId(value) {
  const id = String(value || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error('Invalid account id');
  return id;
}

function auth(req, res, next) {
  if (!MANAGER_TOKEN) return res.status(503).json({ error: 'MANAGER_TOKEN is not configured' });
  const supplied = req.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  const suppliedBuffer = Buffer.from(supplied);
  const tokenBuffer = Buffer.from(MANAGER_TOKEN);
  if (suppliedBuffer.length !== tokenBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, tokenBuffer)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

function sessionPayload(value) {
  const raw = String(value || '').trim();
  const prefixes = ['Cyntron-X:~', 'cyntron-x:~', 'unstoppable:~', 'sanezo:~', 'suniza:~', 'Ultra-X:~'];
  const prefix = prefixes.find(item => raw.startsWith(item));
  if (!prefix) throw new Error('Invalid SESSION_ID prefix');
  const payload = raw.slice(prefix.length);
  return decodeSessionBundle(Buffer.from(payload, 'base64'));
}

async function accountIds() {
  await fsp.mkdir(ACCOUNTS_DIR, { recursive: true });
  return (await fsp.readdir(ACCOUNTS_DIR, { withFileTypes: true }))
    .filter(entry => entry.isDirectory() && /^[a-zA-Z0-9_-]{1,80}$/.test(entry.name))
    .map(entry => entry.name);
}

function startWorker(id, ownerNumber = '') {
  if (workers.has(id)) return workers.get(id);
  const accountDir = path.join(ACCOUNTS_DIR, id);
  const dataDir = path.join(accountDir, 'data');
  const child = fork(WORKER, [], {
    cwd: ROOT,
    env: {
      ...process.env,
      CYNTRON_WORKER: '1',
      SESSION_ID: '',
      SESSION_NAME: path.relative(ROOT, accountDir),
      DATA_DIR: dataDir,
      OWNER_NUMBER: ownerNumber || process.env.OWNER_NUMBER || '',
      PORT: '0',
      MANAGER_TOKEN: undefined
    },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc']
  });
  const state = { id, ownerNumber, pid: child.pid, child, startedAt: Date.now(), status: 'starting' };
  workers.set(id, state);
  child.on('message', message => {
    if (message?.type === 'status') state.status = message.status;
  });
  child.on('exit', (code, signal) => {
    workers.delete(id);
    if (code !== 0 && signal !== 'SIGTERM') {
      setTimeout(() => startWorker(id, ownerNumber), 5000).unref();
    }
  });
  return state;
}

async function startAll() {
  for (const id of await accountIds()) {
    const creds = path.join(ACCOUNTS_DIR, id, 'creds.json');
    if (fs.existsSync(creds)) {
      let ownerNumber = '';
      try {
        ownerNumber = JSON.parse(await fsp.readFile(path.join(ACCOUNTS_DIR, id, 'account.json'), 'utf8')).ownerNumber || '';
      } catch {}
      startWorker(id, ownerNumber);
    }
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'cyntron-x-multi-session', sessions: workers.size }));
app.get('/api/sessions', auth, (req, res) => {
  res.json([...workers.values()].map(({ child, ...view }) => view));
});
app.post('/api/sessions', auth, async (req, res) => {
  try {
    const id = safeId(req.body?.id || crypto.randomUUID());
    const files = sessionPayload(req.body?.sessionId);
    const accountDir = path.join(ACCOUNTS_DIR, id);
    await fsp.mkdir(accountDir, { recursive: true });
    for (const [name, contents] of files) {
      const target = path.join(accountDir, name);
      const temp = `${target}.tmp`;
      await fsp.writeFile(temp, contents, { mode: 0o600 });
      await fsp.rename(temp, target);
    }
    const ownerNumber = String(req.body?.ownerNumber || '').replace(/\D/g, '');
    await fsp.writeFile(path.join(accountDir, 'account.json'), JSON.stringify({ id, ownerNumber, createdAt: Date.now() }, null, 2), { mode: 0o600 });
    const state = startWorker(id, ownerNumber);
    res.status(201).json({ id, pid: state.pid, status: state.status });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});
app.delete('/api/sessions/:id', auth, async (req, res) => {
  try {
    const id = safeId(req.params.id);
    const state = workers.get(id);
    if (state) state.child.kill('SIGTERM');
    workers.delete(id);
    await fsp.rm(path.join(ACCOUNTS_DIR, id), { recursive: true, force: true });
    res.json({ id, removed: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`[manager] listening on ${PORT}`);
  await startAll();
  if (!MANAGER_TOKEN) console.warn('[manager] MANAGER_TOKEN is empty; registration endpoints are disabled');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const state of workers.values()) state.child.kill('SIGTERM');
    process.exit(0);
  });
}
