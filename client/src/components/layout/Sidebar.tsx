import { LogOut, X } from 'lucide-react';
import type { NavItem } from '../../app/types';

type Props = {
  items: NavItem[];
  active: string;
  mobile: boolean;
  userName: string;
  roleLabel: string;
  initials: string;
  onNavigate: (name: string) => void;
  onClose: () => void;
  onProfile: () => void;
  onLogout: () => void;
};

export function Sidebar({
  items,
  active,
  mobile,
  userName,
  roleLabel,
  initials,
  onNavigate,
  onClose,
  onProfile,
  onLogout,
}: Props) {
  return (
    <>
      {mobile && (
        <button
          className="fixed inset-0 z-30 hidden border-0 bg-slate-950/50 max-[820px]:block"
          aria-label="Закрыть меню"
          onClick={onClose}
        />
      )}

      <aside
        id="college-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[276px] flex-col overflow-hidden bg-college-ink px-4 pb-4 pt-6 text-slate-100 shadow-[8px_0_28px_rgba(34,39,49,0.12)] transition-transform duration-200 dark:bg-night-sidebar max-[820px]:w-[min(86vw,320px)] ${mobile ? 'translate-x-0' : 'max-[820px]:-translate-x-full'}`}
      >
        <div className="mb-5 flex min-h-[82px] items-center gap-3 border-b border-white/10 px-2 pb-5 max-[380px]:gap-2 max-[380px]:px-1">
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-white">
            <img className="h-[52px] w-[52px] object-contain" src="/college-emblem.png" alt="Эмблема Калининградского бизнес-колледжа" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[9px] font-extrabold tracking-[1.1px] text-slate-300">КАЛИНИНГРАДСКИЙ</span>
            <strong className="text-xs font-extrabold tracking-[0.3px] text-white">БИЗНЕС-КОЛЛЕДЖ</strong>
            <small className="text-[9px] tracking-[1px] text-slate-400">АНАЛИТИЧЕСКАЯ СИСТЕМА</small>
          </div>
          <button
            className="hidden h-10 w-10 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-slate-200 hover:bg-white/10 max-[820px]:inline-grid min-[821px]:!hidden"
            aria-label="Закрыть меню"
            aria-expanded={mobile}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-2.5 pb-3 text-[10px] font-extrabold tracking-[1.3px] text-slate-400">
          РАБОЧЕЕ ПРОСТРАНСТВО
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-color:#68717d_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-500">
          {items.map(({ label, icon: Icon, group }, index) => (
            <div key={label}>
              {group && index > 0 && (
                <div className="px-2.5 pb-2 pt-5 text-[10px] font-extrabold uppercase tracking-[1.2px] text-slate-400">
                  {group}
                </div>
              )}
              <button
                className={`flex w-full items-center gap-3 rounded-lg border-0 px-3 py-3 text-left text-[13px] font-semibold leading-snug transition-colors ${active === label ? 'bg-[#414956] text-white shadow-[inset_3px_0_#df793b]' : 'bg-transparent text-slate-300 hover:bg-white/10 hover:text-white'}`}
                onClick={() => onNavigate(label)}
              >
                <Icon className={`shrink-0 ${active === label ? 'text-[#ef9a5d]' : 'text-slate-400'}`} size={19} strokeWidth={1.9} />
                <span className="min-w-0 flex-1">{label}</span>
                {active === label && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-college-orange" />}
              </button>
            </div>
          ))}
        </nav>

        <div className="mt-auto shrink-0 pt-3">
          <div className="mb-3 flex items-center gap-2.5 rounded-lg border border-white/15 px-2.5 py-3">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#4aab7a]" />
            <div className="min-w-0">
              <b className="block text-xs text-slate-100">Внутренняя система</b>
              <small className="text-[10px] text-slate-400">Данные колледжа</small>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-1.5 pt-2">
            <button
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border-0 bg-transparent p-0 text-left text-inherit hover:bg-white/5"
              onClick={onProfile}
              title="Открыть личный кабинет"
            >
              <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#e1e4e9] text-xs font-extrabold text-college-ink">
                {initials}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block overflow-hidden text-ellipsis whitespace-nowrap text-xs text-slate-100">{userName}</b>
                <small className="block overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-slate-400">{roleLabel}</small>
              </span>
            </button>
            <button
              className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-md border-0 bg-transparent text-slate-300 hover:bg-white/10 hover:text-white"
              title="Выйти из системы"
              aria-label="Выйти из системы"
              onClick={onLogout}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
