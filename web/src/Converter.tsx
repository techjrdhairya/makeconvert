import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Check, Download, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo, Loader2, Presentation, RotateCcw, Upload, X } from 'lucide-react';
import { api, API, upload } from './api';
import { useUser } from './auth';
import { ACCEPT, extOf, groupOf, label, outputsFor } from './formats';
import { addLocal, fmtSize } from './history';
import { canConvertHere, convertHere } from './local';

type Status = 'ready' | 'uploading' | 'queued' | 'converting' | 'done' | 'error';
interface Item { key: number; file: File; from: string; to: string; status: Status; progress: number; error?: string; ahead?: number; url?: string; outName?: string; outSize?: number; jobId?: string; here?: boolean }

const ICONS: Record<string, typeof FileText> = { video: FileVideo, audio: FileAudio, image: FileImage, sheet: FileSpreadsheet, slides: Presentation };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
let nextKey = 1;

export function Converter({ preset }: { preset?: { from: string; to: string } }) {
  const user = useUser();
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  const [note, setNote] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const aborts = useRef(new Map<number, AbortController>());
  const removed = useRef(new Set<number>());
  const maxMB = user ? 150 : 50;

  const patch = (key: number, p: Partial<Item>) => setItems(l => l.map(i => i.key === key ? { ...i, ...p } : i));
  useEffect(() => () => { aborts.current.forEach(a => a.abort()); }, []);

  function add(files: FileList | null) {
    if (!files) return;
    const bad: string[] = [];
    const fresh: Item[] = [];
    for (const file of Array.from(files)) {
      const from = extOf(file.name), options = outputsFor(from);
      if (!options.length) { bad.push(file.name); continue; }
      fresh.push({ key: nextKey++, file, from, to: preset && options.includes(preset.to) ? preset.to : options[0], status: 'ready', progress: 0 });
    }
    setNote(bad.length ? `Can't convert: ${bad.join(', ')}. See the Formats page for supported types.` : '');
    // Guests start clean: adding new files clears the ones already finished
    if (!user && fresh.length) items.filter(i => i.status === 'done' || i.status === 'error').forEach(remove);
    setItems(l => [...l, ...fresh].slice(0, 10));
  }

  function finish(item: Item, p: Partial<Item> & { outName: string; outSize: number }) {
    patch(item.key, { ...p, status: 'done', progress: 100 });
    addLocal({ name: p.outName, from: item.from, to: item.to, size: p.outSize, createdAt: Date.now() });
  }

  async function run(item: Item) {
    if (removed.current.has(item.key)) return;
    const ctrl = new AbortController();
    aborts.current.set(item.key, ctrl);
    patch(item.key, { status: 'uploading', progress: 0, error: undefined, here: false });
    try {
      if (canConvertHere(item.from, item.to)) {
        try {
          patch(item.key, { status: 'converting', here: true });
          const blob = await convertHere(item.file, item.to);
          if (ctrl.signal.aborted) return;
          return finish(item, { url: URL.createObjectURL(blob), outName: item.file.name.replace(/\.[^.]+$/, '') + '.' + item.to, outSize: blob.size });
        } catch { patch(item.key, { status: 'uploading', here: false }); }
      }
      if (item.file.size > maxMB * 1048576) throw new Error(`Files can be up to ${maxMB} MB.${user ? '' : ' Sign in for 150 MB.'}`);
      const id = await upload(item.file, item.to, progress => patch(item.key, { progress }), ctrl.signal);
      patch(item.key, { jobId: id, status: 'queued', progress: 0 });
      let misses = 0;
      while (!ctrl.signal.aborted) {
        await sleep(1200);
        let j: any;
        try { j = await api(`/api/jobs/${id}`); misses = 0; }
        catch (e) { if (++misses > 8) throw e; continue; }
        if (j.status === 'error') throw new Error(j.error);
        if (j.status === 'done') return finish(item, { url: `${API}/api/jobs/${id}/file`, outName: j.name, outSize: j.size });
        patch(item.key, { status: j.status, progress: j.progress, ahead: j.ahead });
      }
    } catch (e: any) {
      if (!ctrl.signal.aborted) patch(item.key, { status: 'error', error: e.message });
    }
  }

  function remove(item: Item) {
    removed.current.add(item.key);
    aborts.current.get(item.key)?.abort();
    if (item.jobId) api(`/api/jobs/${item.jobId}`, { method: 'DELETE' }).catch(() => {});
    if (item.url?.startsWith('blob:')) URL.revokeObjectURL(item.url);
    setItems(l => l.filter(i => i.key !== item.key));
  }

  // One after another, so the small server isn't flooded
  async function convertAll() {
    const todo = items.filter(i => i.status === 'ready');
    todo.forEach(i => patch(i.key, { status: 'queued' }));
    for (const i of todo) await run(i);
  }
  const ready = items.filter(i => i.status === 'ready').length;

  return (
    <div>
      <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        className={`make-card make-gradient-soft !border-2 !border-dashed text-center px-4 py-8 sm:py-12 transition-colors ${drag ? '!border-indigo-500' : ''}`}>
        <input ref={input} type="file" multiple className="sr-only" accept={ACCEPT} onChange={e => { add(e.target.files); e.target.value = ''; }} />
        <button type="button" className="make-btn make-btn-gradient !h-12 !px-6 !text-base" onClick={() => input.current?.click()}><Upload className="h-5 w-5" />Choose files</button>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{preset ? `Add your ${label(preset.from)} file, or drop it here` : 'or drop them here'} · up to {maxMB} MB each</p>
      </div>
      {note && <p className="mt-3 text-sm text-rose-600 dark:text-rose-400" role="alert">{note}</p>}

      {items.length > 0 && (
        <ul className="mt-4 space-y-3" aria-live="polite">
          {items.map(i => {
            const Icon = ICONS[groupOf(i.from)!.id] ?? FileText;
            const active = ['uploading', 'queued', 'converting'].includes(i.status);
            return (
              <li key={i.key} className="make-card p-3 sm:p-4">
                <div className="flex items-center gap-3">
                  <Icon className="h-6 w-6 shrink-0 text-indigo-600 dark:text-indigo-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-sm">{i.status === 'done' ? i.outName : i.file.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{fmtSize(i.status === 'done' ? i.outSize! : i.file.size)}{i.here && i.status === 'done' ? ' · converted on your device' : ''}</p>
                  </div>
                  <button type="button" aria-label="Remove" className="make-btn make-btn-ghost !h-9 !w-9 !p-0" onClick={() => remove(i)}><X className="h-4 w-4" /></button>
                </div>

                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  {(i.status === 'ready' || i.status === 'error') && <>
                    <span className="make-chip">{label(i.from)}</span><ArrowRight className="h-4 w-4 text-slate-400" />
                    <select aria-label={`Convert ${i.file.name} to`} className="make-input !w-auto !pr-2 font-semibold" value={i.to} onChange={e => patch(i.key, { to: e.target.value, status: 'ready', error: undefined, jobId: undefined })}>
                      {outputsFor(i.from).map(o => <option key={o} value={o}>{label(o)}</option>)}
                    </select>
                    <button type="button" className="make-btn make-btn-primary ml-auto" onClick={() => run(i)}>{i.status === 'error' ? <><RotateCcw className="h-4 w-4" />Try again</> : 'Convert'}</button>
                  </>}
                  {active && <p className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300"><Loader2 className="h-4 w-4 animate-spin" />
                    {i.status === 'uploading' ? (i.progress >= 100 ? 'Starting…' : `Uploading ${i.progress}%`) : i.status === 'queued' ? (i.ahead ? `Waiting, ${i.ahead} ahead of you` : 'Waiting…') : `Converting to ${label(i.to)}${i.progress ? ` ${i.progress}%` : '…'}`}</p>}
                  {i.status === 'done' && <>
                    <span className="make-chip !bg-emerald-50 !text-emerald-700 dark:!bg-emerald-500/15 dark:!text-emerald-300"><Check className="h-3.5 w-3.5" />Ready</span>
                    <a className="make-btn make-btn-primary ml-auto" href={i.url} download={i.outName}><Download className="h-4 w-4" />Download</a>
                  </>}
                </div>
                {active && i.progress > 0 && <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className="h-full make-gradient transition-all" style={{ width: `${i.progress}%` }} /></div>}
                {i.status === 'error' && <p className="mt-2 flex gap-2 text-sm text-rose-600 dark:text-rose-400" role="alert"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />{i.error}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {ready > 1 && <button type="button" className="make-btn make-btn-primary w-full mt-3" onClick={convertAll}>Convert all {ready} files</button>}
      {items.some(i => i.status === 'done' && !i.here) && <p className="mt-3 text-xs text-center text-slate-500">Download within 30 minutes. After that the file is deleted from the server.</p>}
    </div>
  );
}
