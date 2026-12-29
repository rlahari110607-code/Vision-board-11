import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../contexts/AuthContext';
import { GENERATED_IMAGES } from '../data/templates';
import { useI18n } from '../i18n/I18nContext';

export function AuthPage() {
  const { t } = useI18n();
  const { user, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') return 'Sign-in window closed before completing.';
    return err instanceof Error ? err.message : t('common.errorGeneric');
  };

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#FAF9F6] dark:bg-[#161413] text-[#292524] dark:text-[#F5F2EE]">
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="font-display text-xl font-semibold tracking-tight">
            DREAVIQUE
          </Link>
          <LanguageSelector compact />
        </div>

        <div className="max-w-md w-full mx-auto py-10 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              {t('auth.welcomeTitle')}
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {t('landing.footerNote')}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogle()}
            className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-300 dark:border-stone-700 text-sm font-medium text-[#292524] dark:text-[#F5F2EE] hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84Z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
              />
            </svg>
            <span>{busy ? t('common.loading') : t('auth.googleBtn')}</span>
          </button>
        </div>

        <p className="text-xs text-stone-500 dark:text-stone-400">
          {t('hero.trustNote')}
        </p>
      </div>

      <div className="hidden lg:block lg:col-span-6 relative bg-[#FFF9F0] overflow-hidden border-l border-stone-200 dark:border-stone-800">
        <SafeImage
          src={GENERATED_IMAGES.selfLove}
          alt="Calm botanical self-care corner"
          className="w-full h-full object-cover"
          fallbackLabel="DREAVIQUE"
        />
        <div className="absolute inset-x-0 bottom-0 p-10 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white space-y-2">
          <p className="font-display text-2xl font-medium">
            “Your dreams deserve a home, a timeline, and gentle daily momentum.”
          </p>
          <p className="text-xs text-white/80">DREAVIQUE · English · తెలుగు · हिन्दी · தமிழ்</p>
        </div>
      </div>
    </div>
  );
}
