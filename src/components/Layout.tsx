import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, Home, LogOut, Menu, MessageSquare, Plus, Search, Shield, Archive, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Logo, LogoMark } from './Logo';
import { Avatar, TrustBadge } from './ui/Status';
import { ButtonLink } from './ui/Button';
import { DemoBar } from './DemoBar';

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brass px-1 text-[11px] font-bold text-white">{n > 9 ? '9+' : n}<span className="sr-only"> unread</span></span>;
}

function DesktopNav() {
  const { user } = useAuth();
  const link = ({ isActive }: { isActive: boolean }) => `rounded-full px-3.5 py-2 t-label ${isActive ? 'bg-pine-tint text-pine' : 'text-ink-2 hover:bg-subtle'}`;
  return (
    <header className="sticky top-0 z-40 hidden border-b border-line bg-surface/95 backdrop-blur lg:block">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-8 px-12">
        <Link to={user ? '/shelf' : '/'} aria-label="Lost & Found Stories — home"><Logo /></Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          <NavLink to="/shelf" className={link}>Shelf</NavLink>
          <NavLink to="/stories" className={link}>Stories</NavLink>
          {user && <NavLink to="/my-items" className={link}>My items</NavLink>}
          {user && <NavLink to="/chats" className={link}>Chats</NavLink>}
          {user?.role === 'staff' && <NavLink to="/staff" className={link}>Staff desk</NavLink>}
        </nav>
        <div className="flex-1" />
        {user ? (
          <>
            <Link to="/notifications" className="relative flex size-11 items-center justify-center rounded-full border border-line text-ink-2 hover:bg-subtle" aria-label={`Notifications${user.unreadNotifications ? `, ${user.unreadNotifications} unread` : ''}`}>
              <Bell className="size-5" aria-hidden /><Badge n={user.unreadNotifications} />
            </Link>
            <ButtonLink to="/report" icon={<Plus className="size-5" aria-hidden />}>Report found item</ButtonLink>
            <Link to="/me" aria-label="Your profile" className="rounded-full"><Avatar name={user.name} /></Link>
          </>
        ) : (
          <>
            <ButtonLink to="/signin" variant="ghost">Sign in</ButtonLink>
            <ButtonLink to="/register">Create account</ButtonLink>
          </>
        )}
      </div>
    </header>
  );
}

function MobileTop({ onMenu }: { onMenu: () => void }) {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-surface/95 px-2 backdrop-blur lg:hidden">
      <button type="button" onClick={onMenu} className="flex size-11 items-center justify-center rounded-full hover:bg-subtle" aria-label="Open menu"><Menu className="size-6" aria-hidden /></button>
      <Link to={user ? '/shelf' : '/'} className="flex items-center gap-2" aria-label="Lost & Found Stories — home"><LogoMark size={32} /><span className="t-title">Lost &amp; Found</span></Link>
      <div className="flex-1" />
      {user ? (
        <Link to="/notifications" className="relative flex size-11 items-center justify-center rounded-full hover:bg-subtle" aria-label={`Notifications${user.unreadNotifications ? `, ${user.unreadNotifications} unread` : ''}`}>
          <Bell className="size-[22px] text-ink-2" aria-hidden /><Badge n={user.unreadNotifications} />
        </Link>
      ) : <Link to="/signin" className="rounded-full px-4 py-2.5 t-label text-pine hover:bg-pine-tint">Sign in</Link>}
    </header>
  );
}

function BottomNav() {
  const tabs = [
    { to: '/shelf', label: 'Shelf', Icon: Home },
    { to: '/search', label: 'Search', Icon: Search },
    { to: '/report', label: 'Report', Icon: Plus, fab: true },
    { to: '/stories', label: 'Stories', Icon: BookOpen },
    { to: '/me', label: 'Me', Icon: UserIcon },
  ];
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[max(env(safe-area-inset-bottom),8px)] pt-2 lg:hidden">
      <ul className="mx-auto flex max-w-[640px]">
        {tabs.map(({ to, label, Icon, fab }) => (
          <li key={to} className="flex-1">
            <NavLink to={to} className="flex flex-col items-center gap-1 py-0.5">
              {({ isActive }) => (<>
                {fab ? <span className="flex h-9 w-12 items-center justify-center rounded-full bg-pine text-white"><Icon className="size-[22px]" aria-hidden /></span>
                  : <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive ? 'bg-pine-soft text-pine' : 'text-ink-3'}`}><Icon className="size-[22px]" aria-hidden /></span>}
                <span className={`t-label-s ${isActive ? 'text-pine' : 'text-ink-3'}`}>{label}</span>
              </>)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>('a,button')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  const items = [
    { to: '/shelf', label: 'Shelf', Icon: Home }, { to: '/search', label: 'Search', Icon: Search }, { to: '/report', label: 'Report found item', Icon: Plus },
    ...(user ? [{ to: '/chats', label: 'Private chats', Icon: MessageSquare }, { to: '/my-items', label: 'My items', Icon: Archive }] : []),
    { to: '/stories', label: 'Stories', Icon: BookOpen },
    ...(user ? [{ to: '/notifications', label: 'Notifications', Icon: Bell, badge: user.unreadNotifications }] : []),
    ...(user?.role === 'staff' ? [{ to: '/staff', label: 'Staff desk', Icon: Shield }] : []),
  ];
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-inverse/50" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[310px] max-w-[85vw] flex-col gap-1.5 bg-surface px-4 pb-6 pt-4 shadow-lg">
        <div className="mb-2 flex items-center justify-between">
          {user ? <Link to="/me" onClick={onClose} className="flex items-center gap-3 rounded-[12px] p-1"><Avatar name={user.name} /><span className="flex flex-col gap-1"><span className="t-title">{user.name}</span><TrustBadge level={user.level} points={user.points} /></span></Link> : <Logo />}
          <button type="button" onClick={onClose} className="flex size-11 items-center justify-center rounded-full hover:bg-subtle" aria-label="Close menu"><X className="size-5" /></button>
        </div>
        <nav aria-label="Menu" className="flex flex-col gap-1">
          {items.map(({ to, label, Icon, ...r }) => (
            <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => `flex h-12 items-center gap-3 rounded-[12px] px-3 ${isActive ? 'bg-pine-tint text-pine t-label' : 'text-ink hover:bg-subtle'}`}>
              <Icon className="size-5" aria-hidden /><span className="flex-1">{label}</span>
              {'badge' in r && r.badge ? <span className="rounded-full bg-brass px-2 py-0.5 t-label-s text-white">{r.badge}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="flex-1" />
        {user ? (
          <button type="button" onClick={async () => { onClose(); nav('/welcome'); await logout(); }} className="flex h-12 items-center gap-3 rounded-[12px] px-3 text-ink hover:bg-subtle"><LogOut className="size-5" aria-hidden />Sign out</button>
        ) : (
          <div className="flex flex-col gap-2"><ButtonLink to="/register" onClick={onClose} full>Create account</ButtonLink><ButtonLink to="/signin" onClick={onClose} variant="secondary" full>Sign in</ButtonLink></div>
        )}
      </div>
    </div>
  );
}

export function Layout() {
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const noBottom = /^\/(items\/|chats\/|report|signin|register)/.test(loc.pathname);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-[12px] focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lg">Skip to content</a>
      <DemoBar />
      <DesktopNav />
      <MobileTop onMenu={() => setMenu(true)} />
      <Drawer open={menu} onClose={() => setMenu(false)} />
      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${noBottom ? '' : 'pb-24 lg:pb-0'}`}><Outlet /></main>
      {!noBottom && <BottomNav />}
    </div>
  );
}
