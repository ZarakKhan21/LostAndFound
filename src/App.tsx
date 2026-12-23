import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAuth } from './lib/auth';
import { Spinner } from './components/ui/Feedback';
import { Landing } from './pages/Landing';
import { Home } from './pages/Home';

const Search = lazy(() => import('./pages/Search'));
const ItemDetail = lazy(() => import('./pages/ItemDetail'));
const AuthPage = lazy(() => import('./pages/Auth'));
const Report = lazy(() => import('./pages/Report'));
const ReportSuccess = lazy(() => import('./pages/ReportSuccess'));
const Chats = lazy(() => import('./pages/Chats'));
const Stories = lazy(() => import('./pages/Stories'));
const StoryDetail = lazy(() => import('./pages/StoryDetail'));
const Returned = lazy(() => import('./pages/Returned'));
const Profile = lazy(() => import('./pages/Profile'));
const MyItems = lazy(() => import('./pages/MyItems'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Staff = lazy(() => import('./pages/Staff'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Loading() { return <div className="container-page py-16"><Spinner /></div>; }

function RequireAuth({ children, staff }: { children: ReactNode; staff?: boolean }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (staff && user.role !== 'staff') return <Navigate to="/shelf" replace />;
  return <>{children}</>;
}

function RootRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return user ? <Navigate to="/shelf" replace /> : <Landing />;
}

export function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<RootRoute />} />
          <Route path="welcome" element={<Landing />} />
          <Route path="shelf" element={<Home />} />
          <Route path="search" element={<Search />} />
          <Route path="items/:id" element={<ItemDetail />} />
          <Route path="signin" element={<AuthPage mode="signin" />} />
          <Route path="register" element={<AuthPage mode="register" />} />
          <Route path="report" element={<RequireAuth><Report /></RequireAuth>} />
          <Route path="report/done/:id" element={<RequireAuth><ReportSuccess /></RequireAuth>} />
          <Route path="chats" element={<RequireAuth><Chats /></RequireAuth>} />
          <Route path="chats/:id" element={<RequireAuth><Chats /></RequireAuth>} />
          <Route path="stories" element={<Stories />} />
          <Route path="stories/:id" element={<StoryDetail />} />
          <Route path="returned/:storyId" element={<RequireAuth><Returned /></RequireAuth>} />
          <Route path="me" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="my-items" element={<RequireAuth><MyItems /></RequireAuth>} />
          <Route path="notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="staff" element={<RequireAuth staff><Staff /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
