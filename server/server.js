// MakeConvert API. Files live in a temp folder only, and are deleted after JOB_TTL_MIN.
import express from 'express';
import crypto from 'node:crypto';
import { createWriteStream, readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { convert, CONVERT_UID, UserError } from './convert.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FORMATS = JSON.parse(readFileSync(path.join(HERE, 'formats.json'), 'utf8'));
const env = process.env;
const PROJECT_ID = env.FIREBASE_PROJECT_ID || 'makebytechd';
const ORIGINS = (env.ALLOWED_ORIGINS || 'https://makeconvert.web.app,https://makeconvert.firebaseapp.com,http://localhost:5173').split(',').map(s => s.trim());
const MAX_GUEST = Number(env.MAX_MB_GUEST || 50);
const MAX_USER = Number(env.MAX_MB_USER || 150);
const TTL = Number(env.JOB_TTL_MIN || 30) * 60_000;

/* ---- Firebase (sign-in check needs only the project id; history needs the service account) ---- */
let db = null;
if (env.FIREBASE_SERVICE_ACCOUNT) {
  const raw = env.FIREBASE_SERVICE_ACCOUNT.trim();
  const key = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString());
  initializeApp({ credential: cert(key), projectId: PROJECT_ID });
  db = getFirestore();
} else initializeApp({ projectId: PROJECT_ID });

async function userOf(req) {
  const token = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) return null;
  try { return (await getAuth().verifyIdToken(token)).uid; } catch { return null; }
}
const historyOf = uid => db.collection('mcUsers').doc(uid).collection('history');

/* ---- Jobs: one conversion at a time, so a small server doesn't run out of memory ---- */
const ROOT = path.join(os.tmpdir(), 'makeconvert');
await fs.rm(ROOT, { recursive: true, force: true });
await fs.mkdir(ROOT, { recursive: true, mode: 0o711 });
await fs.chmod(ROOT, 0o711);
const jobs = new Map();
const queue = [];
let busy = false;

async function work() {
  if (busy) return;
  const job = queue.shift();
  if (!job) return;
  busy = true; job.status = 'converting';
  try {
    if (CONVERT_UID) { await fs.chown(job.dir, CONVERT_UID, CONVERT_UID); await fs.chown(job.src, CONVERT_UID, CONVERT_UID); }
    const { file, ext } = await convert({ ...job, progress: p => { job.progress = p; } });
    const stat = await fs.lstat(file);
    if (!stat.isFile() || !stat.size) throw new UserError('The result was empty. Is the file damaged?');
    Object.assign(job, { status: 'done', progress: 100, file, size: stat.size, outName: `${job.base}.${ext}` });
    if (job.uid && db) historyOf(job.uid).add({ name: job.outName, from: job.from, to: job.to, size: stat.size, createdAt: FieldValue.serverTimestamp() }).catch(e => console.error('history', e.message));
  } catch (e) {
    console.error(`job ${job.from}->${job.to}:`, e.message);
    Object.assign(job, { status: 'error', error: e instanceof UserError ? e.message : `Couldn't convert this ${job.from.toUpperCase()} file. It may be damaged or protected.` });
  } finally {
    if (CONVERT_UID) await fs.chown(job.dir, 0, 0).catch(() => {});   // lock it away from later jobs
    if (job.removed) await fs.rm(job.dir, { recursive: true, force: true });
    job.done = Date.now(); busy = false; work();
  }
}

async function remove(job) {
  jobs.delete(job.id);
  const i = queue.indexOf(job); if (i >= 0) queue.splice(i, 1);
  if (job.status === 'converting') job.removed = true;
  else await fs.rm(job.dir, { recursive: true, force: true });
}
setInterval(() => { for (const j of jobs.values()) if (j.done && Date.now() - j.done > TTL) remove(j); }, 60_000).unref();

/* ---- HTTP ---- */
const app = express();
app.set('trust proxy', Number(env.TRUST_PROXY_HOPS || 1));
app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && ORIGINS.includes(origin)) res.set({ 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '600' });
  res.set('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const hits = new Map();
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 10 * 60_000);
  if (list.length >= Number(env.RATE_LIMIT || 30)) return true;
  list.push(now); hits.set(ip, list); return false;
}
setInterval(() => hits.clear(), 60 * 60_000).unref();

app.get('/api/health', (_req, res) => res.json({ ok: true, history: !!db, maxGuestMB: MAX_GUEST, maxUserMB: MAX_USER }));

// The request body is the file itself: POST /api/jobs?name=song.mp4&to=mp3
let receiving = 0;
app.post('/api/jobs', async (req, res) => {
  const fail = (code, error) => { res.status(code).set('Connection', 'close').json({ error }); };
  const name = String(req.query.name || '').slice(-200);
  const to = String(req.query.to || '').toLowerCase();
  let from = path.extname(name).slice(1).toLowerCase();
  from = Object.hasOwn(FORMATS.aliases, from) ? FORMATS.aliases[from] : from;
  const group = FORMATS.groups.find(g => g.inputs.includes(from));
  if (!group || !group.outputs.includes(to) || from === to) return fail(400, "That conversion isn't supported.");
  if (limited(req.get('cf-connecting-ip') || req.ip)) return fail(429, 'Too many files in a short time. Wait a few minutes.');
  if (queue.length + receiving >= 8 || jobs.size >= 40) return fail(503, 'The converter is busy. Try again in a minute.');

  receiving++;
  let dir;
  try {
    const uid = await userOf(req);
    const max = (uid ? MAX_USER : MAX_GUEST) * 1024 * 1024;
    const tooBig = () => fail(413, `Files can be up to ${uid ? MAX_USER : MAX_GUEST} MB.${uid ? '' : ` Sign in for ${MAX_USER} MB.`}`);
    if (Number(req.get('content-length')) > max) return tooBig();
    dir = await fs.mkdtemp(path.join(ROOT, 'job-'));
    const src = path.join(dir, `input.${from}`);
    let size = 0;
    await pipeline(req, new Transform({ transform(chunk, _enc, cb) { size += chunk.length; cb(size > max ? new Error('too big') : null, chunk); } }), createWriteStream(src));
    if (!size) throw new Error('empty');
    const base = path.basename(name, path.extname(name)).replace(/[\x00-\x1f\x7f"\\/]+/g, '_').slice(0, 120) || 'file';
    const job = { id: crypto.randomBytes(18).toString('base64url'), status: 'queued', progress: 0, from, to, group: group.id, base, dir, src, uid };
    jobs.set(job.id, job); queue.push(job); dir = null;
    res.status(201).json({ id: job.id });
    work();
  } catch (e) {
    if (!res.headersSent && !req.destroyed) fail(400, e.message === 'too big' ? 'That file is too big.' : "The upload didn't finish. Try again.");
  } finally {
    receiving--;
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

app.get('/api/jobs/:id', (req, res) => {
  const j = jobs.get(req.params.id);
  if (!j) return res.status(404).json({ error: 'This file has expired. Convert it again.' });
  res.set('Cache-Control', 'no-store').json({ status: j.status, progress: j.progress, ahead: j.status === 'queued' ? queue.indexOf(j) + (busy ? 1 : 0) : 0, error: j.error, name: j.outName, size: j.size });
});
app.get('/api/jobs/:id/file', (req, res) => {
  const j = jobs.get(req.params.id);
  if (j?.status !== 'done') return res.status(404).send('This file has expired. Convert it again.');
  res.set('Cache-Control', 'no-store');
  res.download(j.file, j.outName, { dotfiles: 'allow' });
});
app.delete('/api/jobs/:id', async (req, res) => { const j = jobs.get(req.params.id); if (j) await remove(j); res.sendStatus(204); });

app.get('/api/history', async (req, res) => {
  const uid = await userOf(req);
  if (!uid) return res.status(401).json({ error: 'Sign in to see your history.' });
  if (!db) return res.json({ items: [], off: true });
  try {
    const snap = await historyOf(uid).orderBy('createdAt', 'desc').limit(50).get();
    res.json({ items: snap.docs.map(d => ({ ...d.data(), createdAt: d.data().createdAt?.toMillis?.() || Date.now() })) });
  } catch (e) { console.error(e.message); res.status(500).json({ error: "Couldn't load history." }); }
});
app.delete('/api/history', async (req, res) => {
  const uid = await userOf(req);
  if (!uid) return res.status(401).json({ error: 'Sign in first.' });
  try {
    if (db) await db.recursiveDelete(historyOf(uid));
    res.sendStatus(204);
  } catch (e) { console.error(e.message); res.status(500).json({ error: "Couldn't clear history." }); }
});

const server = app.listen(Number(env.PORT || 8080), () => console.log('MakeConvert API on', server.address().port));
server.requestTimeout = 20 * 60_000;
