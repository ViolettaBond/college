import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { gradeBadgeClass, statusBadgeClass } from '../app/uiClasses';
import { FileText, FileUp, Plus, RefreshCw, Search, Pencil, Trash2, X } from 'lucide-react';
import { request } from '../services/api';
import type { Role, Row } from '../app/types';
import { DocumentsPage, YearsPage } from './ReportsPage';
import { StudentProfilePage } from './StudentProfilePage';
import { getGroupCode } from '../app/groupCode';

export function ModulePage({
    name,
    year,
    role,
    isDepartmentHead,
    userDepartment,
    onImport,
    onChanged,
}: {
    name: string;
    year: string;
    role: Role;
    isDepartmentHead: boolean;
    userDepartment: string;
    onImport: (kind: 'grades' | 'students' | 'practice' | 'gia') => void;
    onChanged: () => void;
}) {
    const [rows, setRows] = useState<Row[]>([]);
    const [busy, setBusy] = useState(true);
    const [message, setMessage] = useState('');
    const [query, setQuery] = useState('');
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<Row | null>(null);
    const [reload, setReload] = useState(0);
    const [studentProfileId, setStudentProfileId] = useState('');

    const kind = name.includes('Оценки')
        ? 'grades'
        : name === 'Практики'
          ? 'practice'
          : name === 'ГИА'
            ? 'gia'
            : name === 'Студенты'
              ? 'students'
              : name.includes('Аналитика')
                ? 'years'
                : 'documents';
    const endpoint =
        kind === 'grades'
            ? '/grades'
            : kind === 'practice'
              ? '/practices'
              : kind === 'gia'
                ? '/gia'
                : kind === 'students'
                  ? '/students'
                  : '/analytics/years';
    const filteredRows = useMemo(() => {
        const search = query.trim().toLocaleLowerCase('ru');
        if (!search) return rows;
        return rows.filter((row) => JSON.stringify(row).toLocaleLowerCase('ru').includes(search));
    }, [rows, query]);

    async function loadRows() {
        setBusy(true);
        setMessage('');
        try {
            const suffix =
                kind === 'students' || kind === 'years' ? '' : `?year=${encodeURIComponent(year)}`;
            setRows(await request<Row[]>(`${endpoint}${suffix}`));
        } catch (error) {
            setMessage((error as Error).message);
        } finally {
            setBusy(false);
        }
    }
    useEffect(() => {
        if (kind !== 'documents') void loadRows();
    }, [kind, year, reload]);

    async function deleteRow(row: Row) {
        const label =
            row.student?.fio ||
            row.fio ||
            row.discipline ||
            row.practiceName ||
            row.examType ||
            'эту запись';
        const warning =
            kind === 'students'
                ? ' Вместе со студентом будут удалены связанные оценки, практики и результаты ГИА.'
                : '';
        if (!window.confirm(`Удалить запись «${label}»? Это действие нельзя отменить.${warning}`))
            return;
        try {
            await request<void>(`${endpoint}/${row.id}`, { method: 'DELETE' });
            setMessage('Запись удалена.');
            setReload((value) => value + 1);
            onChanged();
        } catch (error) {
            setMessage((error as Error).message);
        }
    }

    function saved() {
        setAdding(false);
        setEditing(null);
        setMessage('Изменения сохранены.');
        setReload((value) => value + 1);
        onChanged();
    }

    if (kind === 'documents') return <DocumentsPage year={year} />;
    if (kind === 'years') return <YearsPage />;
    if (studentProfileId)
        return (
            <StudentProfilePage
                studentId={studentProfileId}
                onBack={() => setStudentProfileId('')}
                onChanged={() => {
                    setReload((value) => value + 1);
                    onChanged();
                }}
                canMarkAttendance={role === 'TEACHER' || role === 'ANALYST'}
            />
        );

    const moduleDescriptions: Record<string, string> = {
        grades: 'Результаты промежуточной аттестации и текущего контроля по дисциплинам.',
        practice:
            'Сведения о допуске, прохождении и результатах учебной и производственной практики.',
        gia: 'Допуск к государственной итоговой аттестации, участие и итоговые результаты.',
        students: 'Справочник обучающихся, используемый во всех разделах аналитической системы.',
    };
    const canManage =
        kind === 'grades'
            ? role === 'TEACHER'
            : kind === 'students'
              ? ['ANALYST', 'TEACHER'].includes(role)
              : kind === 'practice'
                ? role === 'TEACHER' || role === 'ANALYST'
                : kind === 'gia'
                  ? role === 'ANALYST' || (role === 'TEACHER' && isDepartmentHead)
                  : false;
    const canDelete =
        kind === 'grades'
            ? role === 'TEACHER'
            : kind === 'students'
              ? role === 'ANALYST'
              : kind === 'practice'
                ? role === 'TEACHER' || role === 'ANALYST'
                : kind === 'gia'
                  ? role === 'ANALYST' || (role === 'TEACHER' && isDepartmentHead)
                  : false;
    const canImport =
        (kind === 'grades' && role === 'TEACHER') ||
        (kind === 'students' && (role === 'ANALYST' || role === 'TEACHER')) ||
        (kind === 'practice' && (role === 'ANALYST' || role === 'TEACHER')) ||
        (kind === 'gia' && (role === 'ANALYST' || (role === 'TEACHER' && isDepartmentHead)));
    const titles: Record<string, string> = {
        grades: 'Журнал оценок',
        practice: 'Реестр практик',
        gia: 'Результаты государственной итоговой аттестации',
        students: 'Справочник студентов',
    };

    return (
        <div className="grid gap-4 min-w-0">
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                    <div>
                        <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                            УЧЁТ И ВВОД ДАННЫХ
                        </div>
                        <h2>{titles[kind]}</h2>
                        <p>{moduleDescriptions[kind]}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {canImport && (
                            <button
                                className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256]"
                                onClick={() =>
                                    onImport(kind as 'grades' | 'students' | 'practice' | 'gia')
                                }>
                                <FileUp size={16} />
                                {kind === 'grades'
                                    ? 'Импорт ведомости'
                                    : kind === 'students'
                                      ? 'Импорт списка'
                                      : kind === 'practice'
                                        ? 'Импорт практики'
                                        : 'Импорт ГИА'}
                            </button>
                        )}
                        {canManage && (
                            <button
                                className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                                onClick={() => {
                                    setEditing(null);
                                    setAdding(!adding);
                                }}>
                                <Plus size={17} />{' '}
                                {kind === 'grades'
                                    ? 'Оценка'
                                    : kind === 'practice'
                                      ? 'Практика'
                                      : kind === 'gia'
                                        ? 'Результат'
                                        : 'Студент'}
                            </button>
                        )}
                    </div>
                </div>
                {message && (
                    <div
                        className={
                            message.includes('сохранены') || message.includes('удалена')
                                ? 'flex items-center gap-2 my-[13px] mx-0 py-[11px] px-[13px] rounded-md text-[#27794f] bg-[#eaf5ee] text-xs dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]'
                                : 'flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal'
                        }>
                        {message}
                    </div>
                )}
                {(adding || editing) && (
                    <EntryForm
                        key={`${kind}-${editing?.id || 'new'}`}
                        kind={kind}
                        year={year}
                        role={role}
                        isDepartmentHead={isDepartmentHead}
                        userDepartment={userDepartment}
                        initial={editing}
                        onCancel={() => {
                            setAdding(false);
                            setEditing(null);
                        }}
                        onSaved={saved}
                        onError={setMessage}
                    />
                )}
                <div className="min-h-[68px] flex items-center gap-[11px] max-[540px]:items-stretch max-[540px]:flex-wrap max-[540px]:py-[13px] max-[540px]:px-0 max-[600px]:items-stretch max-[600px]:flex-wrap max-[600px]:gap-2 dark:text-[#a5afbb]">
                    <div className="[flex:1] text-[#7d858e] text-xs [&_b]:text-college-ink max-[540px]:[flex:1_0_100%] max-[600px]:[flex:1_0_100%] dark:text-[#a5afbb] dark:[&_b]:text-night-text">
                        Записей: <b>{rows.length}</b>
                        <span> • </span>Показано: <b>{filteredRows.length}</b>
                    </div>
                    <label className="min-w-[220px] h-[38px] flex items-center gap-2 py-0 px-2.5 [border:1px_solid_#e1e2df] rounded-md text-[#8a9199] [&_input]:w-[100%] [&_input]:border-0 [&_input]:[outline:0] [&_input]:bg-transparent [&_input]:text-college-ink [&_input]:text-xs max-[540px]:[flex:1] max-[540px]:min-w-0 max-[600px]:[flex:1_1_auto] max-[600px]:min-w-0 dark:bg-night-input dark:text-night-text dark:border-night-border dark:[&_input]:text-[#e7ebf1] dark:bg-night-input dark:border-slate-600 dark:text-night-muted dark:[&_input]:bg-transparent dark:[&_input]:text-slate-100">
                        <Search size={16} />
                        <input
                            placeholder="Поиск по таблице"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </label>
                    <button
                        className="w-[38px] h-[38px] grid place-items-center [border:1px_solid_#e1e2df] rounded-md bg-white text-[#69727e] cursor-pointer hover:text-college-orange hover:border-[#d9b398] inline-flex items-center justify-center [&_svg]:[flex:0_0_auto] [&_svg]:block max-[600px]:[flex:0_0_40px] dark:bg-night-input dark:text-night-text dark:border-night-border"
                        onClick={() => setReload((value) => value + 1)}
                        title="Обновить список">
                        <RefreshCw size={16} />
                    </button>
                </div>
                {busy ? (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100">
                        <RefreshCw className="animate-spin" size={22} />
                        Загружаем записи…
                    </div>
                ) : filteredRows.length ? (
                    <DataTable
                        kind={kind}
                        rows={filteredRows}
                        canEdit={canManage}
                        canDelete={canDelete}
                        onEdit={(row) => {
                            setEditing(row);
                            setAdding(false);
                        }}
                        onDelete={deleteRow}
                        onOpenStudent={(id) => setStudentProfileId(id)}
                    />
                ) : (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100 [border:1px_dashed_#dedfdd] rounded-lg p-6 [&_>_svg]:text-[#9ba1a8] [&_.secondary]:mt-2 dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        <FileText size={29} />
                        <b>{query ? 'Ничего не найдено' : 'В этом разделе пока нет записей'}</b>
                        <span>
                            {query
                                ? 'Измените поисковый запрос.'
                                : 'Добавьте исходные сведения. После сохранения они появятся здесь и будут учитываться в аналитике.'}
                        </span>
                        {!query && canManage && (
                            <button
                                className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256]"
                                onClick={() => setAdding(true)}>
                                <Plus size={16} /> Добавить
                            </button>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}

function DataTable({
    kind,
    rows,
    canEdit,
    canDelete,
    onEdit,
    onDelete,
    onOpenStudent,
}: {
    kind: string;
    rows: Row[];
    canEdit: boolean;
    canDelete: boolean;
    onEdit: (row: Row) => void;
    onDelete: (row: Row) => void;
    onOpenStudent: (id: string) => void;
}) {
    let headers: { title: string; value: (row: Row) => ReactNode }[] = [];
    if (kind === 'grades')
        headers = [
            {
                title: 'Студент',
                value: (r) => (
                    <>
                        <button
                            type="button"
                            className="inline-flex items-center justify-center p-0 border-0 bg-transparent text-[#2d548c] [font:inherit] font-extrabold text-left cursor-pointer hover:text-college-orange hover:underline dark:text-[#a9c8f3]"
                            onClick={() => r.student?.id && onOpenStudent(r.student.id)}>
                            {r.student?.fio || '—'}
                        </button>
                        <small>{r.student?.groupName || 'Группа не указана'}</small>
                    </>
                ),
            },
            { title: 'Дисциплина', value: (r) => r.discipline },
            { title: 'Учебный год', value: (r) => r.academicYear },
            { title: 'Семестр', value: (r) => r.semester || '—' },
            { title: 'Преподаватель', value: (r) => r.teacherName || '—' },
            {
                title: 'Оценка',
                value: (r) => <span className={gradeBadgeClass(r.grade)}>{r.grade}</span>,
            },
        ];
    if (kind === 'practice')
        headers = [
            {
                title: 'Студент',
                value: (r) => (
                    <>
                        <button
                            type="button"
                            className="inline-flex items-center justify-center p-0 border-0 bg-transparent text-[#2d548c] [font:inherit] font-extrabold text-left cursor-pointer hover:text-college-orange hover:underline dark:text-[#a9c8f3]"
                            onClick={() => r.student?.id && onOpenStudent(r.student.id)}>
                            {r.student?.fio || '—'}
                        </button>
                        <small>{r.student?.groupName || 'Группа не указана'}</small>
                    </>
                ),
            },
            {
                title: 'Практика',
                value: (r) => (
                    <>
                        <b>{r.practiceName}</b>
                        <small>{r.practiceType}</small>
                    </>
                ),
            },
            { title: 'База практики', value: (r) => r.base || '—' },
            {
                title: 'Допуск',
                value: (r) => <Status value={r.admitted} yes="Допущен" no="Не допущен" />,
            },
            {
                title: 'Завершение',
                value: (r) => <Status value={r.completed} yes="Завершена" no="Не завершена" />,
            },
            { title: 'Посещаемость', value: (r) => `${r.attendanceRate ?? 0}%` },
        ];
    if (kind === 'gia')
        headers = [
            {
                title: 'Студент',
                value: (r) => (
                    <>
                        <button
                            type="button"
                            className="inline-flex items-center justify-center p-0 border-0 bg-transparent text-[#2d548c] [font:inherit] font-extrabold text-left cursor-pointer hover:text-college-orange hover:underline dark:text-[#a9c8f3]"
                            onClick={() => r.student?.id && onOpenStudent(r.student.id)}>
                            {r.student?.fio || '—'}
                        </button>
                        <small>{r.student?.groupName || 'Группа не указана'}</small>
                    </>
                ),
            },
            { title: 'Вид испытания', value: (r) => r.examType },
            {
                title: 'Допуск',
                value: (r) => <Status value={r.admitted} yes="Допущен" no="Не допущен" />,
            },
            {
                title: 'Участие',
                value: (r) => <Status value={r.attended} yes="Участвовал" no="Не участвовал" />,
            },
            {
                title: 'Оценка',
                value: (r) =>
                    r.grade ? <span className={gradeBadgeClass(r.grade)}>{r.grade}</span> : '—',
            },
            {
                title: 'Диплом с отличием',
                value: (r) => <Status value={r.honors} yes="Да" no="Нет" />,
            },
        ];
    if (kind === 'students')
        headers = [
            {
                title: 'ФИО студента',
                value: (r) => (
                    <button
                        type="button"
                        className="inline-flex items-center justify-center p-0 border-0 bg-transparent text-[#2d548c] [font:inherit] font-extrabold text-left cursor-pointer hover:text-college-orange hover:underline dark:text-[#a9c8f3]"
                        onClick={() => onOpenStudent(r.id)}>
                        {r.fio}
                    </button>
                ),
            },
            { title: 'Группа', value: (r) => r.groupName || '—' },
            {
                title: 'Сокращение',
                value: (r) => getGroupCode(String(r.groupName || '')).abbreviation || '—',
            },
            {
                title: 'Специальность',
                value: (r) => {
                    const detected = getGroupCode(String(r.groupName || ''));
                    const saved = meaningful(r.specialty);
                    const name =
                        saved || (detected.matched ? detected.specialty : 'Не сопоставлено');
                    return (
                        <span className="grid gap-[3px] min-w-[180px] leading-[1.35] [&_b]:text-[#67717e] [&_b]:text-[10px] [&_b]:font-extrabold [&_b]:tracking-[.3px] [&_span]:text-[#424957] [&_span]:text-xs [&_span]:whitespace-normal dark:[&_b]:text-[#aeb9c6] dark:[&_span]:text-[#e3e8ef]">
                            {detected.code && <b>{detected.code}</b>}
                            <span>{name}</span>
                        </span>
                    );
                },
            },
            { title: 'Профиль', value: (r) => meaningful(r.profile) || '—' },
            {
                title: 'Кафедра',
                value: (r) =>
                    meaningful(r.department) ||
                    getGroupCode(String(r.groupName || '')).department ||
                    'Пока не сопоставлена',
            },
            { title: 'Добавлен', value: (r) => formatDate(r.createdAt) },
        ];
    return (
        <div className="w-[100%] overflow-x-auto [border:1px_solid_#e9eae7] rounded-lg max-w-[100%] [-webkit-overflow-scrolling:touch] dark:border-night-border">
            <table className="w-[100%] min-w-[760px] [border-collapse:collapse] text-left [&_th]:py-[13px] [&_th]:px-3.5 [&_th]:text-[#727b86] [&_th]:bg-[#f7f7f5] [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:whitespace-nowrap [&_td]:py-[13px] [&_td]:px-3.5 [&_td]:[border-top:1px_solid_#eeefec] [&_td]:text-[#555e69] [&_td]:text-xs [&_td]:align-middle [&_td_b]:block [&_td_b]:text-college-ink [&_td_b]:text-xs [&_td_b]:font-extrabold [&_td_small]:block [&_td_small]:mt-[3px] [&_td_small]:text-[#8a929b] [&_td_small]:text-[10px] [&_tbody_tr:hover]:bg-[#fcfcfa] min-w-[720px] dark:[&_th]:bg-[#2a3340] dark:[&_th]:text-[#c1c8d2] dark:[&_td]:text-[#c4cbd5] dark:[&_td]:border-[#38414e] dark:[&_td_b]:text-[#eef1f5] dark:[&_td_strong]:text-[#eef1f5] dark:[&_tbody_tr:hover]:bg-[#28313d]">
                <thead>
                    <tr>
                        {headers.map((header) => (
                            <th key={header.title}>{header.title}</th>
                        ))}
                        {(canEdit || canDelete) && <th className="text-right">Действия</th>}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.id}>
                            {headers.map((header) => (
                                <td key={header.title}>{header.value(row)}</td>
                            ))}
                            {(canEdit || canDelete) && (
                                <td className="whitespace-nowrap text-right [&_button]:w-[31px] [&_button]:h-[31px] [&_button]:ml-1.5 [&_button]:[border:1px_solid_#e6e7e4] [&_button]:rounded-md [&_button]:bg-white [&_button]:text-[#69727e] dark:[&_button]:bg-night-raised dark:[&_button]:text-night-muted dark:[&_button]:border-night-border [&_button]:cursor-pointer [&_button:hover]:text-college-blue [&_button:hover]:border-[#bdc9dc] [&_button:last-child:hover]:text-[#b94b45] [&_button:last-child:hover]:border-[#e6b9b5] [&_button:last-child:hover]:bg-[#fff9f8] [&_button:disabled]:opacity-35 [&_button:disabled]:cursor-not-allowed [&_button]:inline-flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-2 [&_button]:align-middle [&_button_svg]:[flex:0_0_auto] [&_button_svg]:block">
                                    {canEdit && (
                                        <button title="Редактировать" onClick={() => onEdit(row)}>
                                            <Pencil size={16} />
                                        </button>
                                    )}
                                    {canDelete && (
                                        <button title="Удалить" onClick={() => onDelete(row)}>
                                            <Trash2 size={16} />
                                        </button>
                                    )}
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
function Status({ value, yes, no }: { value: boolean; yes: string; no: string }) {
    return (
        <span className={statusBadgeClass(value)}>
            <i />
            {value ? yes : no}
        </span>
    );
}
function meaningful(value: unknown) {
    const text = String(value ?? '').trim();
    const normalized = text.toLocaleLowerCase('ru');
    return text &&
        !['—', '-', 'нет', 'не указано', 'не определено', 'не заполнено'].includes(normalized)
        ? text
        : '';
}
function formatDate(value?: string) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ru-RU');
}

const practiceBooleanLabels: Record<string, string> = {
    admitted: 'Допущен к практике',
    startedOnTime: 'Начал практику вовремя',
    completed: 'Практика завершена',
    docsOnTime: 'Документация сдана вовремя',
};
const giaBooleanLabels: Record<string, string> = {
    admitted: 'Допущен к ГИА',
    attended: 'Участвовал в ГИА',
    honors: 'Диплом с отличием',
    diplomaReceived: 'Диплом получен',
};

function EntryForm({
    kind,
    year,
    role,
    isDepartmentHead,
    userDepartment,
    initial,
    onCancel,
    onSaved,
    onError,
}: {
    kind: string;
    year: string;
    role: Role;
    isDepartmentHead: boolean;
    userDepartment: string;
    initial: Row | null;
    onCancel: () => void;
    onSaved: () => void;
    onError: (message: string) => void;
}) {
    const isEdit = Boolean(initial);
    const initialValues = useMemo(() => {
        const student = initial?.student || initial || {};
        return {
            fio: student.fio || '',
            groupName: student.groupName || '',
            specialty:
                meaningful(student.specialty) ||
                getGroupCode(String(student.groupName || '')).specialty ||
                '',
            profile: meaningful(student.profile) || '',
            department:
                meaningful(student.department) ||
                getGroupCode(String(student.groupName || '')).department ||
                (role === 'TEACHER' ? userDepartment : ''),
            academicYear: initial?.academicYear || year,
            semester: initial?.semester || '',
            discipline: initial?.discipline || '',
            teacherName: initial?.teacherName || '',
            assessmentDate: initial?.assessmentDate?.slice?.(0, 10) || '',
            grade: initial?.grade ?? 4,
            practiceType: initial?.practiceType || 'Учебная',
            practiceName: initial?.practiceName || '',
            professionalModule: initial?.professionalModule || '',
            hours: initial?.hours ?? 0,
            startDate: initial?.startDate?.slice?.(0, 10) || '',
            endDate: initial?.endDate?.slice?.(0, 10) || '',
            base: initial?.base || '',
            admitted: initial?.admitted ?? true,
            startedOnTime: initial?.startedOnTime ?? true,
            completed: initial?.completed ?? false,
            attendanceRate: initial?.attendanceRate ?? 100,
            workCompletion: initial?.workCompletion || 'Полностью',
            documentationQuality: initial?.documentationQuality || 'Среднее',
            docsOnTime: initial?.docsOnTime ?? false,
            supervisorGrade: initial?.supervisorGrade ?? '',
            okLevel: initial?.okLevel || 'средний',
            pkLevel: initial?.pkLevel || 'средний',
            supervisor: initial?.supervisor || '',
            laborDiscipline: initial?.laborDiscipline || 'Соблюдены',
            safetyCompliance: initial?.safetyCompliance || 'Соблюдены',
            examType: initial?.examType || 'Демонстрационный экзамен',
            examDate: initial?.examDate?.slice?.(0, 10) || '',
            attended: initial?.attended ?? true,
            honors: initial?.honors ?? false,
            diplomaReceived: initial?.diplomaReceived ?? true,
        };
    }, [initial, year, role, userDepartment]);
    const [values, setValues] = useState<Row>(initialValues);
    const [busy, setBusy] = useState(false);
    const [studentOptions, setStudentOptions] = useState<Row[]>([]);
    const [selectedStudentId, setSelectedStudentId] = useState(String(initial?.student?.id || ''));
    const isGrade = kind === 'grades';
    const isPractice = kind === 'practice';
    const isGia = kind === 'gia';
    const isStudent = kind === 'students';

    useEffect(() => {
        if (!['grades', 'practice', 'gia', 'students'].includes(kind)) return;
        request<Row[]>('/students')
            .then(setStudentOptions)
            .catch(() => setStudentOptions([]));
    }, [kind]);

    const canChooseExistingStudent =
        ['grades', 'practice', 'gia'].includes(kind) &&
        (!isEdit || role !== 'TEACHER' || isDepartmentHead);
    const selectedStudent = studentOptions.find((student) => student.id === selectedStudentId);
    const useSelectedStudent =
        Boolean(selectedStudentId) && ['grades', 'practice', 'gia'].includes(kind);
    const baseFields: {
        key: string;
        label: string;
        type?: string;
        required?: boolean;
        options?: string[];
        min?: number;
        max?: number;
        disabled?: boolean;
    }[] =
        (role === 'TEACHER' && isEdit && !isDepartmentHead && !isStudent) || useSelectedStudent
            ? []
            : [
                  { key: 'fio', label: 'ФИО студента', required: true },
                  { key: 'groupName', label: 'Учебная группа' },
              ];
    const detectedGroup = getGroupCode(String(values.groupName || ''));
    const fields = [...baseFields];
    if (isGrade)
        fields.push(
            { key: 'academicYear', label: 'Учебный год', required: true },
            { key: 'semester', label: 'Семестр' },
            { key: 'discipline', label: 'Дисциплина', required: true },
            { key: 'teacherName', label: 'Преподаватель' },
            { key: 'assessmentDate', label: 'Дата выставления', type: 'date' },
            { key: 'grade', label: 'Оценка (2–5)', type: 'number', required: true, min: 2, max: 5 },
        );
    if (isPractice)
        fields.push(
            { key: 'academicYear', label: 'Учебный год', required: true },
            { key: 'practiceName', label: 'Название практики', required: true },
            {
                key: 'practiceType',
                label: 'Вид практики',
                type: 'select',
                options: ['Учебная', 'Производственная', 'Преддипломная'],
            },
            { key: 'professionalModule', label: 'Профессиональный модуль' },
            { key: 'base', label: 'База практики' },
            { key: 'supervisor', label: 'Руководитель практики' },
            { key: 'startDate', label: 'Дата начала', type: 'date' },
            { key: 'endDate', label: 'Дата окончания', type: 'date' },
            { key: 'hours', label: 'Количество часов', type: 'number', min: 0 },
            { key: 'attendanceRate', label: 'Посещаемость, %', type: 'number', min: 0, max: 100 },
            {
                key: 'workCompletion',
                label: 'Выполнение работы',
                type: 'select',
                options: ['Полностью', 'Частично', 'Не выполнено'],
            },
            {
                key: 'documentationQuality',
                label: 'Качество документации',
                type: 'select',
                options: ['Высокое', 'Среднее', 'Низкое'],
            },
            {
                key: 'supervisorGrade',
                label: 'Оценка руководителя',
                type: 'number',
                min: 2,
                max: 5,
            },
            {
                key: 'okLevel',
                label: 'Уровень ОК',
                type: 'select',
                options: ['высокий', 'средний', 'низкий'],
            },
            {
                key: 'pkLevel',
                label: 'Уровень ПК',
                type: 'select',
                options: ['высокий', 'средний', 'низкий'],
            },
            {
                key: 'laborDiscipline',
                label: 'Трудовая дисциплина',
                type: 'select',
                options: ['Соблюдены', 'Есть замечания', 'Нарушены'],
            },
            {
                key: 'safetyCompliance',
                label: 'Техника безопасности',
                type: 'select',
                options: ['Соблюдены', 'Есть замечания', 'Нарушены'],
            },
        );
    if (isGia)
        fields.push(
            { key: 'academicYear', label: 'Учебный год', required: true },
            { key: 'examType', label: 'Вид испытания', required: true },
            { key: 'examDate', label: 'Дата ГИА', type: 'date' },
            { key: 'grade', label: 'Оценка (2–5)', type: 'number', min: 2, max: 5 },
        );
    if (isStudent)
        fields.push(
            {
                key: 'specialty',
                label: 'Специальность',
                disabled: Boolean(detectedGroup.specialty),
            },
            {
                key: 'department',
                label: 'Кафедра / подразделение',
                disabled: role === 'TEACHER' || Boolean(detectedGroup.department),
            },
        );

    const knownGroups = Array.from(
        new Set(
            studentOptions.map((student) => String(student.groupName || '').trim()).filter(Boolean),
        ),
    ).sort();

    function updateField(key: string, value: any) {
        setValues((current) => {
            if (key !== 'groupName') return { ...current, [key]: value };
            const previous = getGroupCode(String(current.groupName || ''));
            const next = getGroupCode(String(value));
            const currentSpecialty = meaningful(current.specialty);
            const currentDepartment = meaningful(current.department);
            const specialty =
                next.specialty || (currentSpecialty === previous.specialty ? '' : currentSpecialty);
            const department =
                next.department ||
                (currentDepartment === previous.department
                    ? role === 'TEACHER'
                        ? userDepartment
                        : ''
                    : currentDepartment);
            return { ...current, groupName: String(value), specialty, department };
        });
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        try {
            const path = isStudent
                ? '/students'
                : isGrade
                  ? '/grades'
                  : isPractice
                    ? '/practices'
                    : '/gia';
            const body: Row = { ...values };
            if (isGia && (body.grade === '' || body.grade === null)) body.grade = null;
            if (isPractice && body.supervisorGrade === '') delete body.supervisorGrade;
            const url = isEdit ? `${path}/${initial!.id}` : path;
            await request(url, { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(body) });
            onSaved();
        } catch (error) {
            onError((error as Error).message);
        } finally {
            setBusy(false);
        }
    }

    function renderField(field: {
        key: string;
        label: string;
        type?: string;
        required?: boolean;
        options?: string[];
        min?: number;
        max?: number;
        disabled?: boolean;
    }) {
        if (field.type === 'select')
            return (
                <label key={field.key}>
                    {field.label}
                    <select
                        required={field.required}
                        disabled={field.disabled}
                        value={values[field.key] ?? ''}
                        onChange={(event) => updateField(field.key, event.target.value)}>
                        {field.options?.map((option) => (
                            <option key={option}>{option}</option>
                        ))}
                    </select>
                </label>
            );
        return (
            <label key={field.key}>
                {field.label}
                <input
                    list={field.key === 'groupName' ? 'known-student-groups' : undefined}
                    required={field.required}
                    disabled={field.disabled}
                    type={field.type || 'text'}
                    min={field.min}
                    max={field.max}
                    step={field.type === 'number' ? 'any' : undefined}
                    value={values[field.key] ?? ''}
                    onChange={(event) =>
                        updateField(
                            field.key,
                            field.type === 'number'
                                ? event.target.value === ''
                                    ? ''
                                    : Number(event.target.value)
                                : event.target.value,
                        )
                    }
                />
            </label>
        );
    }

    return (
        <form
            className="mt-[18px] mx-0 mb-3 p-5 [border:1px_solid_#e5e6e2] rounded-lg bg-[#fafaf8] dark:[&_input]:bg-[#1b222c] dark:[&_input]:text-[#e7ebf1] dark:[&_input]:border-[#46505e] dark:[&_select]:bg-[#1b222c] dark:[&_select]:text-[#e7ebf1] dark:[&_select]:border-[#46505e] dark:[&_textarea]:bg-[#1b222c] dark:[&_textarea]:text-[#e7ebf1] dark:[&_textarea]:border-[#46505e] dark:[&_label]:text-[#c2cad4] dark:bg-[#1d2733] dark:border-night-border dark:text-night-text"
            onSubmit={submit}>
            <div className="flex items-start justify-between mb-[18px] [&_h3]:mt-1.5 [&_h3]:mx-0 [&_h3]:mb-0 [&_h3]:text-[17px] [&_h3]:text-college-ink dark:[&_h3]:text-[#edf0f4]">
                <div>
                    <span className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        {isEdit ? 'ИЗМЕНЕНИЕ ДАННЫХ' : 'НОВАЯ ЗАПИСЬ'}
                    </span>
                    <h3>
                        {isEdit
                            ? 'Редактирование записи'
                            : isStudent
                              ? 'Добавить студента'
                              : 'Внести исходные сведения'}
                    </h3>
                </div>
                <button
                    type="button"
                    className="w-8 h-8 border-0 rounded-md bg-transparent text-[#777f89] cursor-pointer hover:bg-[#eee] inline-flex items-center justify-center [&_svg]:[flex:0_0_auto] [&_svg]:block"
                    onClick={onCancel}
                    title="Закрыть">
                    <X size={18} />
                </button>
            </div>
            {role === 'TEACHER' && isEdit && !isDepartmentHead && !isStudent && (
                <div className="py-2.5 px-3 rounded-md bg-[#f4f5f6] text-[#69727e] text-xs leading-normal text-center dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:bg-night-raised dark:border-slate-600 dark:text-night-muted">
                    Преподаватель может менять параметры собственной оценки или записи по практике.
                    Данные студента в этом окне не изменяются.
                </div>
            )}
            {canChooseExistingStudent && (
                <label className="grid gap-[7px] mt-0 mx-0 mb-3.5 text-[#626b76] text-xs font-bold [&_select]:w-[100%] [&_select]:min-h-[42px] [&_select]:py-0 [&_select]:px-3 [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:bg-white [&_select]:text-college-ink [&_select]:[font:inherit] [&_small]:text-[#858c95] [&_small]:text-[11px] [&_small]:font-medium dark:[&_select]:bg-[#1b222c] dark:[&_select]:text-[#e7ebf1] dark:[&_select]:border-[#46505e] dark:text-[#e6ebf2] dark:[&_small]:text-[#aab4c0]">
                    Выбрать существующего студента
                    <select
                        value={selectedStudentId}
                        onChange={(event) => {
                            const id = event.target.value;
                            setSelectedStudentId(id);
                            const student = studentOptions.find((item) => item.id === id);
                            if (student)
                                setValues((current) => ({
                                    ...current,
                                    fio: student.fio,
                                    groupName: student.groupName || '',
                                    specialty:
                                        student.specialty ||
                                        getGroupCode(String(student.groupName || '')).specialty ||
                                        '',
                                    profile: student.profile || '',
                                    department:
                                        student.department ||
                                        getGroupCode(String(student.groupName || '')).department ||
                                        (role === 'TEACHER' ? userDepartment : ''),
                                }));
                            else
                                setValues((current) => ({
                                    ...current,
                                    fio: '',
                                    groupName: '',
                                    specialty: '',
                                    profile: '',
                                    department: '',
                                }));
                        }}>
                        <option value="">Ввести ФИО и группу вручную</option>
                        {studentOptions.map((student) => (
                            <option value={student.id} key={student.id}>
                                {student.fio}
                                {student.groupName ? ` · ${student.groupName}` : ''}
                            </option>
                        ))}
                    </select>
                    <small>При выборе карточки ФИО и группа заполняются автоматически.</small>
                </label>
            )}
            <div className="grid grid-cols-3 gap-[13px] mb-[17px] [&_label]:min-w-0 [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#656e79] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:h-[42px] [&_input]:min-w-0 [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:text-[13px] [&_select]:w-[100%] [&_select]:h-[42px] [&_select]:min-w-0 [&_select]:py-0 [&_select]:px-3 [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:outline-none [&_select]:bg-white [&_select]:text-college-ink [&_select]:text-[13px] [&_input:focus]:border-[#a6adb7] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] [&_select:focus]:border-[#a6adb7] [&_select:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] max-[820px]:grid-cols-2 max-[540px]:grid-cols-1 max-[600px]:grid-cols-1 dark:[&_label]:text-slate-300">
                {fields.map(renderField)}
            </div>
            {fields.some((field) => field.key === 'groupName') && (
                <>
                    <datalist id="known-student-groups">
                        {knownGroups.map((group) => (
                            <option key={group} value={group} />
                        ))}
                    </datalist>
                    {detectedGroup.abbreviation && (
                        <div className="grid gap-[3px] mt-[-4px] mx-0 mb-3 py-2.5 px-3 [border:1px_solid_#e6e8eb] rounded-lg bg-[#f7f8f9] text-[#596270] text-xs [&_b]:text-college-ink [&_b]:text-xs [&_span]:leading-[1.45] dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:[&_b]:text-[#e6ebf2]">
                            <b>Сокращение группы: {detectedGroup.abbreviation}</b>
                            {detectedGroup.specialty ? (
                                <span>
                                    {detectedGroup.code} · {detectedGroup.specialty}
                                    {detectedGroup.department
                                        ? ` · ${detectedGroup.department}`
                                        : ''}
                                </span>
                            ) : (
                                <span>
                                    Сокращение распознано, но точное название специальности пока не
                                    сопоставлено. Группу можно сохранить.
                                </span>
                            )}
                        </div>
                    )}
                </>
            )}
            {useSelectedStudent && selectedStudent && (
                <div className="grid gap-[3px] mt-[-4px] mx-0 mb-3 py-2.5 px-3 [border:1px_solid_#e6e8eb] rounded-lg bg-[#f7f8f9] text-[#596270] text-xs [&_b]:text-college-ink [&_b]:text-xs [&_span]:leading-[1.45] dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:[&_b]:text-[#e6ebf2]">
                    <b>Выбран студент: {selectedStudent.fio}</b>
                    <span>
                        Группа: {selectedStudent.groupName || 'не указана'}
                        {getGroupCode(String(selectedStudent.groupName || '')).abbreviation
                            ? ` · ${getGroupCode(String(selectedStudent.groupName || '')).abbreviation}`
                            : ''}
                    </span>
                </div>
            )}
            {isStudent && (
                <details className="mt-2 mx-0 mb-3.5 py-3 px-3.5 [border:1px_solid_#e5e7e9] rounded-lg bg-white [&_summary]:text-[#596270] [&_summary]:text-xs [&_summary]:font-bold [&_summary]:cursor-pointer [&_.form-grid]:mt-3 dark:bg-night-surface dark:border-night-border dark:shadow-none dark:[&_summary]:text-[#e6ebf2] dark:bg-night-surface dark:border-night-border dark:text-night-text">
                    <summary>Профиль подготовки (если известен)</summary>
                    <div className="grid grid-cols-3 gap-[13px] mb-[17px] [&_label]:min-w-0 [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#656e79] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:h-[42px] [&_input]:min-w-0 [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:text-[13px] [&_select]:w-[100%] [&_select]:h-[42px] [&_select]:min-w-0 [&_select]:py-0 [&_select]:px-3 [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:outline-none [&_select]:bg-white [&_select]:text-college-ink [&_select]:text-[13px] [&_input:focus]:border-[#a6adb7] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] [&_select:focus]:border-[#a6adb7] [&_select:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] max-[820px]:grid-cols-2 max-[540px]:grid-cols-1 max-[600px]:grid-cols-1 dark:[&_label]:text-slate-300">
                        <label>
                            Профиль подготовки
                            <input
                                value={values.profile}
                                onChange={(event) => updateField('profile', event.target.value)}
                                placeholder="Можно заполнить позже"
                            />
                        </label>
                    </div>
                </details>
            )}
            {(isPractice || isGia) && (
                <div className="flex flex-wrap gap-[13px_20px] pt-1.5 px-0 pb-4">
                    {Object.entries(isPractice ? practiceBooleanLabels : giaBooleanLabels).map(
                        ([key, label]) => (
                            <label
                                className="flex items-center gap-2 text-[#626b76] text-xs font-semibold [&_input]:w-4 [&_input]:h-4 [&_input]:[accent-color:#df793b]"
                                key={key}>
                                <input
                                    type="checkbox"
                                    checked={Boolean(values[key])}
                                    onChange={(event) => updateField(key, event.target.checked)}
                                />
                                <span>{label}</span>
                            </label>
                        ),
                    )}
                </div>
            )}
            <div className="flex justify-end gap-[9px] pt-1.5 max-[540px]:flex-col-reverse max-[540px]:[&_button]:w-[100%] max-[600px]:flex-col-reverse max-[600px]:[&_button]:w-[100%]">
                <button
                    type="button"
                    className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256]"
                    onClick={onCancel}>
                    Отмена
                </button>
                <button
                    className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                    disabled={busy}>
                    {busy ? 'Сохранение…' : isEdit ? 'Сохранить изменения' : 'Сохранить запись'}
                </button>
            </div>
        </form>
    );
}
