import { useEffect } from 'react';
import { History, Home as HomeIcon, Info, LayoutGrid } from 'lucide-react';
import { wake } from './api';
import { useUser } from './auth';
import { ErrorBoundary } from './ErrorBoundary';
import { authErrorText, signInGoogle, signOutUser } from './firebase';
import { label, outputsFor, POPULAR } from './formats';
import { MakeLogo } from './MakeLogo';
import { About, Formats, HistoryPage, Home, Privacy } from './pages';
import { Link, usePath } from './router';
import { ThemeToggle } from './theme';

const Glyph = () => (
  <g stroke="#fff" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d="M128 232v-6c0-40 32-72 72-72h176M326 104l50 50-50 50" />
    <path d="M384 280v6c0 40-32 72-72 72H136M186 308l-50 50 50 50" />
  </g>);
const Logo = () => <MakeLogo product="Convert" glyph={<Glyph />} showText className="h-8 w-8" />;
const NAV = [['/', 'Convert', HomeIcon], ['/formats', 'Formats', LayoutGrid], ['/history', 'History', History], ['/about', 'About', Info]] as const;

function Header({ path }: { path: string }) {
  const user = useUser();
  return (
    <header className="sticky top-0 z-40 bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-5xl mx-auto px-4 h-14 sm:h-16 flex items-center gap-2 sm:gap-3">
        <Link to="/" className="shrink-0"><Logo /></Link>
        <nav className="flex-1 hidden md:flex gap-1 ml-4">{NAV.map(([to, l]) => <Link key={to} to={to} className={`make-btn make-btn-ghost ${path === to ? '!bg-indigo-50 !text-indigo-700 dark:!bg-indigo-500/15 dark:!text-indigo-300' : ''}`}>{l}</Link>)}</nav>
        <div className="flex-1 md:hidden" />
        <ThemeToggle />
        {user
          ? <button type="button" title={`Sign out (${user.email})`} aria-label="Sign out" className="h-8 w-8 shrink-0 rounded-full overflow-hidden make-gradient text-white text-sm font-bold" onClick={() => confirm('Sign out?') && signOutUser()}>{user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : (user.displayName || user.email || '?')[0].toUpperCase()}</button>
          : <button type="button" className="make-btn make-btn-primary" onClick={() => signInGoogle().catch(e => alert(authErrorText(e)))}>Sign in</button>}
      </div>
    </header>
  );
}

function Footer() {
  const a = 'hover:text-indigo-600';
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 mt-auto pb-16 md:pb-0">
      <div className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm text-slate-500">
        <div className="col-span-2 sm:col-span-1"><Logo /><p className="mt-3">Change any file into the format you need.</p></div>
        <div><h4 className="font-bold text-slate-900 dark:text-white">Product</h4><ul className="mt-3 space-y-2"><li><Link to="/formats" className={a}>Formats</Link></li><li><Link to="/history" className={a}>History</Link></li><li><Link to="/about" className={a}>About</Link></li><li><Link to="/privacy" className={a}>Privacy</Link></li></ul></div>
        <div><h4 className="font-bold text-slate-900 dark:text-white">Make family</h4><ul className="mt-3 space-y-2">{[['makeqr', 'MakeQR'], ['maketransfer', 'MakeTransfer'], ['makeai', 'MakeAI']].map(([s, n]) => <li key={s}><a href={`https://${s}.web.app`} className={a}>{n}</a></li>)}</ul></div>
      </div>
      <p className="text-center text-xs text-slate-500 pb-6">© {new Date().getFullYear()} Make · Part of the Make family</p>
    </footer>
  );
}

export default function App() {
  const path = usePath().replace(/(.)\/+$/, '$1');
  useEffect(wake, []);
  const m = /^\/([a-z0-9]+)-to-([a-z0-9]+)$/.exec(path);
  const preset = m && outputsFor(m[1]).includes(m[2]) ? { from: m[1], to: m[2] } : undefined;
  const title = preset ? POPULAR.find(p => p[0] === preset.from && p[1] === preset.to)?.[2] ?? `${label(preset.from)} to ${label(preset.to)}` : undefined;
  useEffect(() => { document.title = title ? `${title} · MakeConvert` : 'MakeConvert'; }, [title]);
  const page = path === '/formats' ? <Formats /> : path === '/history' ? <HistoryPage /> : path === '/about' ? <About /> : path === '/privacy' ? <Privacy /> : <Home preset={preset} title={title} />;
  return (
    <div className="min-h-screen flex flex-col">
      <Header path={path} />
      <main className="flex-1 pb-16 md:pb-0"><ErrorBoundary key={path}>{page}</ErrorBoundary></main>
      <Footer />
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-4" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {NAV.map(([to, l, Icon]) => <Link key={to} to={to} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${path === to ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-500'}`}><Icon className="h-5 w-5" />{l}</Link>)}
      </nav>
    </div>
  );
}
