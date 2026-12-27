import { useEffect, useState, type FormEvent } from 'react';
import { API_BASE, request } from '../services/api';
import type { Role } from '../app/types';

export function Auth({
    onLogin,
}: {
    onLogin: (token: string, name: string, role: Role, id: string) => void;
}) {
    const [initialized, setInitialized] = useState<boolean | null>(null);
    const resetToken = new URLSearchParams(window.location.search).get('reset') || '';
    const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(
        resetToken ? 'reset' : 'login',
    );
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [repeatPassword, setRepeatPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        fetch(`${API_BASE}/auth/setup-status`)
            .then((response) => response.json())
            .then((data) => {
                setInitialized(Boolean(data.initialized));
                if (!data.initialized) setMode('register');
            })
            .catch(() => {
                setInitialized(false);
                setError('Не удалось связаться с сервером. Проверьте, запущен ли backend.');
            });
    }, []);

    async function submit(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            if (!initialized && mode === 'register') {
                await request('/auth/register', {
                    method: 'POST',
                    body: JSON.stringify({ email, password, fullName }),
                });
                setInitialized(true);
                setMode('login');
                setPassword('');
                setMessage('Первый администратор создан. Теперь войдите в систему.');
            } else if (mode === 'forgot') {
                const result = await request<{ message: string }>('/auth/forgot-password', {
                    method: 'POST',
                    body: JSON.stringify({ email }),
                });
                setMessage(result.message);
            } else if (mode === 'reset') {
                if (password !== repeatPassword) throw new Error('Пароли не совпадают.');
                const result = await request<{ message: string }>('/auth/reset-password', {
                    method: 'POST',
                    body: JSON.stringify({ token: resetToken, newPassword: password }),
                });
                setMessage(result.message);
                setMode('login');
                setPassword('');
                setRepeatPassword('');
                window.history.replaceState({}, '', window.location.pathname);
            } else {
                const data = await request<{
                    token: string;
                    user: { id: string; fullName: string; email: string; role: Role };
                }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
                onLogin(
                    data.token,
                    data.user.fullName || data.user.email,
                    data.user.role,
                    data.user.id,
                );
            }
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    if (initialized === null)
        return (
            <div className="min-h-[100vh] grid place-items-center py-[26px] px-4 [background:radial-gradient(circle_at_15%_15%,_#e8e9e7,_transparent_37%),_#f4f4f2] dark:[background:radial-gradient(circle_at_15%_15%,_#273241,_transparent_37%),_#171d26] dark:[color-scheme:dark]">
                <div className="[&_input]:w-[100%] [&_input]:h-[42px] [&_input]:min-w-0 [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:text-[13px] dark:[&_input]:!bg-night-input dark:[&_input]:!text-night-text dark:[&_input]:!border-night-border [&_input:focus]:border-[#a6adb7] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] w-[min(455px,_100%)] p-8 grid gap-3.5 [border:1px_solid_#e4e5e1] rounded-xl bg-white shadow-[0_17px_55px_rgba(45,50,62,.08)] [&_.eyebrow]:text-center [&_.eyebrow]:text-[10px] [&_h1]:m-0 [&_h1]:text-center [&_h1]:text-college-ink [&_h1]:text-[26px] [&_p]:mt-[-4px] [&_p]:mx-0 [&_p]:mb-2 [&_p]:text-[#777f89] [&_p]:text-center [&_p]:text-[13px] [&_p]:leading-[1.55] [&_.primary]:w-[100%] [&_.primary]:mt-[3px] max-[540px]:py-[25px] max-[540px]:px-5 dark:bg-night-surface dark:border-night-border dark:shadow-none dark:text-night-text dark:[&_h1]:text-[#edf0f4] dark:[&_p]:text-[#a5afbb] min-h-[250px] [align-content:center] [justify-items:center] [&_p]:m-0">
                    <div className="w-[92px] h-[92px] mt-0 mx-auto mb-px rounded-full overflow-hidden bg-white [&_img]:w-[100%] [&_img]:h-[100%] [&_img]:object-contain">
                        <img
                            src="/college-emblem.png"
                            alt="Эмблема Калининградского бизнес-колледжа"
                        />
                    </div>
                    <p>Проверяем состояние системы…</p>
                </div>
            </div>
        );

    const title =
        mode === 'login'
            ? 'Вход в систему'
            : mode === 'register'
              ? 'Первичная настройка'
              : mode === 'forgot'
                ? 'Восстановление пароля'
                : 'Новый пароль';
    const description =
        mode === 'login'
            ? 'Система автоматизации аналитической отчётности учебного заведения.'
            : mode === 'register'
              ? 'Создайте первую учётную запись системного администратора. Она нужна для создания аккаунтов и настройки доступа, а не для выставления оценок.'
              : mode === 'forgot'
                ? 'Укажите рабочую почту. Если почтовое восстановление подключено, на неё придёт одноразовая ссылка.'
                : 'Ссылка действует 30 минут. Установите новый пароль не короче 8 символов.';

    return (
        <div className="min-h-[100vh] grid place-items-center py-[26px] px-4 [background:radial-gradient(circle_at_15%_15%,_#e8e9e7,_transparent_37%),_#f4f4f2] dark:[background:radial-gradient(circle_at_15%_15%,_#273241,_transparent_37%),_#171d26] dark:[color-scheme:dark]">
            <form
                className="[&_input]:w-[100%] [&_input]:h-[42px] [&_input]:min-w-0 [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:text-[13px] dark:[&_input]:!bg-night-input dark:[&_input]:!text-night-text dark:[&_input]:!border-night-border [&_input:focus]:border-[#a6adb7] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] w-[min(455px,_100%)] p-8 grid gap-3.5 [border:1px_solid_#e4e5e1] rounded-xl bg-white shadow-[0_17px_55px_rgba(45,50,62,.08)] [&_.eyebrow]:text-center [&_.eyebrow]:text-[10px] [&_h1]:m-0 [&_h1]:text-center [&_h1]:text-college-ink [&_h1]:text-[26px] [&_p]:mt-[-4px] [&_p]:mx-0 [&_p]:mb-2 [&_p]:text-[#777f89] [&_p]:text-center [&_p]:text-[13px] [&_p]:leading-[1.55] [&_.primary]:w-[100%] [&_.primary]:mt-[3px] max-[540px]:py-[25px] max-[540px]:px-5 dark:bg-night-surface dark:border-night-border dark:shadow-none dark:text-night-text dark:[&_h1]:text-[#edf0f4] dark:[&_p]:text-[#a5afbb] "
                onSubmit={submit}>
                <div className="w-[92px] h-[92px] mt-0 mx-auto mb-px rounded-full overflow-hidden bg-white [&_img]:w-[100%] [&_img]:h-[100%] [&_img]:object-contain">
                    <img src="/college-emblem.png" alt="Эмблема Калининградского бизнес-колледжа" />
                </div>
                <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] text-college-orange mb-2.5 flex justify-center">
                    КАЛИНИНГРАДСКИЙ БИЗНЕС-КОЛЛЕДЖ
                </div>
                <h1>{title}</h1>
                <p>{description}</p>
                {mode === 'register' && (
                    <input
                        required
                        minLength={2}
                        placeholder="ФИО системного администратора"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                    />
                )}
                {mode !== 'reset' && (
                    <input
                        type="email"
                        required
                        placeholder="Электронная почта"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                )}
                {(mode === 'login' || mode === 'register' || mode === 'reset') && (
                    <input
                        type="password"
                        required
                        minLength={8}
                        placeholder={
                            mode === 'reset' ? 'Новый пароль' : 'Пароль (не менее 8 символов)'
                        }
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                )}
                {mode === 'reset' && (
                    <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Повторите новый пароль"
                        value={repeatPassword}
                        onChange={(event) => setRepeatPassword(event.target.value)}
                    />
                )}
                {error && (
                    <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                        {error}
                    </div>
                )}
                {message && (
                    <div className="flex items-center gap-2 my-[13px] mx-0 py-[11px] px-[13px] rounded-md text-[#27794f] bg-[#eaf5ee] text-xs dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        {message}
                    </div>
                )}
                <button
                    className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                    disabled={busy || (mode === 'reset' && !resetToken)}>
                    {busy
                        ? 'Подождите…'
                        : mode === 'login'
                          ? 'Войти'
                          : mode === 'register'
                            ? 'Создать аккаунт администратора'
                            : mode === 'forgot'
                              ? 'Отправить ссылку'
                              : 'Сохранить новый пароль'}
                </button>
                {initialized && mode === 'login' && (
                    <button
                        className="block [justify-self:center] border-0 bg-transparent text-[#9d5a2c] [font:inherit] text-xs font-bold cursor-pointer hover:underline"
                        type="button"
                        onClick={() => {
                            setMode('forgot');
                            setError('');
                            setMessage('');
                        }}>
                        Забыли пароль?
                    </button>
                )}
                {mode !== 'login' && mode !== 'register' && (
                    <button
                        className="block [justify-self:center] border-0 bg-transparent text-[#9d5a2c] [font:inherit] text-xs font-bold cursor-pointer hover:underline"
                        type="button"
                        onClick={() => {
                            setMode('login');
                            setError('');
                            setMessage('');
                            window.history.replaceState({}, '', window.location.pathname);
                        }}>
                        Вернуться ко входу
                    </button>
                )}
                {initialized && mode === 'login' && (
                    <div className="py-2.5 px-3 rounded-md bg-[#f4f5f6] text-[#69727e] text-xs leading-normal text-center dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:bg-night-raised dark:border-slate-600 dark:text-night-muted">
                        Нужен доступ к системе? Обратитесь к администратору колледжа, чтобы он
                        создал вам учётную запись.
                    </div>
                )}
                {!initialized && mode === 'register' && (
                    <div className="pt-[9px] [border-top:1px_solid_#eeefec] text-[#959ba2] text-[11px] text-center dark:border-night-border dark:text-[#a5afbb]">
                        Первичная настройка доступна только до создания первого администратора.
                    </div>
                )}
                {initialized && (
                    <div className="pt-[9px] [border-top:1px_solid_#eeefec] text-[#959ba2] text-[11px] text-center dark:border-night-border dark:text-[#a5afbb]">
                        Внутренняя информационная система колледжа
                    </div>
                )}
            </form>
        </div>
    );
}
