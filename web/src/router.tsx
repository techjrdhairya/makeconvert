import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
window.addEventListener('popstate', () => listeners.forEach(f => f()));
export function go(to: string) {
  if (to !== location.pathname) history.pushState(null, '', to);
  listeners.forEach(f => f()); window.scrollTo(0, 0);
}
export const usePath = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => location.pathname);
export function Link({ to, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return <a href={to} {...rest} onClick={e => { onClick?.(e); if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go(to); }} />;
}
