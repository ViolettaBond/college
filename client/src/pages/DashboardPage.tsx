import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    BookOpen,
    GraduationCap,
    ChartNoAxesCombined,
    Users,
    Plus,
    Download,
    ArrowUpRight,
    TrendingUp,
    ClipboardCheck,
    CircleHelp,
    UserCog,
    ShieldCheck,
    FileUp,
} from 'lucide-react';
import type { Stats, Role } from '../app/types';
import { roleMeta } from '../app/types';
import { percentHeightClass, percentWidthClass } from '../app/uiClasses';

export function Dashboard({
    stats,
    loading,
    onNavigate,
    role,
}: {
    stats: Stats | null;
    loading: boolean;
    onNavigate: (name: string) => void;
    role: Role;
}) {
    return (
        <>
            <div className="flex items-start gap-[13px] mt-0 mx-0 mb-[22px] py-4 px-[18px] [border:1px_solid_#e4e6e8] [border-left:3px_solid_#df793b] rounded-lg bg-white [&_b]:block [&_b]:text-college-ink [&_b]:text-sm [&_b]:mb-1 [&_p]:m-0 [&_p]:text-[#707985] [&_p]:text-[13px] [&_p]:leading-[1.55] dark:bg-night-surface dark:border-night-border dark:[&_b]:text-slate-100 dark:[&_p]:text-slate-300">
                <div className="w-10 h-10 [flex:0_0_40px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                    <ShieldCheck size={19} />
                </div>
                <div>
                    <b>Ваша роль: {roleMeta[role].label}</b>
                    <p>{roleMeta[role].duties}</p>
                </div>
            </div>
            <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex justify-between items-center gap-[18px] mb-[15px] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-1 [&_h2]:text-[19px] [&_h2]:text-college-ink max-[540px]:items-start max-[540px]:flex-col max-[600px]:items-start max-[600px]:flex-col dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                <div>
                    <h2>Ключевые показатели</h2>
                    <p>Сводные данные за выбранный учебный год</p>
                </div>
                <span className="inline-flex items-center gap-2 text-[#777f89] text-xs">
                    <span className="w-2 h-2 [flex:0_0_8px] rounded-full bg-[#4aab7a]" />{' '}
                    {loading ? 'Обновление данных…' : 'Данные из базы колледжа'}
                </span>
            </div>
            <div className="grid grid-cols-4 gap-[15px] max-[1200px]:grid-cols-2 max-[540px]:gap-[9px] min-w-0 max-[1100px]:grid-cols-2 max-[600px]:gap-2 max-[380px]:grid-cols-1">
                <Metric
                    title="Студенты"
                    value={stats?.students ?? '—'}
                    note="В справочнике"
                    icon={Users}
                    tone="blue"
                />
                <Metric
                    title="Успеваемость"
                    value={stats ? `${stats.grades.success_rate}%` : '—'}
                    note={`${stats?.grades.total ?? 0} оценок учтено`}
                    icon={TrendingUp}
                    tone="green"
                />
                <Metric
                    title="Качество знаний"
                    value={stats ? `${stats.grades.quality_rate}%` : '—'}
                    note="Оценки 4 и 5"
                    icon={BookOpen}
                    tone="orange"
                />
                <Metric
                    title="Средний балл"
                    value={stats?.grades.average ?? '—'}
                    note="По всем дисциплинам"
                    icon={GraduationCap}
                    tone="navy"
                />
            </div>

            <div className="grid [grid-template-columns:1.12fr_.88fr] gap-4 mt-[17px] max-[1200px]:grid-cols-1 min-w-0 max-[1100px]:grid-cols-1 max-[600px]:grid-cols-1">
                <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] p-[21px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border">
                    <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex justify-between items-start gap-[15px] [&_h3]:mt-0 [&_h3]:mx-0 [&_h3]:mb-1.5 [&_h3]:text-college-ink [&_h3]:text-base [&_p]:text-xs dark:[&_p]:text-night-muted dark:[&_h3]:text-[#edf0f4]">
                        <div>
                            <h3>Образовательные результаты</h3>
                            <p>Расчёт показателей по внесённым оценкам</p>
                        </div>
                        <span className="w-9 h-9 rounded-lg grid place-items-center text-college-blue bg-[#edf1f8]">
                            <ChartNoAxesCombined size={19} />
                        </span>
                    </div>
                    <div className="grid gap-[19px] mt-[25px] mx-0 mb-[19px]">
                        <Progress
                            label="Успеваемость"
                            value={stats?.grades.success_rate ?? 0}
                            color="green"
                        />
                        <Progress
                            label="Качество знаний"
                            value={stats?.grades.quality_rate ?? 0}
                            color="orange"
                        />
                        <Progress
                            label="Завершение практики"
                            value={stats?.practice.completion_rate ?? 0}
                            color="blue"
                        />
                    </div>
                    <div className="mb-[17px] mt-1.5 border-t border-[#eeefed] pt-[15px] dark:border-night-border">
                        <div className="flex items-center justify-between text-xs text-college-ink dark:text-night-text">
                            <b>Распределение оценок</b>
                            <span className="text-[#848b94] dark:text-night-muted">
                                Всего: {stats?.grades.total ?? 0}
                            </span>
                        </div>
                        <div className="flex h-[95px] items-end justify-around gap-[22px] px-5 pb-0 pt-[9px]">
                            {(
                                [
                                    ['2', stats?.grades.grade2 ?? 0, 'bg-[#c96a61]'],
                                    ['3', stats?.grades.grade3 ?? 0, 'bg-[#d7a75d]'],
                                    ['4', stats?.grades.grade4 ?? 0, 'bg-[#648bb8]'],
                                    ['5', stats?.grades.grade5 ?? 0, 'bg-[#309567]'],
                                ] as [string, number, string][]
                            ).map(([label, count, tone]) => {
                                const percent = Math.max(
                                    4,
                                    stats?.grades.total ? (count / stats.grades.total) * 100 : 4,
                                );
                                return (
                                    <div
                                        key={label}
                                        className="flex h-full w-9 flex-col items-center justify-end gap-[3px]">
                                        <div
                                            className={`min-h-1 w-7 rounded-t-[5px] ${tone} ${percentHeightClass(percent)}`}
                                        />
                                        <b className="text-[11px] text-[#58616d] dark:text-slate-200">
                                            {count}
                                        </b>
                                        <span className="text-[11px] text-[#858c95] dark:text-night-muted">
                                            {label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="[border-top:1px_solid_#eeefed] pt-3 text-[#818992] text-[11px] leading-normal dark:border-night-border">
                        Показатели рассчитываются автоматически по фактически внесённым сведениям.
                    </div>
                </section>
                <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] p-[21px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border">
                    <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex justify-between items-start gap-[15px] [&_h3]:mt-0 [&_h3]:mx-0 [&_h3]:mb-1.5 [&_h3]:text-college-ink [&_h3]:text-base [&_p]:text-xs dark:[&_p]:text-night-muted dark:[&_h3]:text-[#edf0f4]">
                        <div>
                            <h3>
                                {role === 'TEACHER' ? 'Мои рабочие результаты' : 'Практика и ГИА'}
                            </h3>
                            <p>
                                {role === 'TEACHER'
                                    ? 'Сводка только по данным, внесённым из вашей учётной записи'
                                    : 'Сводка по дополнительным направлениям'}
                            </p>
                        </div>
                        <span className="w-9 h-9 rounded-lg grid place-items-center text-college-orange bg-[#fcf0e7]">
                            <GraduationCap size={19} />
                        </span>
                    </div>
                    <div className="grid [grid-template-columns:1fr_1fr] mt-[27px] mx-0 mb-[21px] [&_>_div]:grid [&_>_div]:gap-[7px] [&_>_div_+_div]:[border-left:1px_solid_#e9e9e6] [&_>_div_+_div]:pl-[22px] [&_span]:text-[#828a94] [&_span]:text-xs [&_small]:text-[#828a94] [&_small]:text-xs [&_b]:text-college-ink [&_b]:text-[29px] max-[540px]:[&_>_div_+_div]:pl-[13px] max-[540px]:[&_span]:text-[10px] max-[540px]:[&_small]:text-[10px] max-[540px]:[&_b]:text-2xl dark:[&_span]:text-[#a5afbb] dark:[&_small]:text-[#a5afbb] dark:[&_b]:text-night-text dark:[&_>_div_+_div]:border-[#3b4552]">
                        <div>
                            <span>
                                {role === 'TEACHER'
                                    ? 'Моих записей по практике'
                                    : 'Записей по практике'}
                            </span>
                            <b>{stats?.practice.total ?? '—'}</b>
                            <small>Завершено: {stats?.practice.completed ?? '—'}</small>
                        </div>
                        <div>
                            <span>{role === 'TEACHER' ? 'Внесено оценок' : 'Результатов ГИА'}</span>
                            <b>
                                {role === 'TEACHER'
                                    ? (stats?.grades.total ?? '—')
                                    : (stats?.gia.total ?? '—')}
                            </b>
                            <small>
                                {role === 'TEACHER'
                                    ? 'По вашим дисциплинам'
                                    : `Дипломов с отличием: ${stats?.gia.honors ?? '—'}`}
                            </small>
                        </div>
                    </div>
                    <div className="flex gap-2.5 items-start p-3 rounded-lg bg-[#f4f5f6] [&_>_span]:w-[22px] [&_>_span]:h-[22px] [&_>_span]:[flex:0_0_22px] [&_>_span]:grid [&_>_span]:place-items-center [&_>_span]:text-college-blue [&_p]:m-0 [&_p]:text-[#68717b] [&_p]:text-xs [&_p]:leading-[1.55] dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        <span>
                            <CircleHelp size={17} />
                        </span>
                        <p>
                            Система не формирует оценки автоматически. Преподаватели и ответственные
                            сотрудники вносят исходные данные вручную.
                        </p>
                    </div>
                    {(role === 'TEACHER' || role === 'ANALYST') && (
                        <div className="flex gap-2.5 pt-[17px] [&_button]:p-0 [&_button]:border-0 [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1.5 [&_button]:bg-transparent [&_button]:text-college-blue [&_button]:text-xs [&_button]:font-extrabold [&_button]:cursor-pointer">
                            <button onClick={() => onNavigate('Практики')}>
                                Открыть практики <ArrowUpRight size={15} />
                            </button>
                            {role === 'ANALYST' && (
                                <button onClick={() => onNavigate('ГИА')}>
                                    Открыть ГИА <ArrowUpRight size={15} />
                                </button>
                            )}
                        </div>
                    )}
                </section>
            </div>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,0.2)] p-[21px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border mt-4">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex justify-between items-start gap-[15px] [&_h3]:mt-0 [&_h3]:mx-0 [&_h3]:mb-1.5 [&_h3]:text-college-ink [&_h3]:text-base [&_p]:text-xs dark:[&_p]:text-night-muted dark:[&_h3]:text-[#edf0f4]">
                    <div>
                        <h3>Быстрые действия</h3>
                        <p>Переход к основным рабочим разделам</p>
                    </div>
                </div>
                <div className="grid grid-cols-4 gap-[11px] mt-[18px] max-[1200px]:grid-cols-2 max-[540px]:[grid-template-columns:1fr_1fr] max-[540px]:gap-2 min-w-0 max-[600px]:grid-cols-1">
                    {role === 'ADMIN' && (
                        <Quick
                            icon={UserCog}
                            title="Пользователи и роли"
                            text="Создать учётные записи сотрудникам"
                            onClick={() => onNavigate('Пользователи и роли')}
                        />
                    )}
                    {role === 'TEACHER' && (
                        <Quick
                            icon={Plus}
                            title="Внести оценку"
                            text="Добавить результат по дисциплине"
                            onClick={() => onNavigate('Оценки и успеваемость')}
                        />
                    )}
                    {(role === 'TEACHER' || role === 'ANALYST') && (
                        <Quick
                            icon={ClipboardCheck}
                            title="Учёт практики"
                            text="Заполнить карточку практики"
                            onClick={() => onNavigate('Практики')}
                        />
                    )}
                    {role === 'ANALYST' && (
                        <Quick
                            icon={GraduationCap}
                            title="Результаты ГИА"
                            text="Внести результаты аттестации"
                            onClick={() => onNavigate('ГИА')}
                        />
                    )}
                    {(role === 'ANALYST' || role === 'TEACHER') && (
                        <Quick
                            icon={Users}
                            title="Студенты"
                            text="Открыть справочник обучающихся"
                            onClick={() => onNavigate('Студенты')}
                        />
                    )}
                    {role === 'TEACHER' && (
                        <Quick
                            icon={FileUp}
                            title="Импорт ведомости"
                            text="Загрузить оценки из PDF или Word"
                            onClick={() => onNavigate('Импорт документов')}
                        />
                    )}
                    {(role === 'ANALYST' || role === 'DIRECTOR') && (
                        <Quick
                            icon={Download}
                            title="Отчётность"
                            text="Сформировать документ Word"
                            onClick={() => onNavigate('Формирование документов')}
                        />
                    )}
                    {(role === 'ANALYST' || role === 'DIRECTOR') && (
                        <Quick
                            icon={ChartNoAxesCombined}
                            title="Динамика за годы"
                            text="Сравнить показатели по периодам"
                            onClick={() => onNavigate('Аналитика за несколько лет')}
                        />
                    )}
                </div>
            </section>
        </>
    );
}

function Metric({
    title,
    value,
    note,
    icon: Icon,
    tone,
}: {
    title: string;
    value: ReactNode;
    note: string;
    icon: LucideIcon;
    tone: string;
}) {
    return (
        <div className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[144px] py-[19px] px-5 [&_strong]:block [&_strong]:mt-[13px] [&_strong]:mx-0 [&_strong]:mb-[3px] [&_strong]:text-college-ink [&_strong]:text-3xl [&_strong]:tracking-[-.8px] [&_small]:text-[#858d96] [&_small]:text-xs max-[540px]:min-h-[125px] max-[540px]:p-[13px] max-[540px]:[&_strong]:text-2xl max-[540px]:[&_small]:text-[10px] min-w-0 max-[600px]:p-3 max-[600px]:min-h-[118px] max-[600px]:[&_strong]:text-[23px] max-[600px]:[&_small]:text-[10px] dark:bg-night-surface dark:border-night-border dark:shadow-none dark:[&_small]:text-[#a5afbb] dark:[&_strong]:text-[#edf0f4]">
            <div className="flex items-center justify-between gap-2.5 text-[#737b85] text-[13px] font-bold max-[540px]:text-[11px] max-[600px]:text-[11px] dark:text-[#a5afbb]">
                <span>{title}</span>
                <div
                    className={`w-[39px] h-[39px] rounded-lg grid place-items-center [&.blue]:bg-[#edf1f8] [&.blue]:text-college-blue [&.green]:bg-[#eaf5ee] [&.green]:text-college-green [&.orange]:bg-[#fcf0e7] [&.orange]:text-college-orange [&.navy]:bg-[#eceef1] [&.navy]:text-college-ink max-[540px]:w-8 max-[540px]:h-8 ${tone}`}>
                    <Icon size={20} />
                </div>
            </div>
            <strong>{value}</strong>
            <small>{note}</small>
        </div>
    );
}
function Progress({
    label,
    value,
    color,
}: {
    label: string;
    value: number;
    color: 'green' | 'orange' | 'blue';
}) {
    const safeValue = Math.max(0, Math.min(100, Number(value) || 0));
    const barColor =
        color === 'green'
            ? 'bg-college-green'
            : color === 'orange'
              ? 'bg-college-orange'
              : 'bg-college-blue';
    return (
        <div className="grid gap-2">
            <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#67717d] dark:text-night-muted">{label}</span>
                <b className="font-bold text-college-ink dark:text-night-text">{safeValue}%</b>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#eeefed] dark:bg-night-raised">
                <i
                    className={`block h-full rounded-full transition-[width] duration-300 ${barColor} ${percentWidthClass(safeValue)}`}
                />
            </div>
        </div>
    );
}
function Quick({
    icon: Icon,
    title,
    text,
    onClick,
}: {
    icon: LucideIcon;
    title: string;
    text: string;
    onClick: () => void;
}) {
    return (
        <button
            className="min-h-[132px] relative [border:1px_solid_#e9e9e6] rounded-lg p-3.5 grid [justify-items:start] [align-content:start] gap-2 bg-white text-left text-college-ink cursor-pointer [transition:border_.16s_ease,_background_.16s_ease,_transform_.16s_ease] hover:border-[#d1a17f] hover:bg-[#fffdfa] hover:[transform:translateY(-2px)] [&_>_div]:w-[34px] [&_>_div]:h-[34px] [&_>_div]:rounded-lg [&_>_div]:grid [&_>_div]:place-items-center [&_>_div]:text-college-orange [&_>_div]:bg-[#fcf0e7] [&_b]:text-[13px] [&_span]:text-[#838b95] [&_span]:text-[11px] [&_span]:leading-snug [&_>_svg]:absolute [&_>_svg]:[top:16px] [&_>_svg]:[right:13px] [&_>_svg]:text-[#9da3ab] max-[540px]:min-h-[135px] max-[540px]:p-[11px] max-[540px]:[&_b]:text-xs max-[540px]:[&_span]:text-[10px] max-[600px]:min-h-[100px] dark:bg-night-surface dark:border-night-border dark:text-night-text dark:hover:bg-[#293646]"
            onClick={onClick}>
            <div>
                <Icon size={18} />
            </div>
            <b>{title}</b>
            <span>{text}</span>
            <ArrowUpRight size={16} />
        </button>
    );
}
