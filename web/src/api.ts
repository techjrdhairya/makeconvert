import { auth } from './firebase';

export const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const headers = async (): Promise<Record<string, string>> => auth.currentUser ? { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` } : {};

/** The free server sleeps when idle; this wakes it as soon as the page opens. */
export const wake = () => { fetch(`${API}/api/health`).catch(() => {}); };

export async function api<T = any>(url: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(API + url, { ...init, headers: await headers() });
  if (r.status === 204) return undefined as T;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'The server is not ready. Try again in a minute.');
  return data;
}

/** XHR, because fetch can't report upload progress. */
export async function upload(file: File, to: string, onProgress: (p: number) => void, signal: AbortSignal): Promise<string> {
  const h = await headers();
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${API}/api/jobs?name=${encodeURIComponent(file.name)}&to=${to}`);
    Object.entries({ ...h, 'Content-Type': 'application/octet-stream' }).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = e => e.lengthComputable && onProgress(Math.round(e.loaded / e.total * 100));
    x.onload = () => {
      let d: any = {}; try { d = JSON.parse(x.responseText); } catch {}
      x.status === 201 ? resolve(d.id) : reject(new Error(d.error || 'The server is waking up. Try again in a minute.'));
    };
    x.onerror = () => reject(new Error("Couldn't reach the server. It may be waking up; try again in a minute."));
    x.onabort = () => reject(new Error('Cancelled'));
    signal.addEventListener('abort', () => x.abort());
    if (signal.aborted) return reject(new Error('Cancelled'));
    x.send(file);
  });
}
