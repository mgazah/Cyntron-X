import { gzipSync } from 'node:zlib';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const BUNDLE_VERSION = 2;
const MAX_FILES = 10000;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 16 * 1024 * 1024;

function assertSafeName(name) {
  if (typeof name !== 'string' || !name || name === '.' || name === '..' || path.basename(name) !== name) {
    throw new Error(`Invalid session file name: ${name}`);
  }
}

export async function encodeSessionDirectory(dir) {
  const entries = {};
  let count = 0;
  let totalBytes = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    assertSafeName(entry.name);
    if (++count > MAX_FILES) throw new Error('Session contains too many files');
    const value = await readFile(path.join(dir, entry.name));
    if (value.length > MAX_FILE_BYTES) throw new Error(`Session file is too large: ${entry.name}`);
    totalBytes += value.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Session bundle is too large');
    entries[entry.name] = value.toString('base64');
  }
  if (!entries['creds.json']) throw new Error('Session is missing creds.json');
  JSON.parse(Buffer.from(entries['creds.json'], 'base64').toString('utf8'));
  return gzipSync(Buffer.from(JSON.stringify({ version: BUNDLE_VERSION, files: entries }), 'utf8'), { level: 9 });
}
