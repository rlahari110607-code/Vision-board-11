import { useState, type FormEvent } from 'react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import type { LanguageCode, ThemeMode } from '../types';

export function SettingsPage() {
  const { user, profile, savePreferences } = useAuth();
  const { t, language, theme } = useI18n();

  const [fullName, setFullName] = useState(profile?.fullName || user?.displayName || '');
  const [prefLang, setPrefLang] = useState<LanguageCode>(profile?.preferredLanguage || language);
  const [prefTheme, setPrefTheme] = useState<ThemeMode>(profile?.theme || theme);
  const [browserPush, setBrowserPush] = useState(profile?.browserPushEnabled ?? true);
  const [emailAlerts, setEmailAlerts] = useState(profile?.emailRemindersEnabled ?? false);
  const [dailyCheckIn, setDailyCheckIn] = useState(profile?.dailyCheckInEnabled ?? true);
  const [deadlineAlerts, setDeadlineAlerts] = useState(profile?.deadlineAlertsEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErrMsg('');
    try {
      await savePreferences({
        fullName: fullName.trim() || 'Dreamer',
        preferredLanguage: prefLang,
        theme: prefTheme,
        browserPushEnabled: browserPush,
        emailRemindersEnabled: emailAlerts,
        dailyCheckInEnabled: dailyCheckIn,
        deadlineAlertsEnabled: deadlineAlerts,
      });
      setMsg(t('set.savedSuccess'));
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout title={t('set.title')}>
      <form onSubmit={(e) => void handleSave(e)} className="max-w-2xl space-y-6">
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('set.subtitle')}</p>

        {msg && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-200">
            {msg}
          </div>
        )}
        {errMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
            {errMsg}
          </div>
        )}

        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('set.profile')}</h2>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              {t('auth.fullName')}
            </label>
            <input
              type="text"
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              {t('auth.email')}
            </label>
            <input
              type="email"
              readOnly
              value={user?.email || ''}
              className="w-full px-3.5 py-2 rounded-lg bg-stone-100 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-sm text-stone-500"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('set.preferences')}</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                {t('set.language')}
              </label>
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as LanguageCode)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel} ({opt.label})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                {t('set.theme')}
              </label>
              <div className="flex gap-2">
                {(['light', 'dark'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPrefTheme(mode)}
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium ${
                      prefTheme === mode
                        ? 'border-[#6D28D9] bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#312651] dark:text-[#DDD6FE]'
                        : 'border-stone-300 dark:border-stone-700'
                    }`}
                  >
                    {mode === 'light' ? t('set.light') : t('set.dark')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('set.notifications')}</h2>
          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span>{t('set.browserPush')}</span>
              <input type="checkbox" checked={browserPush} onChange={(e) => setBrowserPush(e.target.checked)} className="w-4 h-4 accent-[#6D28D9]" />
            </label>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span>{t('set.emailAlerts')}</span>
              <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} className="w-4 h-4 accent-[#6D28D9]" />
            </label>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span>{t('set.dailyCheckIn')}</span>
              <input type="checkbox" checked={dailyCheckIn} onChange={(e) => setDailyCheckIn(e.target.checked)} className="w-4 h-4 accent-[#6D28D9]" />
            </label>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span>{t('set.deadlineAlerts')}</span>
              <input type="checkbox" checked={deadlineAlerts} onChange={(e) => setDeadlineAlerts(e.target.checked)} className="w-4 h-4 accent-[#6D28D9]" />
            </label>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 disabled:opacity-60"
        >
          {saving ? t('common.loading') : t('set.saveChanges')}
        </button>
      </form>
    </AppLayout>
  );
}
