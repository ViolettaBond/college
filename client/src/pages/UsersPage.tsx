import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, RefreshCw, AlertCircle, UserCog, ShieldCheck, KeyRound } from 'lucide-react';
import { request } from '../services/api';
import type { Role, Row } from '../app/types';
import { roleMeta, roleOptions } from '../app/types';

export function UsersPage({ currentUserId }: { currentUserId: string }) {
    const [users, setUsers] = useState<Row[]>([]);
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState<Role>('TEACHER');
    const [position, setPosition] = useState('');
    const [department, setDepartment] = useState('');
    const [departmentHead, setDepartmentHead] = useState(false);
    const [roleChanges, setRoleChanges] = useState<Record<string, Role>>({});
    const [permissionChanges, setPermissionChanges] = useState<Record<string, boolean>>({});
    const [departmentChanges, setDepartmentChanges] = useState<Record<string, string>>({});
    const [positionChanges, setPositionChanges] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    async function loadUsers() {
        setLoading(true);
        try {
            const data = await request<Row[]>('/users');
            setUsers(data);
            setRoleChanges(Object.fromEntries(data.map((user) => [user.id, user.role as Role])));
            setPermissionChanges(
                Object.fromEntries(
                    data.map((user) => [
                        user.id,
                        (user.permissions || []).includes('department_head'),
                    ]),
                ),
            );
            setDepartmentChanges(
                Object.fromEntries(data.map((user) => [user.id, user.department || ''])),
            );
            setPositionChanges(
                Object.fromEntries(data.map((user) => [user.id, user.position || ''])),
            );
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        void loadUsers();
    }, []);

    async function createUser(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        if (role === 'TEACHER' && !department.trim()) {
            setBusy(false);
            setError(
                'Для преподавателя обязательно укажите кафедру или подразделение. Без этого система не сможет ограничить доступ к студентам и разрешить выставление оценок.',
            );
            return;
        }
        try {
            await request('/users', {
                method: 'POST',
                body: JSON.stringify({
                    fullName,
                    email,
                    password,
                    role,
                    position,
                    department,
                    permissions: departmentHead ? ['department_head'] : [],
                }),
            });
            setFullName('');
            setEmail('');
            setPassword('');
            setRole('TEACHER');
            setPosition('');
            setDepartment('');
            setDepartmentHead(false);
            setMessage(
                'Учётная запись создана. Передайте сотруднику логин и временный пароль безопасным способом.',
            );
            await loadUsers();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function saveUser(user: Row) {
        setError('');
        setMessage('');
        try {
            const permissions = permissionChanges[user.id] ? ['department_head'] : [];
            await request(`/users/${user.id}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    role: roleChanges[user.id] || user.role,
                    permissions,
                    department: departmentChanges[user.id] ?? user.department ?? '',
                    position: positionChanges[user.id] ?? user.position ?? '',
                }),
            });
            setMessage(`Права и подразделение пользователя ${user.fullName} обновлены.`);
            await loadUsers();
        } catch (err) {
            setError((err as Error).message);
        }
    }

    async function resetPassword(user: Row) {
        const nextPassword = window.prompt(
            `Введите временный пароль для ${user.fullName} (не менее 8 символов):`,
        );
        if (!nextPassword) return;
        if (nextPassword.length < 8) {
            setError('Пароль должен содержать не менее 8 символов.');
            return;
        }
        try {
            await request(`/users/${user.id}/reset-password`, {
                method: 'POST',
                body: JSON.stringify({ newPassword: nextPassword }),
            });
            setMessage(
                `Пароль для ${user.fullName} сброшен. Передайте временный пароль сотруднику отдельно.`,
            );
        } catch (err) {
            setError((err as Error).message);
        }
    }

    async function deleteUser(user: Row) {
        if (user.id === currentUserId) {
            setError('Нельзя удалить собственную активную учётную запись.');
            return;
        }
        if (
            !window.confirm(
                `Удалить учётную запись ${user.fullName} (${user.email})? Это действие нельзя отменить.`,
            )
        )
            return;
        setError('');
        setMessage('');
        try {
            await request<void>(`/users/${user.id}`, { method: 'DELETE' });
            setMessage('Учётная запись удалена.');
            await loadUsers();
        } catch (err) {
            setError((err as Error).message);
        }
    }

    return (
        <section className="grid gap-[17px]">
            <div className="flex items-start gap-3.5 py-[21px] px-[23px] [border:1px_solid_#e7e8e6] rounded-xl bg-white [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:m-0 [&_p]:text-[#707985] [&_p]:text-[13px] [&_p]:leading-[1.55] max-[650px]:p-[17px] max-[650px]:[&_h2]:text-lg min-w-0 [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:p-3.5 dark:bg-night-surface dark:border-night-border dark:text-night-text dark:[&_h2]:text-slate-100 dark:[&_p]:text-slate-300">
                <div className="w-10 h-10 [flex:0_0_40px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                    <UserCog size={22} />
                </div>
                <div>
                    <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        АДМИНИСТРИРОВАНИЕ ДОСТУПА
                    </div>
                    <h2>Пользователи и распределение обязанностей</h2>
                    <p>
                        Базовая роль задаёт общий сценарий работы. Системный администратор управляет
                        учётными записями и доступом. Он не выставляет оценки. Для учебной работы
                        создаются отдельные учётные записи преподавателей и сотрудников учебной
                        части.
                    </p>
                </div>
            </div>
            <div className="grid grid-cols-4 gap-[11px] max-[1100px]:grid-cols-2 max-[650px]:grid-cols-1 max-[600px]:grid-cols-1">
                {roleOptions.map((item) => (
                    <article
                        className="min-w-0 p-[15px] [border:1px_solid_#e5e6e4] rounded-lg bg-white [&_p]:mt-[9px] [&_p]:mx-0 [&_p]:mb-0 [&_p]:text-[#79818b] [&_p]:text-xs [&_p]:leading-normal dark:bg-night-surface dark:border-night-border dark:[&_b]:text-slate-100 dark:[&_p]:text-slate-300"
                        key={item.value}>
                        <div className="flex flex-wrap items-center justify-between gap-[7px] [&_b]:text-college-ink [&_b]:text-[13px] [&_span]:py-1 [&_span]:px-1.5 [&_span]:rounded-[5px] [&_span]:bg-[#f0f1f2] [&_span]:text-[#6d7480] [&_span]:text-[9px] [&_span]:font-extrabold [&_span]:tracking-[.5px]">
                            <b>{item.label}</b>
                            <span>{item.value}</span>
                        </div>
                        <p>{item.description}</p>
                    </article>
                ))}
            </div>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border min-w-0">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                    <div>
                        <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                            НОВАЯ УЧЁТНАЯ ЗАПИСЬ
                        </div>
                        <h2>Добавить сотрудника</h2>
                        <p>
                            Должность и кафедра описывают человека, а дополнительное полномочие
                            определяет доступ к чужим записям подразделения.
                        </p>
                    </div>
                </div>
                <form
                    className="grid grid-cols-2 gap-3.5 pt-5 [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#616a75] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:min-w-0 [&_input]:h-[41px] [&_input]:py-0 [&_input]:px-[11px] [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:[font:inherit] [&_input]:text-[13px] [&_select]:w-[100%] [&_select]:min-w-0 [&_select]:h-[41px] [&_select]:py-0 [&_select]:px-[11px] [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:outline-none [&_select]:bg-white [&_select]:text-college-ink [&_select]:[font:inherit] [&_select]:text-[13px] [&_input:focus]:border-[#9da5b0] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] [&_select:focus]:border-[#9da5b0] [&_select:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] max-[650px]:grid-cols-1 max-[820px]:grid-cols-2 max-[600px]:grid-cols-1 dark:[&_label]:text-slate-300"
                    onSubmit={createUser}>
                    <label>
                        ФИО сотрудника
                        <input
                            required
                            minLength={2}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Например, Иванова Анна Сергеевна"
                        />
                    </label>
                    <label>
                        Электронная почта
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="employee@college.ru"
                        />
                    </label>
                    <label>
                        Временный пароль
                        <input
                            type="password"
                            required
                            minLength={8}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Не менее 8 символов"
                        />
                    </label>
                    <label>
                        Базовая роль
                        <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                            {roleOptions.map((item) => (
                                <option value={item.value} key={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Должность
                        <input
                            value={position}
                            onChange={(e) => setPosition(e.target.value)}
                            placeholder="Например, преподаватель"
                        />
                    </label>
                    <label>
                        Кафедра / подразделение
                        <input
                            required={role === 'TEACHER'}
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            placeholder="Название кафедры"
                        />
                        <small className="mt-1 block text-[11px] leading-relaxed text-slate-500 dark:text-night-muted">
                            Для преподавателя поле обязательно: оно определяет, с какими студентами
                            можно работать.
                        </small>
                    </label>
                    {role === 'TEACHER' && (
                        <label className="[grid-column:1/-1] !flex items-start !gap-[9px] py-[11px] px-3 [border:1px_solid_#ead8c9] rounded-md bg-[#fcf7f2] !text-[#6b5b4e] leading-[1.45] [&_input]:!w-4 [&_input]:!h-4 [&_input]:[flex:0_0_16px] [&_input]:mt-px [&_input]:mx-0 [&_input]:mb-0 [&_input]:[accent-color:#df793b]">
                            <input
                                type="checkbox"
                                checked={departmentHead}
                                onChange={(e) => setDepartmentHead(e.target.checked)}
                            />{' '}
                            Заведующий кафедрой: доступ к студентам, оценкам, практикам и ГИА своего
                            подразделения.
                        </label>
                    )}
                    <div className="[grid-column:1_/_-1] flex items-start gap-[9px] py-[11px] px-3 rounded-md bg-[#f4f5f6] text-[#67717c] text-xs leading-normal [&_svg]:[flex:0_0_17px] [&_svg]:text-college-orange max-[650px]:[grid-column:auto] dark:bg-night-raised dark:text-night-muted">
                        <ShieldCheck size={17} />
                        <span>{roleMeta[role].duties}</span>
                    </div>
                    <div className="[grid-column:1_/_-1] flex justify-end max-[650px]:[grid-column:auto] max-[650px]:[&_.primary]:w-[100%] max-[600px]:[&_.primary]:w-[100%]">
                        <button
                            className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                            disabled={busy}>
                            <Plus size={16} />
                            {busy ? 'Создаём…' : 'Создать учётную запись'}
                        </button>
                    </div>
                </form>
            </section>
            {error && (
                <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                    <AlertCircle size={17} />
                    {error}
                </div>
            )}
            {message && (
                <div className="flex items-center gap-2 my-[13px] mx-0 py-[11px] px-[13px] rounded-md text-[#27794f] bg-[#eaf5ee] text-xs dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                    {message}
                </div>
            )}
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border min-w-0">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                    <div>
                        <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                            СПИСОК ДОСТУПА
                        </div>
                        <h2>Зарегистрированные сотрудники</h2>
                        <p>
                            Пароли не отображаются. Сброс пароля назначает временный пароль, который
                            сотрудник затем может сменить в профиле.
                        </p>
                    </div>
                </div>
                {loading ? (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100">
                        <RefreshCw className="animate-spin" />
                        Загружаем пользователей…
                    </div>
                ) : users.length ? (
                    <div className="w-[100%] overflow-x-auto [border:1px_solid_#e9eae7] rounded-lg max-w-[100%] [-webkit-overflow-scrolling:touch] dark:border-night-border">
                        <table className="w-[100%] min-w-[760px] [border-collapse:collapse] text-left [&_th]:py-[13px] [&_th]:px-3.5 [&_th]:text-[#727b86] [&_th]:bg-[#f7f7f5] [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:whitespace-nowrap [&_td]:py-[13px] [&_td]:px-3.5 [&_td]:[border-top:1px_solid_#eeefec] [&_td]:text-[#555e69] [&_td]:text-xs [&_td]:align-middle [&_td_b]:block [&_td_b]:text-college-ink [&_td_b]:text-xs [&_td_b]:font-extrabold [&_td_small]:block [&_td_small]:mt-[3px] [&_td_small]:text-[#8a929b] [&_td_small]:text-[10px] [&_tbody_tr:hover]:bg-[#fcfcfa] min-w-[720px] dark:[&_th]:bg-[#2a3340] dark:[&_th]:text-[#c1c8d2] dark:[&_td]:text-[#c4cbd5] dark:[&_td]:border-[#38414e] dark:[&_td_b]:text-[#eef1f5] dark:[&_td_strong]:text-[#eef1f5] dark:[&_tbody_tr:hover]:bg-[#28313d]">
                            <thead>
                                <tr>
                                    <th>Сотрудник</th>
                                    <th>Должность / подразделение</th>
                                    <th>Базовая роль</th>
                                    <th>Полномочие</th>
                                    <th>Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => (
                                    <tr key={user.id}>
                                        <td>
                                            <b>{user.fullName}</b>
                                            <small>
                                                {user.email}
                                                {user.id === currentUserId ? ' · ваша запись' : ''}
                                            </small>
                                        </td>
                                        <td>
                                            <input
                                                className="w-[175px] min-w-[120px] h-[30px] mt-1.5 py-0 px-[7px] [border:1px_solid_#dedfdd] rounded-[5px] [font:inherit] text-[11px]"
                                                value={
                                                    positionChanges[user.id] ?? user.position ?? ''
                                                }
                                                onChange={(e) =>
                                                    setPositionChanges({
                                                        ...positionChanges,
                                                        [user.id]: e.target.value,
                                                    })
                                                }
                                                placeholder="Должность"
                                            />
                                            <input
                                                className="w-[175px] min-w-[120px] h-[30px] mt-1.5 py-0 px-[7px] [border:1px_solid_#dedfdd] rounded-[5px] [font:inherit] text-[11px]"
                                                value={
                                                    departmentChanges[user.id] ??
                                                    user.department ??
                                                    ''
                                                }
                                                onChange={(e) =>
                                                    setDepartmentChanges({
                                                        ...departmentChanges,
                                                        [user.id]: e.target.value,
                                                    })
                                                }
                                                placeholder="Кафедра / подразделение"
                                            />
                                        </td>
                                        <td>
                                            <select
                                                className="w-[100%] min-w-0 h-[41px] py-0 px-[11px] [border:1px_solid_#dedfdd] rounded-md outline-none bg-white text-college-ink [font:inherit] text-[13px] focus:border-[#9da5b0] focus:shadow-[0_0_0_3px_rgba(45,50,62,.06)] h-[34px] min-w-[165px] text-xs max-[650px]:min-w-[130px]"
                                                value={roleChanges[user.id] || user.role}
                                                onChange={(e) =>
                                                    setRoleChanges({
                                                        ...roleChanges,
                                                        [user.id]: e.target.value as Role,
                                                    })
                                                }
                                                disabled={
                                                    user.id === currentUserId &&
                                                    user.role === 'ADMIN'
                                                }>
                                                {roleOptions.map((item) => (
                                                    <option value={item.value} key={item.value}>
                                                        {item.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td>
                                            <label className="[&_input]:!w-4 [&_input]:!h-4 [&_input]:[flex:0_0_16px] [&_input]:mt-px [&_input]:mx-0 [&_input]:mb-0 [&_input]:[accent-color:#df793b] inline-flex items-center gap-[7px] text-[#626b76] text-[11px] whitespace-nowrap">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(permissionChanges[user.id])}
                                                    disabled={
                                                        (roleChanges[user.id] || user.role) !==
                                                        'TEACHER'
                                                    }
                                                    onChange={(e) =>
                                                        setPermissionChanges({
                                                            ...permissionChanges,
                                                            [user.id]: e.target.checked,
                                                        })
                                                    }
                                                />{' '}
                                                Заведующий
                                            </label>
                                        </td>
                                        <td className="whitespace-nowrap text-right [&_button]:w-[31px] [&_button]:h-[31px] [&_button]:ml-1.5 [&_button]:[border:1px_solid_#e6e7e4] [&_button]:rounded-md [&_button]:bg-white [&_button]:text-[#69727e] dark:[&_button]:bg-night-raised dark:[&_button]:text-night-muted dark:[&_button]:border-night-border [&_button]:cursor-pointer [&_button:hover]:text-college-blue [&_button:hover]:border-[#bdc9dc] [&_button:last-child:hover]:text-[#b94b45] [&_button:last-child:hover]:border-[#e6b9b5] [&_button:last-child:hover]:bg-[#fff9f8] [&_button:disabled]:opacity-35 [&_button:disabled]:cursor-not-allowed [&_button]:inline-flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-2 [&_button]:align-middle [&_button_svg]:[flex:0_0_auto] [&_button_svg]:block">
                                            <button
                                                title="Сохранить права"
                                                onClick={() => void saveUser(user)}>
                                                <ShieldCheck size={16} />
                                            </button>
                                            <button
                                                title="Сбросить пароль"
                                                onClick={() => void resetPassword(user)}>
                                                <KeyRound size={16} />
                                            </button>
                                            <button
                                                title="Удалить пользователя"
                                                disabled={user.id === currentUserId}
                                                onClick={() => void deleteUser(user)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100 [border:1px_dashed_#dedfdd] rounded-lg p-6 [&_>_svg]:text-[#9ba1a8] [&_.secondary]:mt-2 dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        Пользователей пока нет.
                    </div>
                )}
            </section>
        </section>
    );
}
