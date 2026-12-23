import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { BottomNav } from './components/BottomNav';
import { ChatHelper } from './components/ChatHelper';
import { Header } from './components/Header';
import { StateMessage } from './components/StateMessage';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { DesignPage } from './pages/DesignPage';
import { FixPage } from './pages/FixPage';
import { HomePage } from './pages/HomePage';
import { LandingPage } from './pages/LandingPage';
import { PlanDetailPage } from './pages/PlanDetailPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProviderPage } from './pages/ProviderPage';
import { RequestsPage } from './pages/RequestsPage';
import { SearchPage } from './pages/SearchPage';
import { StudioPage } from './pages/StudioPage';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { text } from './text/en';

function getHomePathForRole(role) {
  if (role === 'client') return '/provider';
  if (role === 'admin') return '/admin';
  return '/';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState(null);

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileReloadCount, setProfileReloadCount] = useState(0);

  const [loggingOut, setLoggingOut] = useState(false);

  // Restore saved session and listen for login / logout changes.
  // Keep this callback free of extra Supabase DB queries to avoid auth lock deadlocks.
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return undefined;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!isMounted) return;
      if (error) {
        setSession(null);
      } else {
        setSession(data?.session ?? null);
      }
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession ?? null);
      setAuthReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;

  // Fetch the logged-in user's profile row whenever the user changes or Retry is tapped.
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setProfile(null);
      setProfileError('');
      setProfileLoading(false);
      return undefined;
    }

    let isMounted = true;
    setProfileLoading(true);
    setProfileError('');

    supabase
      .from('profiles')
      .select('id, full_name, phone, role')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error) {
          setProfile(null);
          setProfileError(error.message || text.profile.loadError);
        } else {
          setProfile(data ?? null);
        }
        setProfileLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userId, profileReloadCount]);

  const handleLogout = useCallback(async () => {
    if (!supabase) return;
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setLoggingOut(false);
    }
  }, []);

  const handleRetryProfile = useCallback(() => {
    setProfileReloadCount((count) => count + 1);
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <main className="page-shell">
        <StateMessage kind="error" message={text.common.missingEnv} />
      </main>
    );
  }

  if (!authReady) {
    return (
      <main className="page-shell">
        <StateMessage kind="loading" message={text.common.loading} />
      </main>
    );
  }

  // Logged-out visitor: show public landing with recommended plans, plus login/signup.
  if (!session) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  if (profileLoading) {
    return (
      <>
        <Header onLogout={handleLogout} loggingOut={loggingOut} />
        <main className="page-shell">
          <StateMessage kind="loading" message={text.profile.loading} />
        </main>
      </>
    );
  }

  if (profileError) {
    return (
      <>
        <Header onLogout={handleLogout} loggingOut={loggingOut} />
        <main className="page-shell">
          <StateMessage
            kind="error"
            title={text.profile.loadError}
            message={profileError}
            actionLabel={text.common.retry}
            onAction={handleRetryProfile}
            secondaryLabel={text.common.logout}
            onSecondary={handleLogout}
          />
        </main>
      </>
    );
  }

  if (!profile) {
    return (
      <>
        <Header onLogout={handleLogout} loggingOut={loggingOut} />
        <main className="page-shell">
          <StateMessage
            kind="empty"
            title={text.profile.notFoundTitle}
            message={text.profile.notFoundBody}
            actionLabel={text.common.retry}
            onAction={handleRetryProfile}
            secondaryLabel={text.common.logout}
            onSecondary={handleLogout}
          />
        </main>
      </>
    );
  }

  const knownRole =
    profile.role === 'user' ||
    profile.role === 'client' ||
    profile.role === 'admin';

  if (!knownRole) {
    return (
      <>
        <Header onLogout={handleLogout} loggingOut={loggingOut} />
        <main className="page-shell">
          <StateMessage
            kind="error"
            message={`${text.profile.unknownRole} (${profile.role})`}
            secondaryLabel={text.common.logout}
            onSecondary={handleLogout}
          />
        </main>
      </>
    );
  }

  const homePath = getHomePathForRole(profile.role);

  return (
    <>
      <Header
        role={profile.role}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
      <Routes>
        <Route
          path="/"
          element={
            profile.role === 'user' ? (
              <HomePage />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/design"
          element={
            profile.role === 'user' ? (
              <DesignPage />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/fix"
          element={
            profile.role === 'user' ? (
              <FixPage />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/projects"
          element={
            profile.role === 'user' ? (
              <ProjectsPage profile={profile} />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/studio"
          element={
            profile.role === 'user' ? (
              <StudioPage profile={profile} />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/search"
          element={
            profile.role === 'user' ? (
              <SearchPage userId={profile.id} />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/plans/:planId"
          element={
            profile.role === 'user' ? (
              <PlanDetailPage />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/provider"
          element={
            profile.role === 'client' ? (
              <ProviderPage profile={profile} />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/requests"
          element={
            profile.role === 'user' || profile.role === 'client' ? (
              <RequestsPage profile={profile} />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route
          path="/admin"
          element={
            profile.role === 'admin' ? (
              <AdminPage />
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />
        <Route path="*" element={<Navigate to={homePath} replace />} />
      </Routes>
      {(profile.role === 'user' || profile.role === 'client') && (
        <>
          <BottomNav role={profile.role} />
          <ChatHelper role={profile.role} />
        </>
      )}
    </>
  );
}
