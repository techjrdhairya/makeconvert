import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signOutUser } from './firebase';

const GUEST = 'makeconvert_guest';
const readGuest = () => { try { return localStorage.getItem(GUEST) === '1'; } catch { return false; } };
const saveGuest = (on: boolean) => { try { on ? localStorage.setItem(GUEST, '1') : localStorage.removeItem(GUEST); } catch {} };

interface AuthState { user: User | null; ready: boolean; guest: boolean; continueAsGuest: () => void; signOut: () => Promise<void> }
const Ctx = createContext<AuthState>(null!);
export const useAuth = () => useContext(Ctx);
export const useUser = () => useContext(Ctx).user;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [guest, setGuest] = useState(readGuest);
  useEffect(() => onAuthStateChanged(auth, u => {
    setUser(u); setReady(true);
    if (u) { saveGuest(false); setGuest(false); }
  }), []);
  const continueAsGuest = () => { saveGuest(true); setGuest(true); };
  // Signing out goes back to the start page
  const signOut = async () => { await signOutUser(); saveGuest(false); setGuest(false); };
  return <Ctx.Provider value={{ user, ready, guest, continueAsGuest, signOut }}>{children}</Ctx.Provider>;
}
