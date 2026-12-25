import { auth } from './firebase';

export interface Entry { name: string; from: string; to: string; size: number; createdAt: number }
// Only signed-in people have a history, kept apart per account. Guests leave none.
const key = () => auth.currentUser ? `makeconvert_history_${auth.currentUser.uid}` : '';
// The first version kept one shared list, which showed earlier files to guests: remove it.
try { localStorage.removeItem('makeconvert_history'); } catch {}
export const readLocal = (): Entry[] => { if (!key()) return []; try { return JSON.parse(localStorage.getItem(key()) || '[]'); } catch { return []; } };
export const addLocal = (e: Entry) => { if (!key()) return; try { localStorage.setItem(key(), JSON.stringify([e, ...readLocal()].slice(0, 30))); } catch {} };
export const clearLocal = () => { if (key()) try { localStorage.removeItem(key()); } catch {} };
export const fmtSize = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;
