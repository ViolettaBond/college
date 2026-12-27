import { Menu, LogOut, Moon, Sun } from 'lucide-react';

type Props = {
  active: string;
  roleLabel: string;
  initials: string;
  onOpenMenu: () => void;
  onProfile: () => void;
  onLogout: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
};

export function Topbar({ active, roleLabel, initials, onOpenMenu, onProfile, onLogout, theme, onToggleTheme }: Props) {
  return (
    <header className="flex h-[68px] items-center justify-between gap-3 border-b border-[#e6e6e3] bg-white px-9 dark:border-night-border dark:bg-night-sidebar max-[820px]:h-[60px] max-[820px]:justify-start max-[820px]:gap-2.5 max-[820px]:px-3.5 max-[600px]:px-2.5">
      <button
        className="hidden h-[42px] w-[42px] shrink-0 place-items-center rounded-lg border-0 bg-transparent text-college-ink hover:bg-slate-100 dark:text-night-text dark:hover:bg-white/10 max-[820px]:inline-grid min-[821px]:!hidden"
        aria-label="Открыть меню"
        aria-controls="college-sidebar"
        onClick={onOpenMenu}
      >
        <Menu size={21} />
      </button>

      <div className="min-w-0 flex-1 truncate text-[13px] text-slate-500 dark:text-night-muted max-[820px]:text-[11px] max-[600px]:text-[10px]">
        <span>Калининградский бизнес-колледж</span>
        <span className="px-2.5 text-slate-300 dark:text-slate-600 max-[380px]:hidden">/</span>
        <b className="font-bold text-college-ink dark:text-night-text">{active}</b>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2.5 max-[820px]:gap-2">
        <span className="text-xs text-slate-500 dark:text-night-muted max-[820px]:hidden">{roleLabel}</span>
        <button
          className="grid h-9 w-9 place-items-center rounded-lg border border-[#e6e6e3] bg-white text-college-ink transition-colors hover:border-college-orange dark:border-night-border dark:bg-night-raised dark:text-night-text dark:hover:bg-slate-700"
          title={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
          aria-label="Переключить тему"
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <button
          className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border-0 bg-[#e7e9ed] text-xs font-extrabold text-college-ink dark:bg-night-raised dark:text-night-text max-[600px]:h-[30px] max-[600px]:w-[30px]"
          title="Личный кабинет"
          aria-label="Личный кабинет"
          onClick={onProfile}
        >
          {initials}
        </button>
        <button
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-college-ink hover:bg-slate-50 dark:border-night-border dark:text-slate-300 dark:hover:border-slate-500 dark:hover:bg-slate-700 max-[820px]:p-2"
          title="Выйти из системы"
          onClick={onLogout}
        >
          <LogOut size={15} />
          <span className="max-[820px]:hidden">Выйти</span>
        </button>
      </div>
    </header>
  );
}
