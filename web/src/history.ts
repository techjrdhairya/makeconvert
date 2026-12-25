export interface Entry { name: string; from: string; to: string; size: number; createdAt: number }
const KEY = 'makeconvert_history';
export const readLocal = (): Entry[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const addLocal = (e: Entry) => { try { localStorage.setItem(KEY, JSON.stringify([e, ...readLocal()].slice(0, 30))); } catch {} };
export const clearLocal = () => { try { localStorage.removeItem(KEY); } catch {} };
export const fmtSize = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;
