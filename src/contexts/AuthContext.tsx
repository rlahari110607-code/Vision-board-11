import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { ensureUserProfile, reconcileDueReminders, updateUserProfile } from '../lib/db';
import { auth } from '../lib/firebase';
import type { LanguageCode, ThemeMode, UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  needsVerification: boolean;
  signInWithGoogle: () => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  savePreferences: (patch: {
    fullName?: string;
    preferredLanguage?: LanguageCode;
    theme?: ThemeMode;
    browserPushEnabled?: boolean;
    emailRemindersEnabled?: boolean;
    dailyCheckInEnabled?: boolean;
    deadlineAlertsEnabled?: boolean;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const { language, setLanguage, theme, setTheme } = useI18n();

  const loadOrCreateProfile = useCallback(
    async (firebaseUser: User) => {
      if (!firebaseUser.emailVerified) {
        setProfile({
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName || 'Dreamer',
          email: firebaseUser.email || '',
          preferredLanguage: language,
          theme,
        });
        return;
      }
      try {
        const prof = await ensureUserProfile({
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Dreamer',
          email: firebaseUser.email || '',
          avatarUrl: firebaseUser.photoURL || undefined,
          preferredLanguage: language,
          theme,
        });
        setProfile(prof);
        if (prof.preferredLanguage) setLanguage(prof.preferredLanguage);
        if (prof.theme) setTheme(prof.theme);
        void reconcileDueReminders(firebaseUser.uid, prof.browserPushEnabled !== false);
      } catch (err) {
        console.warn('Profile sync warning:', err);
      }
    },
    [language, setLanguage, setTheme, theme],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await loadOrCreateProfile(nextUser);
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setUser(auth.currentUser);
      await loadOrCreateProfile(auth.currentUser);
    }
  }, [loadOrCreateProfile]);

  const savePreferences = useCallback(
    async (patch: {
      fullName?: string;
      preferredLanguage?: LanguageCode;
      theme?: ThemeMode;
      browserPushEnabled?: boolean;
      emailRemindersEnabled?: boolean;
      dailyCheckInEnabled?: boolean;
      deadlineAlertsEnabled?: boolean;
    }) => {
      if (patch.preferredLanguage) setLanguage(patch.preferredLanguage);
      if (patch.theme) setTheme(patch.theme);
      if (!auth.currentUser || !auth.currentUser.emailVerified) return;
      await updateUserProfile(auth.currentUser.uid, patch);
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
    },
    [setLanguage, setTheme],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        needsVerification: Boolean(user && !user.emailVerified),
        signInWithGoogle,
        resendVerification,
        logout,
        refreshProfile,
        savePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
