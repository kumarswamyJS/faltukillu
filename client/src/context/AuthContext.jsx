import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { apiFetch } from '../lib/api';

const AuthContext = createContext(null);

const OFFICIAL_TOKEN_KEY = 'davangere_official_token';
const OFFICIAL_USER_KEY = 'davangere_official_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      // 1. Check Official JWT first
      const storedOfficialToken = localStorage.getItem(OFFICIAL_TOKEN_KEY);
      const storedOfficialUser = localStorage.getItem(OFFICIAL_USER_KEY);
      if (storedOfficialToken && storedOfficialUser) {
        try {
          const parsed = JSON.parse(storedOfficialUser);
          if (mounted) {
            setUser(parsed);
            setToken(storedOfficialToken);
            setLoading(false);
          }
          return;
        } catch {
          localStorage.removeItem(OFFICIAL_TOKEN_KEY);
          localStorage.removeItem(OFFICIAL_USER_KEY);
        }
      }

      // 2. Check Citizen Supabase Session
      const { data } = await supabase.auth.getSession();
      const session = data?.session;
      if (session?.user && mounted) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email,
          avatarUrl: session.user.user_metadata?.avatar_url || '',
          role: 'citizen',
        });
        setToken(session.access_token);
      }
      if (mounted) setLoading(false);
    }

    initAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (localStorage.getItem(OFFICIAL_TOKEN_KEY)) return;
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email,
          avatarUrl: session.user.user_metadata?.avatar_url || '',
          role: 'citizen',
        });
        setToken(session.access_token);
      } else {
        setUser(null);
        setToken(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
  }

  async function signInOfficial(officialId, password) {
    const data = await apiFetch('/api/auth/official-login', {
      method: 'POST',
      body: { officialId, password },
    });
    localStorage.setItem(OFFICIAL_TOKEN_KEY, data.token);
    localStorage.setItem(OFFICIAL_USER_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function logout() {
    localStorage.removeItem(OFFICIAL_TOKEN_KEY);
    localStorage.removeItem(OFFICIAL_USER_KEY);
    await supabase.auth.signOut().catch(() => {});
    setUser(null);
    setToken(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signInWithGoogle,
        signInOfficial,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
