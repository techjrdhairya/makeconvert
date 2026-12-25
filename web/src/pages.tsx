import { useEffect, useState } from 'react';
import { ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { api } from './api';
import { useUser } from './auth';
import { Converter } from './Converter';
import { GROUPS, label, POPULAR } from './formats';
import { GoogleButton } from './GoogleButton';
import { clearLocal, Entry, fmtSize, readLocal } from './history';
import { Link } from './router';

const Page = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="max-w-3xl mx-auto px-4 py-8"><h1 className="text-3xl font-extrabold tracking-tight">{title}</h1><div className="mt-5 space-y-4 text-slate-600 dark:text-slate-300">{children}</div></div>);
const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-2 text-lg font-bold text-slate-900 dark:text-white">{children}</h2>;

export function Home({ preset, title }: { preset?: { from: string; to: string }; title?: string }) {
  const user = useUser();
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
      <h1 className="text-center text-3xl sm:text-5xl font-extrabold tracking-tight">{title ? <>Convert <span className="make-gradient-text">{title}</span></> : <>Convert files. <span className="make-gradient-text">Any format you need.</span></>}</h1>
      <p className="text-center mt-3 mb-6 text-slate-500 dark:text-slate-400">Video, audio, images and documents. Free, no sign-up needed.</p>
      <Converter key={`${user?.uid ?? 'guest'}-${preset ? preset.from + preset.to : 'all'}`} preset={preset} />

      <h2 className="mt-10 text-lg font-bold">Popular conversions</h2>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
        {POPULAR.map(([from, to, name]) => <Link key={name} to={`/${from}-to-${to}`} className="make-card px-3 py-3 text-sm font-semibold flex items-center justify-between hover:!border-indigo-400">{name}<ArrowRight className="h-4 w-4 text-indigo-500" /></Link>)}
      </div>
      <div className="mt-10 grid sm:grid-cols-3 gap-3">
        {[[Zap, 'Simple', 'Choose a file, pick a format, download.'], [ShieldCheck, 'Private', 'Files are deleted within 30 minutes. Many image conversions never leave your device.'], [Sparkles, 'Free', 'No watermark. Sign in with Google for bigger files.']].map(([Icon, t, d]: any) => (
          <div key={t} className="make-card p-4"><Icon className="h-5 w-5 text-indigo-600 dark:text-indigo-300" /><h3 className="font-bold mt-2">{t}</h3><p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{d}</p></div>))}
      </div>
    </div>
  );
}

export const Formats = () => (
  <Page title="Supported formats">
    {GROUPS.map(g => <div key={g.id} className="make-card p-4"><h2 className="font-bold text-slate-900 dark:text-white">{g.name}</h2>
      <p className="text-sm mt-2"><b>From:</b> {g.inputs.map(label).join(', ')}</p><p className="text-sm mt-1"><b>To:</b> {g.outputs.map(label).join(', ')}</p></div>)}
    <H>Good to know</H>
    <ul className="list-disc pl-5 space-y-2 text-sm">
      <li>PDF to Word works best with text-based PDFs. Complex layouts may shift. Scanned pages stay as pictures.</li>
      <li>PDF to images gives a ZIP when there is more than one page (100 pages at most).</li>
      <li>GIFs made from video use the first 30 seconds, 480 px wide.</li>
      <li>Large videos take a while. Changing only the container, such as MOV to MP4, is usually much faster.</li>
      <li>Only the first sheet is saved when converting a spreadsheet to CSV.</li>
      <li>Password-protected and DRM-protected files can't be converted. ZIP archives, e-books, fonts and CAD files aren't supported yet.</li>
    </ul>
  </Page>);

export function HistoryPage() {
  const user = useUser();
  const [items, setItems] = useState<Entry[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    let current = true;   // ignore an answer that arrives after the account changed
    setErr(''); setItems([]);
    if (user) api('/api/history').then(d => current && setItems(d.off ? readLocal() : d.items)).catch(e => current && setErr(e.message));
    return () => { current = false; };
  }, [user]);
  async function clear() {
    if (!confirm('Clear your conversion history?')) return;
    try { await api('/api/history', { method: 'DELETE' }); clearLocal(); setItems([]); } catch (e: any) { setErr(e.message); }
  }
  if (!user) return (
    <Page title="History">
      <p>Guests don't have a history. Sign in to keep a list of the files you convert.</p>
      <GoogleButton className="max-w-xs" />
    </Page>);
  return (
    <Page title="History">
      <p className="text-sm">Only file names and formats are kept, never the files.</p>
      {err && <p className="text-sm text-rose-600" role="alert">{err}</p>}
      {items.length === 0 ? <p>Nothing here yet. <Link to="/" className="font-semibold text-indigo-600 dark:text-indigo-300">Convert a file</Link></p> : <>
        <ul className="make-card divide-y divide-slate-100 dark:divide-slate-800">{items.map((e, i) => (
          <li key={i} className="p-3 flex items-center gap-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{e.name}</p><p className="text-xs text-slate-500">{new Date(e.createdAt).toLocaleString()} · {fmtSize(e.size)}</p></div><span className="make-chip">{e.from.toUpperCase()} to {e.to.toUpperCase()}</span></li>))}</ul>
        <button className="make-btn make-btn-secondary" onClick={clear}>Clear history</button></>}
    </Page>);
}

export const About = () => (
  <Page title="About MakeConvert">
    <p>MakeConvert changes files from one format to another. It is part of the Make family of small, fast, friendly tools, with <a className="text-indigo-600 dark:text-indigo-300 font-semibold" href="https://makeqr.web.app">MakeQR</a>, <a className="text-indigo-600 dark:text-indigo-300 font-semibold" href="https://maketransfer.web.app">MakeTransfer</a> and <a className="text-indigo-600 dark:text-indigo-300 font-semibold" href="https://makeai.web.app">MakeAI</a>.</p>
    <p>The first conversion of the day can take about a minute longer while the server wakes up.</p>
  </Page>);

export const Privacy = () => (
  <Page title="Privacy">
    <H>Your files</H><p>JPG, PNG and BMP to JPG, PNG or WebP are usually converted in your browser. Everything else is uploaded to our server, converted, and deleted within 30 minutes. Removing a file from the list deletes it sooner. We don't open, share or train anything on your files.</p>
    <H>Download links</H><p>Each result has a long random link. Anyone who has that link can download the file until it is deleted.</p>
    <H>What we keep</H><p>If you sign in with Google, we keep your conversion history (file name, formats, size, time) until you clear it. No history is kept for guests. Our host keeps basic server logs.</p>
    <H>Your responsibility</H><p>Only convert files you have the right to use.</p>
  </Page>);
