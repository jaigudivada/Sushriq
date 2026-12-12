import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../i18n';
import GlideSelect from './GlideSelect';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = false,
  className = '',
}) => {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];

  const handleSelect = (code: string) => {
    i18n.changeLanguage(code);
  };

  if (compact) {
    return (
      <div className={`shrink-0 ${className}`}>
        <GlideSelect
          value={current}
          onChange={(code) => handleSelect(code)}
          options={SUPPORTED_LANGUAGES.map((lang) => ({
            value: lang.code,
            label: lang.nativeName,
            tag: lang.label,
          }))}
          ariaLabel={t('common.language')}
          size="sm"
          radius={12}
          menuWidth={148}
          align="right"
          fullWidth={false}
        />
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex items-center gap-0.5 rounded-full bg-white/75 backdrop-blur-sm border border-[#E5E7EB] p-0.5 shrink-0 ${className}`}
    >
      <Globe className="w-3.5 h-3.5 text-[#1E293B] ml-2 mr-0.5 shrink-0" aria-hidden="true" />
      {SUPPORTED_LANGUAGES.map((lang) => {
        const active = current === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => handleSelect(lang.code)}
            aria-pressed={active}
            title={lang.nativeName}
            className={`px-2 py-1 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#0A0A0C] text-white'
                : 'text-[#1E293B] hover:text-[#0A0A0C] hover:bg-black/5'
            }`}
          >
            {lang.nativeName}
          </button>
        );
      })}
    </div>
  );
};
