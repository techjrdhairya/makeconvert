import { useEffect, useRef, useState } from 'react';
import { History, LogOut } from 'lucide-react';
import { useAuth } from './auth';
import { Link } from './router';

/** Avatar button, account menu and the "Sign out?" dialog. */
export function AccountMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!user) return null;
  const name = user.displayName || user.email || 'Account';
  const avatar = (size: string) => (
    <span className={`${size} shrink-0 rounded-full overflow-hidden make-gradient text-white font-bold grid place-items-center`}>
      {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : name[0].toUpperCase()}
    </span>);

  async function confirmSignOut() {
    setBusy(true); setError('');
    try { await signOut(); } catch { setError("Couldn't sign out. Try again."); setBusy(false); }
  }

  return (
    <div className="relative" ref={box}>
      <button type="button" aria-label="Account" aria-expanded={open} className="flex rounded-full" onClick={() => setOpen(o => !o)}>{avatar('h-9 w-9 text-sm')}</button>
      {open && (
        <div className="make-card absolute right-0 top-12 w-64 p-2 !shadow-lg">
          <div className="flex items-center gap-3 p-2">{avatar('h-10 w-10')}
            <div className="min-w-0"><p className="truncate text-sm font-bold">{name}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div></div>
          <hr className="my-1 border-slate-200 dark:border-slate-800" />
          <Link to="/history" onClick={() => setOpen(false)} className="make-btn make-btn-ghost w-full !justify-start"><History className="h-4 w-4" />History</Link>
          <button type="button" className="make-btn w-full !justify-start text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10" onClick={() => { setOpen(false); setError(''); dialog.current?.showModal(); }}><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      )}
      <dialog ref={dialog} aria-labelledby="signout-title" className="make-card m-auto w-[calc(100%-2rem)] max-w-sm p-6 text-center text-slate-900 dark:text-slate-100 backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"><LogOut className="h-6 w-6" /></span>
        <h2 id="signout-title" className="mt-4 text-lg font-extrabold tracking-tight">Sign out?</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 break-words">You're signed in as {user.email}. Files in your list will be cleared.</p>
        {error && <p className="mt-2 text-sm text-rose-600" role="alert">{error}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className="make-btn make-btn-secondary" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" disabled={busy} className="make-btn bg-rose-600 text-white hover:bg-rose-700" onClick={confirmSignOut}>{busy ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </dialog>
    </div>
  );
}
