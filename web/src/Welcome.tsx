import { History, ShieldCheck, Upload, UserRound } from 'lucide-react';
import { useAuth } from './auth';
import { GoogleButton } from './GoogleButton';
import { Logo } from './logo';
import { Link } from './router';
import { ThemeToggle } from './theme';

/** First screen: sign in, or carry on as a guest. */
export function Welcome() {
  const { continueAsGuest } = useAuth();
  return (
    <div className="min-h-screen make-gradient-soft flex flex-col">
      <div className="flex justify-end p-4"><ThemeToggle /></div>
      <main className="flex-1 flex items-center justify-center px-4 pb-10">
        <div className="make-card w-full max-w-sm p-6 sm:p-8 text-center">
          <div className="flex justify-center"><Logo className="h-12 w-12" /></div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight">Convert files. <span className="make-gradient-text">Any format you need.</span></h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Sign in, or try it first as a guest.</p>
          <GoogleButton className="mt-6" />
          <div className="my-4 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />or<span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" /></div>
          <button type="button" className="make-btn make-btn-secondary w-full !h-11" onClick={continueAsGuest}><UserRound className="h-5 w-5" />Continue as guest</button>
          <ul className="mt-6 space-y-2 text-left text-sm text-slate-600 dark:text-slate-300">
            {[[Upload, 'Signed in: files up to 150 MB (guests 50 MB)'], [History, 'Signed in: your history is saved to your account'], [ShieldCheck, 'Converted files are deleted within 30 minutes']].map(([Icon, text]: any) => (
              <li key={text} className="flex gap-2"><Icon className="h-4 w-4 mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" />{text}</li>))}
          </ul>
          <p className="mt-5 text-xs text-slate-500"><Link to="/privacy" className="underline">Privacy</Link></p>
        </div>
      </main>
    </div>
  );
}
