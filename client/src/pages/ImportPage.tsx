import { useState, type FormEvent } from 'react';
import { FileText, Plus, Trash2, AlertCircle, FileUp, CheckCircle2 } from 'lucide-react';
import { request, uploadFile, saveDocuments } from '../services/api';
import { getGroupCode } from '../app/groupCode';

async function downloadReports(body: string) {
    const { files } = await request<{ files: { name: string; data: string }[] }>(
        '/import/documents',
        { method: 'POST', body },
    );
    await saveDocuments(files);
}

type ImportKind = 'grades' | 'students' | 'practice' | 'gia';
type ImportRow = {
    fio: string;
    groupName?: string;
    grade?: number | null;
    practiceName?: string;
    hours?: number;
    attendanceRate?: number;
    admitted?: boolean;
    startedOnTime?: boolean;
    completed?: boolean;
    docsOnTime?: boolean;
    attended?: boolean;
    honors?: boolean;
    diplomaReceived?: boolean;
    examType?: string;
};
const kindMeta: Record<ImportKind, { title: string; description: string; confirm: string }> = {
    grades: {
        title: 'Импорт оценок',
        description:
            'Загрузите ведомость с ФИО и оценками. Перед сохранением проверьте дисциплину и каждую строку.',
        confirm: 'Подтвердить импорт оценок',
    },
    students: {
        title: 'Импорт студентов',
        description:
            'Загрузите список обучающихся. Система создаст карточки студентов и подставит специальность и кафедру для известных сокращений групп.',
        confirm: 'Добавить студентов',
    },
    practice: {
        title: 'Импорт практик',
        description:
            'Загрузите ведомость практики. Проверьте студентов, название практики, часы, посещаемость, допуск и завершение перед сохранением.',
        confirm: 'Импортировать практики',
    },
    gia: {
        title: 'Импорт результатов ГИА',
        description:
            'Загрузите ведомость ГИА. Проверьте ФИО, группу, оценку, допуск, участие и сведения о дипломе перед сохранением.',
        confirm: 'Импортировать результаты ГИА',
    },
};

export function ImportPage({
    year,
    kind,
    allowedKinds,
    onKindChange,
    onImported,
}: {
    year: string;
    kind: ImportKind;
    allowedKinds: ImportKind[];
    onKindChange: (kind: ImportKind) => void;
    onImported: () => void;
}) {
    const [file, setFile] = useState<File | null>(null);
    const [rows, setRows] = useState<ImportRow[]>([]);
    const [text, setText] = useState('');
    const [fileName, setFileName] = useState('');
    const [academicYear, setAcademicYear] = useState(year);
    const [discipline, setDiscipline] = useState('');
    const [groupName, setGroupName] = useState('');
    const [practiceName, setPracticeName] = useState('');
    const [practiceType, setPracticeType] = useState('Учебная');
    const [examType, setExamType] = useState('Демонстрационный экзамен');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [scanned, setScanned] = useState(false);

    async function preview(event: FormEvent) {
        event.preventDefault();
        if (!file) return;
        setBusy(true);
        setError('');
        setMessage('');
        setRows([]);
        setText('');
        try {
            const result = await uploadFile<{
                fileName: string;
                rows: ImportRow[];
                text: string;
                scanned: boolean;
            }>(`/import/preview?kind=${kind}`, file);
            setFileName(file.name || String(result.fileName || 'Документ'));
            setRows(result.rows || []);
            setText(result.text || '');
            setScanned(Boolean(result.scanned));
            setMessage(
                `Документ прочитан. Найдено строк-кандидатов: ${(result.rows || []).length}. Проверьте данные перед импортом.`,
            );
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    function updateRow(index: number, patch: Partial<ImportRow>) {
        setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    }

    function validRows() {
        return rows.filter(
            (row) =>
                row.fio.trim().length >= 4 &&
                (kind !== 'grades' || [2, 3, 4, 5].includes(Number(row.grade))) &&
                (kind !== 'practice' || Boolean(String(row.practiceName || practiceName).trim())),
        );
    }

    async function importData() {
        if (kind === 'grades' && !discipline.trim()) {
            setError('Укажите дисциплину перед импортом.');
            return;
        }
        if ((kind === 'grades' || kind === 'practice' || kind === 'gia') && !academicYear.trim()) {
            setError('Укажите учебный год.');
            return;
        }
        if (
            kind === 'practice' &&
            !practiceName.trim() &&
            !rows.some((row) => row.practiceName?.trim())
        ) {
            setError('Укажите название практики.');
            return;
        }
        if (kind === 'gia' && !examType.trim()) {
            setError('Укажите вид ГИА.');
            return;
        }
        const candidates = validRows();
        if (!candidates.length) {
            setError('Нет корректных строк для импорта. Проверьте ФИО и обязательные поля.');
            return;
        }
        const confirmText =
            kind === 'grades'
                ? `Будет добавлено ${candidates.length} оценок по дисциплине «${discipline}». Продолжить?`
                : kind === 'students'
                  ? `Будет создано или обновлено ${candidates.length} карточек студентов. Продолжить?`
                  : kind === 'practice'
                    ? `Будет добавлено ${candidates.length} записей по практике. Продолжить?`
                    : `Будет добавлено ${candidates.length} результатов ГИА. Продолжить?`;
        if (!window.confirm(confirmText)) return;
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const body = JSON.stringify({
                kind,
                academicYear,
                discipline: discipline.trim(),
                groupName: groupName.trim(),
                practiceName: practiceName.trim(),
                practiceType,
                examType,
                rows: candidates,
            });
            const result = await request<{ imported: number; message: string }>('/import/save', {
                method: 'POST',
                body,
            });
            setMessage(result.message);
            if (kind !== 'students') {
                try {
                    await downloadReports(body);
                } catch (err) {
                    setError(`Данные сохранены, но отчёты не созданы: ${(err as Error).message}`);
                }
            }
            setRows([]);
            setFile(null);
            setText('');
            setFileName('');
            onImported();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="grid gap-[17px]">
            <div className="flex items-start gap-3.5 py-[21px] px-[23px] [border:1px_solid_#e7e8e6] rounded-xl bg-white [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:m-0 [&_p]:text-[#707985] [&_p]:text-[13px] [&_p]:leading-[1.55] max-[650px]:p-[17px] max-[650px]:[&_h2]:text-lg min-w-0 [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:p-3.5 dark:bg-night-surface dark:border-night-border dark:text-night-text dark:[&_h2]:text-slate-100 dark:[&_p]:text-slate-300 w-[100%] items-center flex-wrap max-[600px]:items-start">
                <div className="w-10 h-10 [flex:0_0_40px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                    <FileUp size={22} />
                </div>
                <div className="[flex:1_1_260px] min-w-[220px] max-[600px]:[flex-basis:calc(100%_-_58px)]">
                    <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        ЗАГРУЗКА И ПРОВЕРКА
                    </div>
                    <h2>{kindMeta[kind].title}</h2>
                    <p>{kindMeta[kind].description}</p>
                </div>
                {allowedKinds.length > 1 && (
                    <label className="grid gap-1.5 min-w-[min(270px,100%)] text-[#69727e] text-[11px] font-bold [&_select]:min-h-10 [&_select]:py-0 [&_select]:px-3 [&_select]:[border:1px_solid_#dfe1e3] [&_select]:rounded-lg [&_select]:bg-white [&_select]:text-college-ink [&_select]:[font:inherit] [&_select]:text-xs dark:text-[#b5bfcb] dark:[&_select]:bg-[#1b222c] dark:[&_select]:text-[#e7ebf1] dark:[&_select]:border-[#46505e]">
                        Тип данных
                        <select
                            value={kind}
                            onChange={(event) => {
                                onKindChange(event.target.value as ImportKind);
                                setFile(null);
                                setRows([]);
                                setText('');
                                setFileName('');
                                setMessage('');
                                setError('');
                            }}>
                            {allowedKinds.map((value) => (
                                <option key={value} value={value}>
                                    {kindMeta[value].title}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border grid gap-[15px]">
                <form
                    className="grid [grid-template-columns:minmax(0,1fr)_auto] gap-[15px] items-stretch [&_>_.primary]:[align-self:center] [&_>_.primary]:min-h-[43px] max-[650px]:grid-cols-1 max-[650px]:[&_>_.primary]:w-[100%] dark:[&_input]:bg-[#1b222c] dark:[&_input]:text-[#e7ebf1] dark:[&_input]:border-[#46505e] dark:[&_select]:bg-[#1b222c] dark:[&_select]:text-[#e7ebf1] dark:[&_select]:border-[#46505e]"
                    onSubmit={preview}>
                    <label className="relative min-h-[125px] flex flex-col items-center justify-center gap-[7px] p-[18px] overflow-hidden [border:1px_dashed_#bfc4ca] rounded-lg bg-[#fafafa] text-[#626b76] text-center cursor-pointer [&_>_svg]:text-college-orange [&_b]:max-w-[100%] [&_b]:text-college-ink [&_b]:text-[13px] [&_b]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-[#858c95] [&_input]:absolute [&_input]:[inset:0] [&_input]:w-[100%] [&_input]:h-[100%] [&_input]:opacity-0 [&_input]:cursor-pointer dark:text-[#c2cad4] dark:bg-[#242d39] dark:border-[#4a5665] dark:[&_span]:text-[#aab4c0] dark:bg-[#1b2632] dark:border-slate-600 dark:text-night-muted dark:[&_b]:text-slate-100 dark:[&_span]:text-slate-400">
                        <FileUp size={25} />
                        <b>{file?.name || 'Выберите документ'}</b>
                        <span>PDF или DOCX · до 12 МБ</span>
                        <input
                            type="file"
                            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            onChange={(event) => {
                                setFile(event.target.files?.[0] || null);
                                setFileName('');
                                setRows([]);
                                setText('');
                                setMessage('');
                                setError('');
                            }}
                        />
                    </label>
                    <button
                        className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                        disabled={!file || busy}>
                        <FileText size={17} />
                        {busy ? 'Читаем документ…' : 'Распознать документ'}
                    </button>
                </form>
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
                {scanned && (
                    <div className="flex items-start gap-2.5 mt-5 p-[13px] rounded-lg bg-[#f5f5f2] text-[#777f89] [&_svg]:[flex:0_0_18px] [&_svg]:text-college-orange [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[1.55] dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:bg-night-raised dark:border-slate-600 dark:text-night-muted dark:[&_p]:text-slate-300">
                        <AlertCircle size={18} />
                        <p>
                            Похоже, это скан или изображение PDF. Извлечь текст не удалось. Для
                            таких документов понадобится OCR-распознавание; пока используйте
                            текстовый PDF или DOCX.
                        </p>
                    </div>
                )}
            </section>

            {fileName && (
                <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border grid gap-3.5 dark:[&_.module-top_p]:text-[#aab4c0]">
                    <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                        <div>
                            <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                                ПРЕДВАРИТЕЛЬНАЯ ПРОВЕРКА
                            </div>
                            <h2>{fileName}</h2>
                            <p>
                                Распознанные строки можно исправить вручную. Ничего ещё не сохранено
                                в базе.
                            </p>
                        </div>
                        <span className="[flex:0_0_auto] [align-self:flex-start] py-1.5 px-[9px] rounded-md bg-[#f4eee8] text-[#9d5a2c] text-[11px] font-extrabold dark:text-[#dce2e9]">
                            {rows.length} строк
                        </span>
                    </div>
                    <div className="pt-[3px] px-0 pb-1 max-[650px]:grid-cols-1 dark:[&_label]:text-[#c2cad4] grid grid-cols-3 gap-[13px] mb-[17px] [&_label]:min-w-0 [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#656e79] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:h-[42px] [&_input]:min-w-0 [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:text-[13px] [&_select]:w-[100%] [&_select]:h-[42px] [&_select]:min-w-0 [&_select]:py-0 [&_select]:px-3 [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:outline-none [&_select]:bg-white [&_select]:text-college-ink [&_select]:text-[13px] [&_input:focus]:border-[#a6adb7] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] [&_select:focus]:border-[#a6adb7] [&_select:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] max-[820px]:grid-cols-2 max-[540px]:grid-cols-1 max-[600px]:grid-cols-1 dark:[&_label]:text-slate-300">
                        {kind !== 'students' && (
                            <label>
                                Учебный год
                                <input
                                    value={academicYear}
                                    onChange={(event) => setAcademicYear(event.target.value)}
                                />
                            </label>
                        )}
                        {kind === 'grades' && (
                            <label>
                                Дисциплина
                                <input
                                    required
                                    value={discipline}
                                    onChange={(event) => setDiscipline(event.target.value)}
                                    placeholder="Например, Математика"
                                />
                            </label>
                        )}
                        {(kind === 'grades' ||
                            kind === 'students' ||
                            kind === 'practice' ||
                            kind === 'gia') && (
                            <label>
                                Группа по умолчанию
                                <input
                                    value={groupName}
                                    onChange={(event) => setGroupName(event.target.value)}
                                    placeholder="Если группа не указана в строках"
                                />
                            </label>
                        )}
                        {kind === 'practice' && (
                            <>
                                <label>
                                    Название практики
                                    <input
                                        value={practiceName}
                                        onChange={(event) => setPracticeName(event.target.value)}
                                        placeholder="Например, Производственная практика"
                                    />
                                </label>
                                <label>
                                    Вид практики
                                    <select
                                        value={practiceType}
                                        onChange={(event) => setPracticeType(event.target.value)}>
                                        <option>Учебная</option>
                                        <option>Производственная</option>
                                        <option>Преддипломная</option>
                                    </select>
                                </label>
                            </>
                        )}
                        {kind === 'gia' && (
                            <label>
                                Вид ГИА
                                <input
                                    value={examType}
                                    onChange={(event) => setExamType(event.target.value)}
                                />
                            </label>
                        )}
                    </div>
                    <div className="w-[100%] overflow-x-auto [border:1px_solid_#e9eae7] rounded-lg max-w-[100%] [-webkit-overflow-scrolling:touch] dark:border-night-border">
                        <table className="w-[100%] min-w-[760px] [border-collapse:collapse] text-left [&_th]:py-[13px] [&_th]:px-3.5 [&_th]:text-[#727b86] [&_th]:bg-[#f7f7f5] [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:whitespace-nowrap [&_td]:py-[13px] [&_td]:px-3.5 [&_td]:[border-top:1px_solid_#eeefec] [&_td]:text-[#555e69] [&_td]:text-xs [&_td]:align-middle [&_td_b]:block [&_td_b]:text-college-ink [&_td_b]:text-xs [&_td_b]:font-extrabold [&_td_small]:block [&_td_small]:mt-[3px] [&_td_small]:text-[#8a929b] [&_td_small]:text-[10px] [&_tbody_tr:hover]:bg-[#fcfcfa] min-w-[720px] dark:[&_th]:bg-[#2a3340] dark:[&_th]:text-[#c1c8d2] dark:[&_td]:text-[#c4cbd5] dark:[&_td]:border-[#38414e] dark:[&_td_b]:text-[#eef1f5] dark:[&_td_strong]:text-[#eef1f5] dark:[&_tbody_tr:hover]:bg-[#28313d] [&_input]:w-[100%] [&_input]:min-w-[130px] [&_input]:h-9 [&_input]:py-0 [&_input]:px-[9px] [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:bg-white [&_input]:text-college-ink [&_input]:[font:inherit] [&_input]:text-xs [&_select]:w-[100%] [&_select]:min-w-[130px] [&_select]:h-9 [&_select]:py-0 [&_select]:px-[9px] [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:bg-white [&_select]:text-college-ink [&_select]:[font:inherit] [&_select]:text-xs [&_td:first-child]:min-w-[260px] [&_input:not([type=checkbox])]:min-w-[90px] [&_input:not([type=checkbox])]:max-w-[220px] [&_select]:min-w-[90px] [&_select]:max-w-[220px] [&_input[type=checkbox]]:w-[17px] [&_input[type=checkbox]]:h-[17px] [&_input[type=checkbox]]:[accent-color:#df793b] [&_input[type=checkbox]]:align-middle dark:[&_td]:text-[#d3dae4] dark:[&_input]:bg-[#1b222c] dark:[&_input]:text-[#e7ebf1] dark:[&_input]:border-[#46505e] dark:[&_select]:bg-[#1b222c] dark:[&_select]:text-[#e7ebf1] dark:[&_select]:border-[#46505e] dark:[&_input[type=checkbox]]:[accent-color:#df935f]">
                            <thead>
                                <tr>
                                    <th>ФИО студента</th>
                                    <th>Группа</th>
                                    {kind === 'students' && (
                                        <>
                                            <th>Сокращение</th>
                                            <th>Специальность</th>
                                            <th>Кафедра</th>
                                        </>
                                    )}
                                    {kind === 'grades' && <th>Оценка</th>}
                                    {kind === 'practice' && (
                                        <>
                                            <th>Практика</th>
                                            <th>Часы</th>
                                            <th>Посещаемость %</th>
                                            <th>Допуск</th>
                                            <th>Начал вовремя</th>
                                            <th>Завершена</th>
                                            <th>Документы вовремя</th>
                                        </>
                                    )}
                                    {kind === 'gia' && (
                                        <>
                                            <th>Оценка</th>
                                            <th>Допуск</th>
                                            <th>Участие</th>
                                            <th>С отличием</th>
                                            <th>Диплом получен</th>
                                        </>
                                    )}
                                    <th>Действие</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row, index) => (
                                    <tr key={`${index}-${row.fio}`}>
                                        <td>
                                            <input
                                                aria-label="ФИО студента"
                                                value={row.fio}
                                                onChange={(event) =>
                                                    updateRow(index, { fio: event.target.value })
                                                }
                                            />
                                        </td>
                                        <td>
                                            <input
                                                aria-label="Группа"
                                                value={row.groupName || ''}
                                                placeholder={groupName || 'Группа'}
                                                onChange={(event) =>
                                                    updateRow(index, {
                                                        groupName: event.target.value,
                                                    })
                                                }
                                            />
                                        </td>
                                        {kind === 'students' &&
                                            (() => {
                                                const mapped = getGroupCode(
                                                    String(row.groupName || groupName || ''),
                                                );
                                                return (
                                                    <>
                                                        <td>{mapped.abbreviation || '—'}</td>
                                                        <td>
                                                            {mapped.matched ? (
                                                                <span className="grid min-w-[220px] gap-[3px] whitespace-normal leading-[1.35] [&_b]:text-[#687485] [&_b]:text-[10px] dark:[&_b]:text-[#c4cfdd]">
                                                                    <b>{mapped.code}</b>
                                                                    {mapped.specialty}
                                                                </span>
                                                            ) : (
                                                                'Не сопоставлена'
                                                            )}
                                                        </td>
                                                        <td>
                                                            {mapped.department || 'Не определена'}
                                                        </td>
                                                    </>
                                                );
                                            })()}
                                        {(kind === 'grades' || kind === 'gia') && (
                                            <td>
                                                <select
                                                    aria-label="Оценка"
                                                    value={row.grade ?? ''}
                                                    onChange={(event) =>
                                                        updateRow(index, {
                                                            grade: event.target.value
                                                                ? Number(event.target.value)
                                                                : null,
                                                        })
                                                    }>
                                                    <option value="">—</option>
                                                    {[2, 3, 4, 5].map((n) => (
                                                        <option key={n}>{n}</option>
                                                    ))}
                                                </select>
                                            </td>
                                        )}
                                        {kind === 'gia' && (
                                            <>
                                                <td>
                                                    <input
                                                        aria-label="Допущен к ГИА"
                                                        type="checkbox"
                                                        checked={row.admitted !== false}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                admitted: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Участвовал"
                                                        type="checkbox"
                                                        checked={row.attended !== false}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                attended: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Диплом с отличием"
                                                        type="checkbox"
                                                        checked={row.honors === true}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                honors: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Диплом получен"
                                                        type="checkbox"
                                                        checked={row.diplomaReceived !== false}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                diplomaReceived:
                                                                    event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                            </>
                                        )}
                                        {kind === 'practice' && (
                                            <>
                                                <td>
                                                    <input
                                                        aria-label="Название практики"
                                                        value={row.practiceName || ''}
                                                        placeholder={practiceName || 'Практика'}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                practiceName: event.target.value,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Часы"
                                                        type="number"
                                                        min="0"
                                                        value={row.hours ?? 0}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                hours: Number(event.target.value),
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Посещаемость, %"
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        value={row.attendanceRate ?? 0}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                attendanceRate: Math.max(
                                                                    0,
                                                                    Math.min(
                                                                        100,
                                                                        Number(event.target.value),
                                                                    ),
                                                                ),
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Допуск"
                                                        type="checkbox"
                                                        checked={row.admitted !== false}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                admitted: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Начал вовремя"
                                                        type="checkbox"
                                                        checked={row.startedOnTime !== false}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                startedOnTime: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Завершена"
                                                        type="checkbox"
                                                        checked={row.completed === true}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                completed: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        aria-label="Документы вовремя"
                                                        type="checkbox"
                                                        checked={row.docsOnTime === true}
                                                        onChange={(event) =>
                                                            updateRow(index, {
                                                                docsOnTime: event.target.checked,
                                                            })
                                                        }
                                                    />
                                                </td>
                                            </>
                                        )}
                                        <td>
                                            <button
                                                className="grid place-items-center w-8 h-8 border-0 rounded-md bg-[#f8eded] text-[#a74646] cursor-pointer hover:bg-[#f1dede] inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block"
                                                onClick={() =>
                                                    setRows((current) =>
                                                        current.filter((_, i) => i !== index),
                                                    )
                                                }
                                                type="button"
                                                title="Убрать строку">
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex justify-end gap-[9px] pt-1.5 max-[540px]:flex-col-reverse max-[540px]:[&_button]:w-[100%] max-[600px]:flex-col-reverse max-[600px]:[&_button]:w-[100%]">
                        <button
                            className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256]"
                            onClick={() =>
                                setRows((current) => [
                                    ...current,
                                    {
                                        fio: '',
                                        groupName: groupName,
                                        grade: kind === 'gia' ? null : 4,
                                        practiceName,
                                        hours: 0,
                                        attendanceRate: 0,
                                        admitted: true,
                                        startedOnTime: true,
                                        completed: false,
                                        attended: true,
                                        honors: false,
                                        diplomaReceived: true,
                                    },
                                ])
                            }
                            type="button">
                            <Plus size={16} />
                            Добавить строку
                        </button>
                        <button
                            className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                            disabled={busy || !rows.length}
                            onClick={() => void importData()}
                            type="button">
                            <CheckCircle2 size={16} />
                            {busy ? 'Сохраняем…' : kindMeta[kind].confirm}
                        </button>
                    </div>
                </section>
            )}
            {text && (
                <details className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border py-[15px] px-[18px] [&_summary]:text-[#4c5662] [&_summary]:text-[13px] [&_summary]:font-bold [&_summary]:cursor-pointer [&_pre]:max-h-[320px] [&_pre]:mt-3 [&_pre]:mx-0 [&_pre]:mb-0 [&_pre]:overflow-auto [&_pre]:whitespace-pre-wrap [&_pre]:text-[#606975] [&_pre]:[font:12px/1.6_Consolas,monospace] dark:text-[#d2d9e3] dark:[&_pre]:bg-[#171d26] dark:[&_pre]:text-[#d2d9e3] dark:[&_pre]:border-[#3b4552]">
                    <summary>Посмотреть извлечённый текст документа</summary>
                    <pre>{text}</pre>
                </details>
            )}
            <div className="flex items-start gap-2.5 mt-5 p-[13px] rounded-lg bg-[#f5f5f2] text-[#777f89] [&_svg]:[flex:0_0_18px] [&_svg]:text-college-orange [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[1.55] dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:bg-night-raised dark:border-slate-600 dark:text-night-muted dark:[&_p]:text-slate-300">
                <AlertCircle size={18} />
                <p>
                    Поддерживаются текстовые PDF и DOCX. Для студентов импортируются ФИО и группа, а
                    специальность и кафедра автоматически подставляются для известных сокращений.
                    Для практик проверяются часы, посещаемость, допуск и завершение; для ГИА —
                    оценка, допуск, участие и диплом. Сканированные документы требуют OCR.
                    Распознанные строки всегда можно проверить и исправить до импорта. Для
                    неизвестных сокращений групп специальность и кафедра не придумываются.
                </p>
            </div>
        </section>
    );
}
