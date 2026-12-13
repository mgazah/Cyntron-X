'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BUNDLE_VERSION = 2;
const MAX_FILES = 10000;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 16 * 1024 * 1024;

function assertSafeName(name) {
  if (typeof name !== 'string' || !name || name === '.' || name === '..' || path.basename(name) !== name) {
    throw new Error(`Invalid session file name: ${name}`);
  }
}

function encodeFiles(files) {
  const entries = {};
  let count = 0;
  let totalBytes = 0;
  for (const [name, value] of files) {
    assertSafeName(name);
    if (++count > MAX_FILES) throw new Error('Session contains too many files');
    const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value);
    if (buffer.length > MAX_FILE_BYTES) throw new Error(`Session file is too large: ${name}`);
    totalBytes += buffer.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Session bundle is too large');
    entries[name] = buffer.toString('base64');
  }
  if (!entries['creds.json']) throw new Error('Session bundle is missing creds.json');
  const payload = JSON.stringify({ version: BUNDLE_VERSION, files: entries });
  return zlib.gzipSync(Buffer.from(payload, 'utf8'), { level: 9 });
}

function encodeSessionDirectorySync(dir) {
  if (!fs.existsSync(path.join(dir, 'creds.json'))) {
    throw new Error('Session is missing creds.json');
  }
  const files = fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => [entry.name, fs.readFileSync(path.join(dir, entry.name))]);
  return encodeFiles(files);
}

function decodeSessionBundle(input) {
  const raw = Buffer.isBuffer(input) ? input : Buffer.from(input);
  let parsed;
  try {
    parsed = JSON.parse(zlib.gunzipSync(raw).toString('utf8'));
  } catch {
    // Legacy Cyntron-X session IDs contain only the raw creds.json JSON.
    parsed = JSON.parse(raw.toString('utf8'));
    return new Map([['creds.json', Buffer.from(JSON.stringify(parsed), 'utf8')]]);
  }
  if (parsed?.version !== BUNDLE_VERSION || !parsed.files || typeof parsed.files !== 'object') {
    throw new Error('Unsupported session bundle format');
  }
  const files = new Map();
  let totalBytes = 0;
  for (const [name, encoded] of Object.entries(parsed.files)) {
    assertSafeName(name);
    if (typeof encoded !== 'string') throw new Error(`Invalid session file: ${name}`);
    const value = Buffer.from(encoded, 'base64');
    if (value.length > MAX_FILE_BYTES) throw new Error(`Session file is too large: ${name}`);
    totalBytes += value.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Session bundle is too large');
    files.set(name, value);
  }
  if (!files.has('creds.json')) throw new Error('Session bundle is missing creds.json');
  JSON.parse(files.get('creds.json').toString('utf8'));
  return files;
}

module.exports = { encodeSessionDirectorySync, decodeSessionBundle };
