import { initializeApp } from 'firebase/app';
import { getAuth, getRedirectResult, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import cfg from './firebase-config.json';

export const auth = getAuth(initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, appId: cfg.appId }));
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

/** Popup first; if the browser blocks popups (common on phones), use a full-page redirect. */
export async function signInGoogle() {
  try { await signInWithPopup(auth, provider); }
  catch (e: any) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(e.code)) { await signInWithRedirect(auth, provider); return; }
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    throw e;
  }
}
getRedirectResult(auth).catch(() => null);
export const signOutUser = () => signOut(auth);
export const authErrorText = (e: any) =>
  e?.code === 'auth/unauthorized-domain' ? 'This website is not allowed yet. In Firebase open Authentication > Settings > Authorized domains and add ' + location.hostname + '.'
  : e?.code === 'auth/operation-not-allowed' ? 'Google sign-in is switched off. In Firebase open Authentication > Sign-in method and enable Google.'
  : e?.message || 'Sign-in failed. Try again.';
