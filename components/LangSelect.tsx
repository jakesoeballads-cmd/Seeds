'use client';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { mdiCheck, mdiChevronDown, mdiTranslate } from '@mdi/js';
import { useRouter } from 'next/navigation';
import { LANG_COOKIE, LANGS, isLang } from '@/lib/i18n';
import { Icon } from './Icon';
import { useI18n } from './I18nProvider';

// Nama bahasa ditulis dalam bahasanya sendiri, jadi tidak perlu diterjemahkan.
const NAMES: Record<string, string> = { id: 'Bahasa Indonesia', en: 'English', de: 'Deutsch' };

export function LangSelect() {
  const { lang, t } = useI18n();
  const router = useRouter();
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="lang-select" aria-label={t('lang.label')} title={t('lang.label')}>
        <Icon path={mdiTranslate} /> {lang.toUpperCase()} <Icon path={mdiChevronDown} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={6}>
          <Menu.RadioGroup
            value={lang}
            onValueChange={(v) => {
              if (!isLang(v)) return;
              document.cookie = `${LANG_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
              router.refresh();
            }}
          >
            {LANGS.map((l) => (
              <Menu.RadioItem key={l} value={l} lang={l} className="menu-item">
                {NAMES[l]}
                <Menu.ItemIndicator className="menu-check">
                  <Icon path={mdiCheck} />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
