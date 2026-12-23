import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useFetch } from '../lib/useFetch';
import type { Story } from '../lib/types';
import { Logo } from '../components/Logo';
import { StoryCard } from '../components/StoryCard';
import { TextField, Checkbox } from '../components/ui/Field';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Feedback';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') ? n : '/shelf');

export default function AuthPage({ mode }: { mode: 'signin' | 'register' }) {
  const { user, refresh } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const nav = useNavigate();
  const story = useFetch<{ stories: Story[] }>('/api/stories?limit=1');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [top, setTop] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={next} replace />;
  const isReg = mode === 'register';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (isReg && form.name.trim().length < 2) errs.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (isReg && form.password.length < 10) errs.password = 'Use at least 10 characters.';
    if (!isReg && !form.password) errs.password = 'Enter your password.';
    if (isReg && !agree) errs.agree = 'Please agree to meet only in public spots.';
    setErrors(errs); setTop('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api(`/api/auth/${isReg ? 'register' : 'login'}`, { method: 'POST', body: isReg ? form : { email: form.email, password: form.password } });
      await refresh();
      nav(next, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.fields); if (!Object.keys(err.fields).length) setTop(err.message); } else setTop('Something went wrong.');
    } finally { setBusy(false); }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="grid min-h-[calc(100dvh-56px)] lg:min-h-[calc(100dvh-72px)] lg:grid-cols-[minmax(0,620px)_1fr]">
      <aside className="hidden flex-col justify-between gap-8 bg-inverse p-14 text-white lg:flex">
        <span className="[&_span]:text-white"><Logo /></span>
        <div className="flex flex-col gap-6">
          <h2 className="t-display-l max-w-[500px]">{isReg ? 'Join the campus that gives things back.' : 'Your items are waiting.'}</h2>
          {story.data?.stories[0] && <div className="max-w-[380px] text-ink"><StoryCard story={story.data.stories[0]} linked={false} /></div>}
        </div>
        <p className="t-body-s text-white/70">Proof of ownership — not public descriptions.</p>
      </aside>
      <div className="flex items-start justify-center px-4 py-10 md:items-center">
        <form onSubmit={submit} noValidate className="flex w-full max-w-[420px] flex-col gap-5" aria-labelledby="auth-title">
          <h1 id="auth-title" className="t-display-l">{isReg ? 'Create your account' : 'Welcome back'}</h1>
          <p className="text-ink-2">{isReg ? 'You need an account to report items, verify ownership and chat — so every handover is traceable.' : 'Sign in to answer questions, chat with finders and confirm handovers.'}</p>
          {top && <Alert type="error" title={top} />}
          {isReg && <TextField label="Full name" icon={<UserIcon className="size-5" />} value={form.name} onChange={set('name')} autoComplete="name" error={errors.name} helper="Only your first name is shown to people you hand items over to." />}
          <TextField label="University email" type="email" icon={<Mail className="size-5" />} value={form.email} onChange={set('email')} autoComplete="email" placeholder="name@cuiatd.edu.pk" error={errors.email} helper={isReg ? 'Only used for notifications — never shown publicly.' : undefined} />
          <TextField label="Password" type={show ? 'text' : 'password'} icon={<Lock className="size-5" />} value={form.password} onChange={set('password')} autoComplete={isReg ? 'new-password' : 'current-password'} error={errors.password} helper={isReg ? 'At least 10 characters.' : undefined}
            trailing={<button type="button" onClick={() => setShow((s) => !s)} className="rounded-md p-1 text-ink-3 hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>} />
          {isReg && <div><Checkbox checked={agree} onChange={setAgree} label="I’ll only meet at public campus spots and won’t ask for personal details beyond the handover." />{errors.agree && <p className="t-body-s text-danger">{errors.agree}</p>}</div>}
          <Button type="submit" full loading={busy}>{isReg ? 'Create account' : 'Sign in'}</Button>
          <p className="flex items-center gap-1.5 t-body-s text-ink-3">{isReg ? 'Already have an account?' : 'New here?'} <Link to={`/${isReg ? 'signin' : 'register'}${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="t-label text-pine hover:underline">{isReg ? 'Sign in' : 'Create an account'}</Link></p>
          <p className="flex gap-2.5 rounded-[12px] bg-pine-tint p-3.5 t-body-s text-pine"><ShieldCheck className="size-[18px] shrink-0" aria-hidden />Passwords are hashed. Campus staff accounts are created by the admin office, not self-registered.</p>
        </form>
      </div>
    </div>
  );
}
