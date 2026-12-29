import { Globe } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import type { LanguageCode } from '../types';

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useI18n();
  const { user, savePreferences } = useAuth();

  const handleChange = async (next: LanguageCode) => {
    setLanguage(next);
    if (user && user.emailVerified) {
      try {
        await savePreferences({ preferredLanguage: next });
      } catch {
        // Keep local preference even if offline
      }
    }
  };

  return (
    <label className="inline-flex items-center gap-1.5 text-sm text-stone-700 dark:text-stone-300 cursor-pointer shrink-0">
      <Globe className="w-4 h-4 opacity-70 shrink-0" strokeWidth={1.6} />
      <span className="sr-only">Language</span>
      <select
        value={language}
        onChange={(e) => void handleChange(e.target.value as LanguageCode)}
        className={`bg-transparent border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-medium text-stone-800 dark:text-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA] cursor-pointer ${
          compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5'
        }`}
        aria-label="Select language"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="bg-white dark:bg-[#221F1D] text-stone-900 dark:text-stone-100">
            {opt.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
