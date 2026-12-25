// All conversion work. Every tool runs as a child process with an empty environment
// (no secrets) and, inside Docker, as an unprivileged user.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = process.env.PYTHON || 'python3';
export const CONVERT_UID = process.getuid?.() === 0 ? Number(process.env.CONVERT_UID || 0) : 0;
const TIMEOUT = Number(process.env.TIMEOUT_MIN || 15) * 60_000;
const MAX_PAGES = 100;

export class UserError extends Error {}

function run(cmd, args, dir, { onOut, onErr } = {}) {
  return new Promise((resolve, reject) => {
    const opts = { cwd: dir, detached: true, env: { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, LANG: 'C.UTF-8' } };
    if (CONVERT_UID) { opts.uid = CONVERT_UID; opts.gid = CONVERT_UID; }
    const child = spawn(cmd, args, opts);
    let out = '', err = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, TIMEOUT);
    child.stdout.on('data', d => { out = (out + d).slice(-20000); onOut?.(String(d)); });
    child.stderr.on('data', d => { err = (err + d).slice(-20000); onErr?.(String(d)); });
    child.on('error', e => { clearTimeout(timer); reject(e); });
    child.on('close', code => {
      clearTimeout(timer);
      if (timedOut) return reject(new UserError('This took too long. Try a smaller file.'));
      if (code === 0) return resolve(out);
      reject(new Error(`${cmd} exited ${code}: ${err.slice(-800)}`));
    });
  });
}

/* ---------- Audio and video (ffmpeg) ---------- */
// The input format is forced from the extension, so a disguised playlist can't make ffmpeg read other files.
const DEMUX = { mp4: 'mov', mov: 'mov', m4v: 'mov', '3gp': 'mov', m4a: 'mov', mkv: 'matroska', webm: 'matroska', avi: 'avi', flv: 'flv', wmv: 'asf', wma: 'asf', mpg: 'mpeg', mp3: 'mp3', wav: 'wav', aac: 'aac', ogg: 'ogg', opus: 'ogg', flac: 'flac', amr: 'amr' };
const AUDIO = {
  mp3: ['-c:a', 'libmp3lame', '-q:a', '2'], wav: ['-c:a', 'pcm_s16le'], m4a: ['-c:a', 'aac', '-b:a', '192k'],
  aac: ['-c:a', 'aac', '-b:a', '192k', '-f', 'adts'], ogg: ['-c:a', 'libvorbis', '-q:a', '5'],
  opus: ['-c:a', 'libopus', '-b:a', '128k'], flac: ['-c:a', 'flac'],
};
const EVEN = ['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'];
const H264 = [...EVEN, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k'];
const VIDEO = {
  mp4: [...H264, '-movflags', '+faststart'], mov: H264, mkv: H264,
  webm: [...EVEN, '-c:v', 'libvpx', '-b:v', '1500k', '-deadline', 'realtime', '-cpu-used', '5', '-pix_fmt', 'yuv420p', '-c:a', 'libvorbis'],
  avi: [...EVEN, '-c:v', 'mpeg4', '-q:v', '5', '-c:a', 'libmp3lame', '-q:a', '4'],
};

async function media(src, from, to, out, dir, progress) {
  const input = ['-protocol_whitelist', 'file,pipe', '-f', DEMUX[from]];
  let info;
  try { info = JSON.parse(await run('ffprobe', ['-v', 'error', ...input, '-show_streams', '-show_format', '-of', 'json', src], dir)); }
  catch { throw new UserError(`This doesn't look like a working .${from} file.`); }
  const video = info.streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = info.streams.find(s => s.codec_type === 'audio');
  let codec;
  if (AUDIO[to]) {
    if (!audio) throw new UserError('This file has no sound to extract.');
    codec = ['-map', '0:a:0', '-vn', ...AUDIO[to]];
  } else if (to === 'gif') {
    if (!video) throw new UserError('This file has no video.');
    codec = ['-t', '30', '-an', '-filter_complex', "[0:v:0]fps=12,scale='min(480,iw)':-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse"];
  } else {
    if (!video) throw new UserError('This file has no video.');
    // Same codecs already? Just change the container: seconds instead of minutes, no quality loss.
    const copy = ['mp4', 'mov', 'mkv'].includes(to) && video.codec_name === 'h264' && (!audio || audio.codec_name === 'aac');
    codec = ['-map', `0:${video.index}`, '-map', '0:a:0?', ...(copy ? ['-c', 'copy'] : VIDEO[to])];
  }
  const total = Math.min(Number(info.format.duration) || 0, to === 'gif' ? 30 : Infinity);
  await run('ffmpeg', ['-nostdin', '-y', '-v', 'error', ...input, '-i', src, ...codec, '-threads', '2', '-progress', 'pipe:1', out], dir, {
    onOut: text => { const m = [...text.matchAll(/out_time_us=(\d+)/g)].pop(); if (m && total) progress(Math.min(99, Math.round(m[1] / 1e4 / total))); },
  });
}

/* ---------- Documents (LibreOffice, pandoc, poppler) ---------- */
const FILTERS = {
  document: { pdf: 'pdf', docx: 'docx:MS Word 2007 XML', doc: 'doc:MS Word 97', odt: 'odt', rtf: 'rtf', txt: 'txt:Text (encoded):UTF8', html: 'html:HTML (StarWriter):EmbedImages' },
  sheet: { pdf: 'pdf', xlsx: 'xlsx', xls: 'xls', ods: 'ods', csv: 'csv:Text - txt - csv (StarCalc):44,34,76', html: 'html' },
  slides: { pdf: 'pdf', pptx: 'pptx', ppt: 'ppt', odp: 'odp' },
};

async function office(src, from, kind, to, dir) {
  const outdir = path.join(dir, 'office');
  const infilter = from === 'txt' ? ['--infilter=Text (encoded):UTF8'] : from === 'csv' ? ['--infilter=CSV:44,34,76'] : [];
  await run('soffice', [`-env:UserInstallation=file://${dir}/lo`, '--headless', '--nologo', '--norestore', ...infilter, '--convert-to', FILTERS[kind][to], '--outdir', outdir, src], dir);
  const base = path.basename(src).replace(/\.[^.]+$/, '');
  const made = path.join(outdir, `${base}.${to}`);
  await fs.access(made).catch(() => { throw new UserError("Couldn't read this file. It may be damaged or password-protected."); });
  return made;
}

async function pdfPages(src, to, dir) {
  const info = await run('pdfinfo', [src], dir).catch(() => { throw new UserError("Couldn't open this PDF. It may be damaged or password-protected."); });
  const pages = Number(/Pages:\s+(\d+)/.exec(info)?.[1] || 0);
  if (pages > MAX_PAGES) throw new UserError(`Pages to images works up to ${MAX_PAGES} pages. This file has ${pages}.`);
  const outdir = path.join(dir, 'pages');
  await run('mkdir', [outdir], dir);
  await run('pdftoppm', [to === 'png' ? '-png' : '-jpeg', '-r', '150', src, path.join(outdir, 'page')], dir);
  const files = (await fs.readdir(outdir)).sort().map(f => path.join(outdir, f));
  if (files.length === 1) return { file: files[0], ext: to };
  const zip = path.join(dir, 'pages.zip');
  await run(PY, ['-I', '-m', 'zipfile', '-c', zip, ...files], dir);
  return { file: zip, ext: 'zip' };
}

async function fromPdf(src, to, dir) {
  if (to === 'jpg' || to === 'png') return pdfPages(src, to, dir);
  if (to === 'txt') {
    const out = path.join(dir, 'result.txt');
    await run('pdftotext', ['-layout', '-enc', 'UTF-8', src, out], dir).catch(() => { throw new UserError("Couldn't open this PDF. It may be password-protected."); });
    if (!(await fs.readFile(out, 'utf8')).trim()) throw new UserError('No text found. This PDF looks like a scan (pictures of pages).');
    return { file: out, ext: to };
  }
  const docx = path.join(dir, 'result.docx');
  await run(PY, ['-I', path.join(HERE, 'py', 'pdf2word.py'), src, docx], dir).catch(e => { if (e instanceof UserError) throw e; throw new UserError("Couldn't convert this PDF. It may be damaged or password-protected."); });
  return { file: to === 'docx' ? docx : await office(docx, 'docx', 'document', to, dir), ext: to };
}

async function markdown(src, to, dir) {
  const target = to === 'pdf' ? 'docx' : to;
  const out = path.join(dir, `result.${target}`);
  // safe.lua removes images and raw code, so nothing outside this file is ever read
  await run('pandoc', ['-s', '-f', 'markdown-raw_html-raw_tex-raw_attribute', '-t', target === 'txt' ? 'plain' : target, '--lua-filter', path.join(HERE, 'py', 'safe.lua'), '--metadata', 'pagetitle=Document', '-o', out, src], dir);
  return { file: to === 'pdf' ? await office(out, 'docx', 'document', 'pdf', dir) : out, ext: to };
}

/** Returns { file, ext } for the finished result. */
export async function convert({ src, from, to, group, dir, progress }) {
  if (group === 'video' || group === 'audio') {
    const out = path.join(dir, `result.${to}`);
    await media(src, from, to, out, dir, progress);
    return { file: out, ext: to };
  }
  if (group === 'image') {
    const out = path.join(dir, `result.${to}`);
    await run(PY, ['-I', path.join(HERE, 'py', 'image.py'), src, out, to], dir).catch(e => { if (e instanceof UserError) throw e; throw new UserError("Couldn't read this image. It may be damaged or too large (50 megapixels max)."); });
    return { file: out, ext: to };
  }
  if (group === 'pdf') return fromPdf(src, to, dir);
  if (group === 'markdown') return markdown(src, to, dir);
  if (group === 'slides' && (to === 'jpg' || to === 'png')) return pdfPages(await office(src, from, 'slides', 'pdf', dir), to, dir);
  return { file: await office(src, from, group, to, dir), ext: to };
}
