import { useEffect, useState } from 'react';
import { CalendarDays, ChevronDown, FileText, AlertCircle } from 'lucide-react';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { Auth } from '../pages/AuthPage';
import { Dashboard } from '../pages/DashboardPage';
import { ModulePage } from '../pages/ModulePage';
import { ProfilePage } from '../pages/ProfilePage';
import { ImportPage } from '../pages/ImportPage';
import { UsersPage } from '../pages/UsersPage';
import { request } from '../services/api';
import type { Stats, Row, Role, Permission, UserProfile } from './types';
import { navigation, roleMeta, FALLBACK_YEAR } from './types';

export default function App() {
    const [token, setToken] = useState(localStorage.getItem('token') || '');
    const [userName, setUserName] = useState(localStorage.getItem('userName') || 'Пользователь');
    const [userRole, setUserRole] = useState<Role>(
        (localStorage.getItem('userRole') as Role) || 'TEACHER',
    );
    const [currentUserId, setCurrentUserId] = useState(localStorage.getItem('userId') || '');
    const [userEmail, setUserEmail] = useState('');
    const [userPosition, setUserPosition] = useState('');
    const [userDepartment, setUserDepartment] = useState('');
    const [userPermissions, setUserPermissions] = useState<Permission[]>([]);
    const [active, setActive] = useState('Обзор');
    const [year, setYear] = useState(FALLBACK_YEAR);
    const [stats, setStats] = useState<Stats | null>(null);
    const [years, setYears] = useState<string[]>([]);
    const [loadingStats, setLoadingStats] = useState(false);
    const [dashboardError, setDashboardError] = useState('');
    const [mobile, setMobile] = useState(false);
    const [theme, setTheme] = useState<'light' | 'dark'>(() =>
        localStorage.getItem('theme') === 'dark' ? 'dark' : 'light',
    );
    const [importKind, setImportKind] = useState<'grades' | 'students' | 'practice' | 'gia'>(() =>
        localStorage.getItem('userRole') === 'ANALYST' ? 'students' : 'grades',
    );
    const [refreshKey, setRefreshKey] = useState(0);
    const [userReady, setUserReady] = useState(!localStorage.getItem('token'));

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        const handleExpiredSession = () => {
            localStorage.removeItem('token');
            localStorage.removeItem('userName');
            setToken('');
            setUserRole('TEACHER');
            setCurrentUserId('');
            setUserEmail('');
            setUserPosition('');
            setUserDepartment('');
            setUserPermissions([]);
            localStorage.removeItem('userRole');
            localStorage.removeItem('userId');
            setStats(null);
            setYears([]);
            setDashboardError('Сессия истекла. Войдите в систему ещё раз.');
        };
        window.addEventListener('auth:expired', handleExpiredSession);
        return () => window.removeEventListener('auth:expired', handleExpiredSession);
    }, []);

    useEffect(() => {
        if (!token) {
            setUserReady(true);
            return;
        }
        setUserReady(false);
        request<{ user: UserProfile }>('/auth/me')
            .then(({ user }) => {
                setUserName(user.fullName || user.email);
                setUserRole(user.role);
                setCurrentUserId(user.id);
                setUserEmail(user.email);
                setUserPosition(user.position || '');
                setUserDepartment(user.department || '');
                setUserPermissions(user.permissions || []);
                localStorage.setItem('userName', user.fullName || user.email);
                localStorage.setItem('userRole', user.role);
                localStorage.setItem('userId', user.id);
            })
            .catch((error: Error) => setDashboardError(error.message))
            .finally(() => setUserReady(true));
    }, [token]);

    useEffect(() => {
        if (!token || !userReady) return;
        setLoadingStats(true);
        setDashboardError('');
        Promise.all([
            request<Stats>(`/analytics/summary?year=${encodeURIComponent(year)}`),
            request<Row[]>('/analytics/years'),
        ])
            .then(([summary, yearRows]) => {
                setStats(summary);
                setYears(yearRows.map((item) => item.academicYear).filter(Boolean));
            })
            .catch((error: Error) => setDashboardError(error.message))
            .finally(() => setLoadingStats(false));
    }, [token, userReady, year, refreshKey]);

    function login(nextToken: string, name: string, role: Role, id: string) {
        localStorage.setItem('token', nextToken);
        localStorage.setItem('userName', name);
        localStorage.setItem('userRole', role);
        localStorage.setItem('userId', id);
        setUserName(name);
        setUserRole(role);
        setCurrentUserId(id);
        setUserPermissions([]);
        setToken(nextToken);
        setActive('Обзор');
    }
    const roleLabel = roleMeta[userRole]?.label || 'Пользователь';
    const initials =
        userName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toLocaleUpperCase('ru-RU') || '')
            .join('') || 'П';

    const departmentHead = userPermissions.includes('department_head');
    const visibleNavigation = navigation.filter((item) =>
        roleMeta[userRole]?.pages.includes(item.label),
    );

    const availableImportKinds: Array<'grades' | 'students' | 'practice' | 'gia'> =
        userRole === 'ANALYST' || departmentHead
            ? ['students', 'grades', 'practice', 'gia']
            : userRole === 'TEACHER'
              ? ['students', 'grades', 'practice']
              : [];

    const canOpenReports = roleMeta[userRole]?.pages.includes('Формирование документов') ?? false;

    function openImport(kind: 'grades' | 'students' | 'practice' | 'gia') {
        setImportKind(kind);
        setActive('Импорт документов');
    }

    function closeImportAfterSave() {
        setRefreshKey((value) => value + 1);
    }

    function logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('userName');
        localStorage.removeItem('userRole');
        localStorage.removeItem('userId');
        setToken('');
        setUserReady(true);
        setUserRole('TEACHER');
        setCurrentUserId('');
        setUserEmail('');
        setUserPosition('');
        setUserDepartment('');
        setUserPermissions([]);
        setStats(null);
        setActive('Обзор');
    }

    if (!token) return <Auth onLogin={login} />;
    if (!userReady)
        return (
            <div className="grid min-h-screen place-items-center bg-college-canvas px-4 py-6 dark:bg-night-canvas">
                <div className="grid w-full max-w-[455px] justify-items-center gap-4 rounded-xl border border-college-border bg-white p-8 shadow-lg dark:border-night-border dark:bg-night-surface">
                    <img
                        className="h-[92px] w-[92px] rounded-full bg-white object-contain"
                        src="/college-emblem.png"
                        alt="Эмблема колледжа"
                    />
                    <p className="m-0 text-sm text-slate-500 dark:text-night-muted">
                        Проверяем учётную запись…
                    </p>
                </div>
            </div>
        );

    return (
        <div className="min-h-screen min-w-[320px] bg-college-canvas font-sans text-college-ink dark:bg-night-canvas dark:text-night-text dark:[color-scheme:dark] dark:[&_input]:bg-night-input dark:[&_input]:text-night-text dark:[&_input]:border-night-border dark:[&_input:disabled]:!bg-night-raised dark:[&_input:disabled]:!text-night-muted dark:[&_select]:bg-night-input dark:[&_select]:text-night-text dark:[&_select]:border-night-border dark:[&_select:disabled]:!bg-night-raised dark:[&_select:disabled]:!text-night-muted dark:[&_textarea]:bg-night-input dark:[&_textarea]:text-night-text dark:[&_textarea]:border-night-border dark:[&_textarea:disabled]:!bg-night-raised dark:[&_textarea:disabled]:!text-night-muted dark:[&_label]:text-night-muted">
            <Sidebar
                items={visibleNavigation}
                active={active}
                mobile={mobile}
                userName={userName}
                roleLabel={roleLabel}
                initials={initials}
                onNavigate={(name) => {
                    setActive(name);
                    if (name === 'Импорт документов' && !availableImportKinds.includes(importKind))
                        setImportKind(availableImportKinds[0] || 'grades');
                    setMobile(false);
                }}
                onClose={() => setMobile(false)}
                onProfile={() => {
                    setActive('Личный кабинет');
                    setMobile(false);
                }}
                onLogout={logout}
            />
            <main className="ml-[276px] min-h-screen min-w-0 w-[calc(100%_-_276px)] bg-college-canvas dark:bg-night-canvas max-[820px]:ml-0 max-[820px]:w-full">
                <Topbar
                    active={active}
                    roleLabel={roleLabel}
                    initials={initials}
                    onOpenMenu={() => setMobile(true)}
                    onProfile={() => setActive('Личный кабинет')}
                    onLogout={logout}
                    theme={theme}
                    onToggleTheme={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
                />
                <section className="mx-auto min-w-0 w-full max-w-[1500px] px-10 pb-4 pt-[34px] max-[1200px]:px-6 max-[1200px]:pt-7 max-[820px]:px-4 max-[820px]:pt-6 max-[600px]:px-3 max-[600px]:pt-4 dark:bg-night-canvas">
                    <div className="flex items-end justify-between gap-6 mb-[33px] [&_h1]:text-[clamp(26px,_2.4vw,_33px)] [&_h1]:leading-tight [&_h1]:tracking-[-.8px] [&_h1]:mt-0 [&_h1]:mx-0 [&_h1]:mb-[9px] [&_h1]:text-college-ink [&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed max-[820px]:items-start max-[820px]:flex-col max-[820px]:gap-[15px] max-[820px]:mb-[25px] [&_>_div:first-child]:min-w-0 [&_h1]:[overflow-wrap:anywhere] max-[820px]:gap-[13px] max-[820px]:mb-[22px] max-[600px]:[&_h1]:text-[25px] max-[600px]:[&_p]:text-xs dark:[&_p]:text-night-muted dark:[&_h1]:text-night-text">
                        <div>
                            <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] text-college-orange mb-2.5">
                                КАЛИНИНГРАДСКИЙ БИЗНЕС-КОЛЛЕДЖ
                            </div>
                            <h1>{active === 'Обзор' ? 'Общая аналитика' : active}</h1>
                            <p>
                                Учёт образовательных результатов и подготовка официальной
                                отчётности.
                            </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 max-[820px]:w-[100%] max-[820px]:flex-wrap max-[820px]:[&_.primary]:[flex:1] max-[820px]:[&_.primary]:[flex:1_1_180px]">
                            <label className="h-[43px] py-0 px-3 flex items-center gap-[9px] [border:1px_solid_#dedfdd] rounded-lg bg-white text-[#68717d] [&_select]:min-w-[102px] [&_select]:appearance-none [&_select]:border-0 [&_select]:[outline:0] [&_select]:bg-transparent [&_select]:text-college-ink [&_select]:text-[13px] [&_select]:font-bold [&_select]:cursor-pointer max-[820px]:[flex:1] max-[820px]:[flex:1_1_150px] max-[820px]:min-w-0 dark:bg-night-input dark:text-night-text dark:border-night-border dark:[&_select]:bg-transparent dark:[&_select]:text-night-text">
                                <CalendarDays size={17} />
                                <select
                                    value={year}
                                    onChange={(event) => setYear(event.target.value)}>
                                    {Array.from(new Set([FALLBACK_YEAR, ...years]))
                                        .sort()
                                        .reverse()
                                        .map((item) => (
                                            <option key={item}>{item}</option>
                                        ))}
                                </select>
                                <ChevronDown size={15} />
                            </label>
                            {canOpenReports && (
                                <button
                                    className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                                    onClick={() => setActive('Формирование документов')}>
                                    <FileText size={17} /> Сформировать отчёт
                                </button>
                            )}
                        </div>
                    </div>

                    {dashboardError && (
                        <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                            <AlertCircle size={18} /> Не удалось загрузить показатели:{' '}
                            {dashboardError}. Проверьте подключение к серверу и базе данных.
                        </div>
                    )}
                    {active === 'Обзор' ? (
                        <Dashboard
                            stats={stats}
                            loading={loadingStats}
                            onNavigate={(name) => setActive(name)}
                            role={userRole}
                        />
                    ) : active === 'Личный кабинет' ? (
                        <ProfilePage
                            profile={{
                                id: currentUserId,
                                email: userEmail,
                                fullName: userName,
                                role: userRole,
                                position: userPosition,
                                department: userDepartment,
                                permissions: userPermissions,
                            }}
                            onUpdated={(profile) => {
                                setUserName(profile.fullName);
                                setUserPosition(profile.position);
                                setUserDepartment(profile.department);
                            }}
                        />
                    ) : active === 'Импорт документов' ? (
                        <ImportPage
                            year={year}
                            kind={importKind}
                            allowedKinds={availableImportKinds}
                            onKindChange={setImportKind}
                            onImported={closeImportAfterSave}
                        />
                    ) : active === 'Пользователи и роли' ? (
                        <UsersPage currentUserId={currentUserId} />
                    ) : (
                        <ModulePage
                            key={`${active}-${year}`}
                            name={active}
                            year={year}
                            role={userRole}
                            isDepartmentHead={departmentHead}
                            userDepartment={userDepartment}
                            onImport={openImport}
                            onChanged={() => setRefreshKey((value) => value + 1)}
                        />
                    )}
                    <footer className="flex items-center justify-center gap-2 pt-7 pb-2 text-[11px] text-slate-400 max-[540px]:flex-wrap max-[540px]:text-center max-[540px]:text-[10px]">
                        <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-college-orange" />{' '}
                        Система автоматизации аналитической отчётности{' '}
                        <span className="py-0 px-[3px] text-[#c3c6c9]">•</span> Калининградский
                        бизнес-колледж
                    </footer>
                </section>
            </main>
        </div>
    );
}
