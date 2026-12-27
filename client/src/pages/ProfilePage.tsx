import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw, AlertCircle, UserRound, KeyRound, CheckCircle2, Clock3 } from 'lucide-react';
import { request } from '../services/api';
import type { UserProfile } from '../app/types';
import { roleMeta } from '../app/types';

export function ProfilePage({
    profile,
    onUpdated,
}: {
    profile: UserProfile;
    onUpdated: (profile: UserProfile) => void;
}) {
    const [fullName, setFullName] = useState(profile.fullName);
    const [position, setPosition] = useState(profile.position || '');
    const [department, setDepartment] = useState(profile.department || '');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [repeatPassword, setRepeatPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const isDepartmentHead = profile.permissions.includes('department_head');
    const [activity, setActivity] = useState<
        Array<{ id: string; action: string; entity: string; details?: any; createdAt: string }>
    >([]);
    const [activityLoading, setActivityLoading] = useState(true);

    useEffect(() => {
        request<
            Array<{ id: string; action: string; entity: string; details?: any; createdAt: string }>
        >('/profile/activity')
            .then(setActivity)
            .catch(() => setActivity([]))
            .finally(() => setActivityLoading(false));
    }, []);

    const actionTitle: Record<string, string> = {
        CREATE: 'Создание записи',
        UPDATE: 'Изменение данных',
        DELETE: 'Удаление записи',
        IMPORT: 'Импорт ведомости',
        SECURITY: 'Смена пароля',
        RESET_PASSWORD: 'Сброс пароля',
    };
    const entityTitle: Record<string, string> = {
        Profile: 'Личный профиль',
        Password: 'Пароль',
        User: 'Учётная запись',
        Student: 'Студент',
        Grade: 'Оценка',
        Practice: 'Практика',
        GiaResult: 'Результат ГИА',
    };

    async function saveProfile(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const result = await request<{ user: UserProfile }>('/profile', {
                method: 'PATCH',
                body: JSON.stringify({ fullName }),
            });
            onUpdated(result.user);
            setMessage('Личные данные сохранены.');
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function changePassword(event: FormEvent) {
        event.preventDefault();
        setError('');
        setMessage('');
        if (newPassword !== repeatPassword) {
            setError('Новый пароль и подтверждение не совпадают.');
            return;
        }
        setBusy(true);
        try {
            const result = await request<{ message: string }>('/profile/password', {
                method: 'POST',
                body: JSON.stringify({ currentPassword, newPassword }),
            });
            setCurrentPassword('');
            setNewPassword('');
            setRepeatPassword('');
            setMessage(result.message);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="grid gap-[17px]">
            <div className="flex items-start gap-3.5 py-[21px] px-[23px] [border:1px_solid_#e7e8e6] rounded-xl bg-white [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:m-0 [&_p]:text-[#707985] [&_p]:text-[13px] [&_p]:leading-[1.55] max-[650px]:p-[17px] max-[650px]:[&_h2]:text-lg min-w-0 [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:p-3.5 dark:bg-night-surface dark:border-night-border dark:text-night-text dark:[&_h2]:text-slate-100 dark:[&_p]:text-slate-300">
                <div className="w-10 h-10 [flex:0_0_40px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                    <UserRound size={22} />
                </div>
                <div>
                    <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        ЛИЧНОЕ ПРОСТРАНСТВО
                    </div>
                    <h2>{profile.fullName}</h2>
                    <p>
                        {profile.position || roleMeta[profile.role].label}
                        {profile.department ? ` · ${profile.department}` : ''}
                    </p>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-4 [align-items:start] max-[900px]:grid-cols-1 max-[650px]:gap-3 max-[600px]:grid-cols-1">
                <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border min-w-0">
                    <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                        <div>
                            <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                                ПРОФИЛЬ
                            </div>
                            <h2>Личные данные</h2>
                            <p>
                                Эти сведения отображаются в системе и используются для привязки
                                рабочих записей.
                            </p>
                        </div>
                    </div>
                    <form
                        className="grid gap-[13px] pt-[18px] [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#626b76] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:min-w-0 [&_input]:h-[42px] [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-college-surface dark:[&_input]:bg-night-input [&_input]:text-college-ink dark:[&_input]:text-night-text [&_input]:[font:inherit] [&_input]:text-[13px] [&_input:focus]:border-[#8993a0] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.07)] [&_input:disabled]:bg-[#f3f4f4] [&_input:disabled]:text-[#7f8790] dark:[&_input:disabled]:!bg-night-raised dark:[&_input:disabled]:!text-night-muted [&_input:disabled]:cursor-not-allowed [&_.primary]:[justify-self:start] max-[650px]:[&_.primary]:w-[100%] max-[600px]:[&_.primary]:w-[100%] dark:[&_label]:text-slate-300"
                        onSubmit={saveProfile}>
                        <label>
                            ФИО
                            <input
                                required
                                minLength={2}
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                            />
                        </label>
                        <label>
                            Электронная почта
                            <input value={profile.email} disabled />
                        </label>
                        <label>
                            Должность
                            <input
                                value={position}
                                disabled
                                placeholder="Заполняет администратор"
                            />
                        </label>
                        <label>
                            Кафедра / подразделение
                            <input
                                value={department}
                                disabled
                                placeholder="Заполняет администратор"
                            />
                        </label>
                        <div className="grid grid-cols-1 gap-1.5 p-[13px] rounded-lg bg-[#f4f5f6] [&_span]:mt-1.5 [&_span]:text-[#7a828c] [&_span]:text-[11px] [&_b]:text-[#343b46] [&_b]:text-[13px] dark:bg-[#19232f] dark:[&_b]:text-slate-100 dark:[&_span]:text-slate-300">
                            <span>Системная роль</span>
                            <b>{roleMeta[profile.role].label}</b>
                            {isDepartmentHead && (
                                <>
                                    <span>Дополнительное полномочие</span>
                                    <b>
                                        Заведующий кафедрой ·{' '}
                                        {department || 'подразделение не указано'}
                                    </b>
                                </>
                            )}
                        </div>
                        <button
                            className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                            disabled={busy}>
                            <CheckCircle2 size={16} />
                            Сохранить данные
                        </button>
                    </form>
                </section>
                <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border min-w-0">
                    <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                        <div>
                            <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                                БЕЗОПАСНОСТЬ
                            </div>
                            <h2>Изменить пароль</h2>
                            <p>Для смены пароля понадобится текущий пароль.</p>
                        </div>
                        <div className="w-10 h-10 [flex:0_0_40px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                            <KeyRound size={20} />
                        </div>
                    </div>
                    <form
                        className="grid gap-[13px] pt-[18px] [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#626b76] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:min-w-0 [&_input]:h-[42px] [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-college-surface dark:[&_input]:bg-night-input [&_input]:text-college-ink dark:[&_input]:text-night-text [&_input]:[font:inherit] [&_input]:text-[13px] [&_input:focus]:border-[#8993a0] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.07)] [&_input:disabled]:bg-[#f3f4f4] [&_input:disabled]:text-[#7f8790] dark:[&_input:disabled]:!bg-night-raised dark:[&_input:disabled]:!text-night-muted [&_input:disabled]:cursor-not-allowed [&_.primary]:[justify-self:start] max-[650px]:[&_.primary]:w-[100%] max-[600px]:[&_.primary]:w-[100%] dark:[&_label]:text-slate-300"
                        onSubmit={changePassword}>
                        <label>
                            Текущий пароль
                            <input
                                type="password"
                                required
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                autoComplete="current-password"
                            />
                        </label>
                        <label>
                            Новый пароль
                            <input
                                type="password"
                                required
                                minLength={8}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                autoComplete="new-password"
                                placeholder="Не менее 8 символов"
                            />
                        </label>
                        <label>
                            Повторите новый пароль
                            <input
                                type="password"
                                required
                                minLength={8}
                                value={repeatPassword}
                                onChange={(e) => setRepeatPassword(e.target.value)}
                                autoComplete="new-password"
                            />
                        </label>
                        <button
                            className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                            disabled={busy}>
                            <KeyRound size={16} />
                            Изменить пароль
                        </button>
                    </form>
                </section>
            </div>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                    <div>
                        <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                            ИСТОРИЯ РАБОТЫ
                        </div>
                        <h2>Мои действия</h2>
                        <p>
                            Последние операции, которые система зарегистрировала под вашей учётной
                            записью.
                        </p>
                    </div>
                    <div className="w-10 h-10 [flex:0_0_40px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                        <Clock3 size={20} />
                    </div>
                </div>
                {activityLoading ? (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100">
                        <RefreshCw className="animate-spin" />
                        Загружаем историю…
                    </div>
                ) : activity.length ? (
                    <div className="grid">
                        {activity.map((item) => (
                            <div
                                className="flex items-center gap-3 min-w-0 py-[13px] px-0 [border-top:1px_solid_#ececea] [&_time]:[flex:0_0_auto] [&_time]:text-[#8a9199] [&_time]:text-[10px] [&_time]:whitespace-nowrap max-[650px]:flex-wrap max-[650px]:[&_time]:ml-5 dark:border-night-border dark:[&_b]:text-slate-100 dark:[&_small]:text-slate-300 dark:[&_time]:text-slate-400"
                                key={item.id}>
                                <span className="w-2 h-2 [flex:0_0_8px] rounded-full bg-college-orange" />
                                <div className="grid gap-[3px] min-w-0 [flex:1] [&_b]:text-[#3e4651] [&_b]:text-xs [&_small]:text-[#858c95] [&_small]:text-[11px]">
                                    <b>
                                        {actionTitle[item.action] || item.action} ·{' '}
                                        {entityTitle[item.entity] || item.entity}
                                    </b>
                                    <small>
                                        {item.details?.count
                                            ? `Записей: ${item.details.count}${item.details.discipline ? ` · ${item.details.discipline}` : ''}`
                                            : 'Операция выполнена в системе'}
                                    </small>
                                </div>
                                <time>{new Date(item.createdAt).toLocaleString('ru-RU')}</time>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100 [border:1px_dashed_#dedfdd] rounded-lg p-6 [&_>_svg]:text-[#9ba1a8] [&_.secondary]:mt-2 dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        Зарегистрированных действий пока нет.
                    </div>
                )}
            </section>
            {error && (
                <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                    <AlertCircle size={17} />
                    {error}
                </div>
            )}
            {message && (
                <div className="flex items-center gap-2 my-[13px] mx-0 py-[11px] px-[13px] rounded-md text-[#27794f] bg-[#eaf5ee] text-xs dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                    <CheckCircle2 size={17} />
                    {message}
                </div>
            )}
        </section>
    );
}
