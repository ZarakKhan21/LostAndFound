import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlaskConical, RotateCcw, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { resetDemo } from '../mock/server';
import { DEMO_PASSWORD, STAFF_PASSWORD } from '../mock/db';

const ACCOUNTS = [
  ['zarak@cuiatd.edu.pk', 'Zarak — owner'], ['hamza@cuiatd.edu.pk', 'Hamza — finder'], ['areeba@cuiatd.edu.pk', 'Areeba — student'],
  ['ayesha@cuiatd.edu.pk', 'Ayesha — new user'], ['staff@cuiatd.edu.pk', 'Saleem — staff'],
] as const;

/** Frontend-only build: lets evaluators switch personas and reset the in-browser data. */
export function DemoBar() {
  const { user, refresh, logout } = useAuth();
  const nav = useNavigate();
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem('lfs.demoBar') === 'hidden'; } catch { return false; } });
  if (hidden) return null;
  const switchTo = async (email: string) => {
    if (!email) { nav('/welcome'); await logout(); return; }
    await api('/api/auth/login', { method: 'POST', body: { email, password: email.startsWith('staff') ? STAFF_PASSWORD : DEMO_PASSWORD } });
    await refresh(); nav(email.startsWith('staff') ? '/staff' : '/shelf');
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-inverse px-4 py-2 text-white lg:px-12">
      <span className="flex items-center gap-1.5 t-label-s"><FlaskConical className="size-4 text-brass" aria-hidden />Frontend demo · data lives in this browser</span>
      <span className="flex-1" />
      <label className="flex items-center gap-2 t-label-s">View as
        <select value={user?.email ?? ''} onChange={(e) => void switchTo(e.target.value)} className="h-8 rounded-[8px] bg-pine-hover px-2 t-label-s text-white">
          <option value="">Signed out</option>
          {ACCOUNTS.map(([e, l]) => <option key={e} value={e}>{l}</option>)}
          {user && !ACCOUNTS.some(([e]) => e === user.email) && <option value={user.email}>{user.firstName} (you)</option>}
        </select>
      </label>
      <button type="button" onClick={() => { resetDemo(); window.location.assign('/'); }} className="flex h-8 items-center gap-1.5 rounded-[8px] px-2 t-label-s hover:bg-pine-hover"><RotateCcw className="size-4" aria-hidden />Reset demo data</button>
      <button type="button" onClick={() => { setHidden(true); try { sessionStorage.setItem('lfs.demoBar', 'hidden'); } catch { /* ignore */ } }} className="flex size-8 items-center justify-center rounded-[8px] hover:bg-pine-hover" aria-label="Hide demo bar"><X className="size-4" /></button>
    </div>
  );
}
