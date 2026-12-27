import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { gradeBadgeClass, statusBadgeClass } from '../app/uiClasses';
import {
    ArrowLeft,
    CalendarDays,
    Clock3,
    GraduationCap,
    ClipboardCheck,
    RefreshCw,
    Plus,
    CheckCircle2,
} from 'lucide-react';
import { request } from '../services/api';
import type { Row } from '../app/types';
import { getGroupCode } from '../app/groupCode';

type StudentDetail = Row & {
    summary: {
        averageGrade: number;
        gradesCount: number;
        attendedHours: number;
        missedHours: number;
        plannedHours: number;
        attendanceRate: number;
    };
    attendance: Row[];
};

export function StudentProfilePage({
    studentId,
    onBack,
    onChanged,
    canMarkAttendance,
}: {
    studentId: string;
    onBack: () => void;
    onChanged: () => void;
    canMarkAttendance: boolean;
}) {
    const [student, setStudent] = useState<StudentDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().slice(0, 10));
    const [subject, setSubject] = useState('');
    const [hours, setHours] = useState(2);
    const [present, setPresent] = useState(true);
    const [note, setNote] = useState('');
    const [showAttendanceForm, setShowAttendanceForm] = useState(false);

    const loadStudent = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setStudent(await request<StudentDetail>(`/students/${studentId}`));
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }, [studentId]);

    useEffect(() => {
        void loadStudent();
    }, [loadStudent]);

    async function addAttendance(event: FormEvent) {
        event.preventDefault();
        setSaving(true);
        setError('');
        try {
            await request(`/students/${studentId}/attendance`, {
                method: 'POST',
                body: JSON.stringify({ attendanceDate, subject, hours, present, note }),
            });
            setSubject('');
            setHours(2);
            setPresent(true);
            setNote('');
            setShowAttendanceForm(false);
            await loadStudent();
            onChanged();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSaving(false);
        }
    }

    if (loading)
        return (
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border flex items-center justify-center gap-2.5 min-h-[220px] text-[#7c858e]">
                <RefreshCw className="animate-spin" />
                Загружаем карточку студента…
            </section>
        );
    if (!student)
        return (
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border">
                <button
                    className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256]"
                    onClick={onBack}>
                    <ArrowLeft size={16} />К списку
                </button>
                <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                    {error || 'Карточка студента не найдена.'}
                </div>
            </section>
        );

    const summary = student.summary;
    const groupInfo = getGroupCode(String(student.groupName || ''));
    const specialtyName = meaningful(student.specialty) || groupInfo.specialty;
    const departmentName =
        meaningful(student.department) ||
        groupInfo.department ||
        'Подразделение пока не сопоставлено';
    return (
        <section className="grid gap-4 min-w-0">
            <button
                className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256] [justify-self:start]"
                onClick={onBack}>
                <ArrowLeft size={16} />К списку студентов
            </button>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border flex items-center gap-[18px] p-[22px] max-[650px]:items-start max-[650px]:p-[17px]">
                <div className="w-[58px] h-[58px] [flex:0_0_58px] grid place-items-center rounded-xl bg-[#edf0f4] text-[#2d548c] max-[650px]:w-[46px] max-[650px]:h-[46px] max-[650px]:[flex-basis:46px] dark:bg-[#303b4a] dark:text-[#d5e5fb]">
                    <GraduationCap size={27} />
                </div>
                <div className="min-w-0 [&_h2]:mt-[3px] [&_h2]:mx-0 [&_h2]:mb-1.5 [&_h2]:text-college-ink [&_h2]:text-[clamp(20px,_2.4vw,_26px)] [&_p]:mt-0 [&_p]:mx-0 [&_p]:mb-1 [&_p]:text-[#65707b] [&_p]:text-[13px] [&_p]:leading-normal [&_small]:text-[#9299a1] [&_small]:text-[11px] dark:[&_h2]:text-night-text dark:[&_p]:text-[#aab4c0] dark:[&_small]:text-[#aab4c0]">
                    <span className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        ЛИЧНАЯ КАРТОЧКА ОБУЧАЮЩЕГОСЯ
                    </span>
                    <h2>{student.fio}</h2>
                    <p>
                        {[
                            student.groupName,
                            groupInfo.abbreviation ? `Сокращение: ${groupInfo.abbreviation}` : '',
                            specialtyName,
                            meaningful(student.profile),
                        ]
                            .filter(Boolean)
                            .join(' · ') || 'Группа и направление не указаны'}
                    </p>
                    <small>{departmentName}</small>
                </div>
            </section>
            <div className="grid grid-cols-3 gap-[13px] max-[900px]:grid-cols-3">
                <div className="min-w-0 py-[17px] px-[18px] [border:1px_solid_#e8e8e5] rounded-lg bg-white [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_span]:text-[#717a84] [&_span]:text-xs [&_span]:font-bold [&_span_svg]:text-college-orange [&_b]:block [&_b]:mt-[9px] [&_b]:mx-0 [&_b]:mb-[3px] [&_b]:text-college-ink [&_b]:text-[27px] [&_b]:tracking-[-.5px] [&_small]:text-[#8a929b] [&_small]:text-[11px] max-[650px]:py-3.5 max-[650px]:px-[15px] max-[650px]:[&_b]:text-2xl dark:bg-night-surface dark:border-night-border dark:shadow-none dark:[&_b]:text-night-text dark:[&_span]:text-[#aab4c0] dark:[&_small]:text-[#aab4c0] dark:bg-night-surface dark:border-night-border dark:[&_b]:text-slate-100 dark:[&_span]:text-slate-300">
                    <span>
                        <GraduationCap size={17} />
                        Средний балл
                    </span>
                    <b>{summary.averageGrade ? summary.averageGrade.toFixed(2) : '—'}</b>
                    <small>По {summary.gradesCount} оценкам</small>
                </div>
                <div className="min-w-0 py-[17px] px-[18px] [border:1px_solid_#e8e8e5] rounded-lg bg-white [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_span]:text-[#717a84] [&_span]:text-xs [&_span]:font-bold [&_span_svg]:text-college-orange [&_b]:block [&_b]:mt-[9px] [&_b]:mx-0 [&_b]:mb-[3px] [&_b]:text-college-ink [&_b]:text-[27px] [&_b]:tracking-[-.5px] [&_small]:text-[#8a929b] [&_small]:text-[11px] max-[650px]:py-3.5 max-[650px]:px-[15px] max-[650px]:[&_b]:text-2xl dark:bg-night-surface dark:border-night-border dark:shadow-none dark:[&_b]:text-night-text dark:[&_span]:text-[#aab4c0] dark:[&_small]:text-[#aab4c0] dark:bg-night-surface dark:border-night-border dark:[&_b]:text-slate-100 dark:[&_span]:text-slate-300">
                    <span>
                        <Clock3 size={17} />
                        Посещено часов
                    </span>
                    <b>{summary.attendedHours}</b>
                    <small>Пропущено: {summary.missedHours}</small>
                </div>
                <div className="min-w-0 py-[17px] px-[18px] [border:1px_solid_#e8e8e5] rounded-lg bg-white [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_span]:text-[#717a84] [&_span]:text-xs [&_span]:font-bold [&_span_svg]:text-college-orange [&_b]:block [&_b]:mt-[9px] [&_b]:mx-0 [&_b]:mb-[3px] [&_b]:text-college-ink [&_b]:text-[27px] [&_b]:tracking-[-.5px] [&_small]:text-[#8a929b] [&_small]:text-[11px] max-[650px]:py-3.5 max-[650px]:px-[15px] max-[650px]:[&_b]:text-2xl dark:bg-night-surface dark:border-night-border dark:shadow-none dark:[&_b]:text-night-text dark:[&_span]:text-[#aab4c0] dark:[&_small]:text-[#aab4c0] dark:bg-night-surface dark:border-night-border dark:[&_b]:text-slate-100 dark:[&_span]:text-slate-300">
                    <span>
                        <ClipboardCheck size={17} />
                        Посещаемость
                    </span>
                    <b>{summary.plannedHours ? `${summary.attendanceRate}%` : '—'}</b>
                    <small>Учтено часов: {summary.plannedHours}</small>
                </div>
            </div>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border grid gap-3.5 max-[650px]:[&_.module-top]:flex-wrap">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                    <div>
                        <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                            ЖУРНАЛ ПОСЕЩАЕМОСТИ
                        </div>
                        <h2>Учёт часов</h2>
                        <p>
                            {canMarkAttendance
                                ? 'Отмечайте посещённые и пропущенные часы по дисциплинам.'
                                : 'Просмотр посещённых и пропущенных часов по дисциплинам.'}
                        </p>
                    </div>
                    {canMarkAttendance && (
                        <button
                            className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72] min-h-[38px] py-0 px-3 whitespace-nowrap max-[650px]:w-[100%]"
                            onClick={() => setShowAttendanceForm((value) => !value)}>
                            <Plus size={16} />
                            {showAttendanceForm ? 'Закрыть' : 'Отметить часы'}
                        </button>
                    )}
                </div>
                {error && (
                    <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                        {error}
                    </div>
                )}
                {canMarkAttendance && showAttendanceForm && (
                    <form
                        className="mt-[18px] mx-0 mb-3 p-5 [border:1px_solid_#e5e6e2] rounded-lg bg-[#fafaf8] dark:[&_input]:bg-[#1b222c] dark:[&_input]:text-[#e7ebf1] dark:[&_input]:border-[#46505e] dark:[&_select]:bg-[#1b222c] dark:[&_select]:text-[#e7ebf1] dark:[&_select]:border-[#46505e] dark:[&_textarea]:bg-[#1b222c] dark:[&_textarea]:text-[#e7ebf1] dark:[&_textarea]:border-[#46505e] dark:[&_label]:text-[#c2cad4] dark:bg-[#1d2733] dark:border-night-border dark:text-night-text"
                        onSubmit={addAttendance}>
                        <div className="grid grid-cols-3 gap-[13px] mb-[17px] [&_label]:min-w-0 [&_label]:grid [&_label]:gap-[7px] [&_label]:text-[#656e79] [&_label]:text-xs [&_label]:font-bold [&_input]:w-[100%] [&_input]:h-[42px] [&_input]:min-w-0 [&_input]:py-0 [&_input]:px-3 [&_input]:[border:1px_solid_#dedfdd] [&_input]:rounded-md [&_input]:outline-none [&_input]:bg-white [&_input]:text-college-ink [&_input]:text-[13px] [&_select]:w-[100%] [&_select]:h-[42px] [&_select]:min-w-0 [&_select]:py-0 [&_select]:px-3 [&_select]:[border:1px_solid_#dedfdd] [&_select]:rounded-md [&_select]:outline-none [&_select]:bg-white [&_select]:text-college-ink [&_select]:text-[13px] [&_input:focus]:border-[#a6adb7] [&_input:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] [&_select:focus]:border-[#a6adb7] [&_select:focus]:shadow-[0_0_0_3px_rgba(45,50,62,.06)] max-[820px]:grid-cols-2 max-[540px]:grid-cols-1 max-[600px]:grid-cols-1 dark:[&_label]:text-slate-300 grid-cols-4 max-[900px]:grid-cols-2">
                            <label>
                                Дата
                                <input
                                    type="date"
                                    required
                                    value={attendanceDate}
                                    onChange={(e) => setAttendanceDate(e.target.value)}
                                />
                            </label>
                            <label>
                                Дисциплина
                                <input
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    placeholder="Например, Программирование"
                                />
                            </label>
                            <label>
                                Количество часов
                                <input
                                    type="number"
                                    min={1}
                                    max={24}
                                    required
                                    value={hours}
                                    onChange={(e) => setHours(Number(e.target.value))}
                                />
                            </label>
                            <label>
                                Статус
                                <select
                                    value={present ? 'present' : 'absent'}
                                    onChange={(e) => setPresent(e.target.value === 'present')}>
                                    <option value="present">Присутствовал</option>
                                    <option value="absent">Отсутствовал</option>
                                </select>
                            </label>
                            <label className="[grid-column:span_2] max-[650px]:[grid-column:auto]">
                                Комментарий
                                <input
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    placeholder="Причина отсутствия или примечание"
                                />
                            </label>
                        </div>
                        <div className="flex justify-end gap-[9px] pt-1.5 max-[540px]:flex-col-reverse max-[540px]:[&_button]:w-[100%] max-[600px]:flex-col-reverse max-[600px]:[&_button]:w-[100%]">
                            <button
                                className="min-h-10 py-0 px-3.5 [border:1px_solid_#dfe1e3] rounded-lg bg-white text-[#555e69] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-night-input dark:text-night-text dark:border-night-border dark:bg-[#293544] dark:border-slate-600 dark:text-night-text dark:hover:bg-[#344256]"
                                type="button"
                                onClick={() => setShowAttendanceForm(false)}>
                                Отмена
                            </button>
                            <button
                                className="min-h-[43px] border-0 rounded-lg py-0 px-4 inline-flex items-center justify-center gap-[9px] text-white bg-college-ink text-[13px] font-extrabold cursor-pointer shadow-[0_4px_11px_rgba(45,50,62,.13)] transition-colors hover:bg-[#414956] hover:[transform:translateY(-1px)] disabled:opacity-[.58] disabled:cursor-wait disabled:[transform:none] gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block dark:bg-[#39485c] dark:text-white dark:hover:bg-[#4a5b72]"
                                disabled={saving}>
                                <CheckCircle2 size={16} />
                                {saving ? 'Сохраняем…' : 'Сохранить отметку'}
                            </button>
                        </div>
                    </form>
                )}
                {student.attendance.length ? (
                    <div className="w-[100%] overflow-x-auto [border:1px_solid_#e9eae7] rounded-lg max-w-[100%] [-webkit-overflow-scrolling:touch] dark:border-night-border">
                        <table className="w-[100%] min-w-[760px] [border-collapse:collapse] text-left [&_th]:py-[13px] [&_th]:px-3.5 [&_th]:text-[#727b86] [&_th]:bg-[#f7f7f5] [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:whitespace-nowrap [&_td]:py-[13px] [&_td]:px-3.5 [&_td]:[border-top:1px_solid_#eeefec] [&_td]:text-[#555e69] [&_td]:text-xs [&_td]:align-middle [&_td_b]:block [&_td_b]:text-college-ink [&_td_b]:text-xs [&_td_b]:font-extrabold [&_td_small]:block [&_td_small]:mt-[3px] [&_td_small]:text-[#8a929b] [&_td_small]:text-[10px] [&_tbody_tr:hover]:bg-[#fcfcfa] min-w-[720px] dark:[&_th]:bg-[#2a3340] dark:[&_th]:text-[#c1c8d2] dark:[&_td]:text-[#c4cbd5] dark:[&_td]:border-[#38414e] dark:[&_td_b]:text-[#eef1f5] dark:[&_td_strong]:text-[#eef1f5] dark:[&_tbody_tr:hover]:bg-[#28313d]">
                            <thead>
                                <tr>
                                    <th>Дата</th>
                                    <th>Дисциплина</th>
                                    <th>Часы</th>
                                    <th>Отметка</th>
                                    <th>Кто внёс</th>
                                    <th>Комментарий</th>
                                </tr>
                            </thead>
                            <tbody>
                                {student.attendance.map((row) => (
                                    <tr key={row.id}>
                                        <td>
                                            {new Date(row.attendanceDate).toLocaleDateString(
                                                'ru-RU',
                                            )}
                                        </td>
                                        <td>{row.subject || '—'}</td>
                                        <td>{row.hours}</td>
                                        <td>
                                            <span className={statusBadgeClass(row.present)}>
                                                <i />
                                                {row.present ? 'Присутствовал' : 'Отсутствовал'}
                                            </span>
                                        </td>
                                        <td>{row.createdBy?.fullName || '—'}</td>
                                        <td>{row.note || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100 [border:1px_dashed_#dedfdd] rounded-lg p-6 [&_>_svg]:text-[#9ba1a8] [&_.secondary]:mt-2 dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        <CalendarDays size={25} />
                        <b>Отметок посещаемости пока нет</b>
                        <span>
                            Добавьте первую запись, чтобы система начала считать посещённые и
                            пропущенные часы.
                        </span>
                    </div>
                )}
            </section>
            <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border grid gap-3.5 max-[650px]:[&_.module-top]:flex-wrap">
                <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                    <div>
                        <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                            УЧЕБНЫЕ РЕЗУЛЬТАТЫ
                        </div>
                        <h2>Оценки студента</h2>
                        <p>Средний балл рассчитывается по всем оценкам, внесённым в систему.</p>
                    </div>
                </div>
                {student.grades.length ? (
                    <div className="w-[100%] overflow-x-auto [border:1px_solid_#e9eae7] rounded-lg max-w-[100%] [-webkit-overflow-scrolling:touch] dark:border-night-border">
                        <table className="w-[100%] min-w-[760px] [border-collapse:collapse] text-left [&_th]:py-[13px] [&_th]:px-3.5 [&_th]:text-[#727b86] [&_th]:bg-[#f7f7f5] [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:whitespace-nowrap [&_td]:py-[13px] [&_td]:px-3.5 [&_td]:[border-top:1px_solid_#eeefec] [&_td]:text-[#555e69] [&_td]:text-xs [&_td]:align-middle [&_td_b]:block [&_td_b]:text-college-ink [&_td_b]:text-xs [&_td_b]:font-extrabold [&_td_small]:block [&_td_small]:mt-[3px] [&_td_small]:text-[#8a929b] [&_td_small]:text-[10px] [&_tbody_tr:hover]:bg-[#fcfcfa] min-w-[720px] dark:[&_th]:bg-[#2a3340] dark:[&_th]:text-[#c1c8d2] dark:[&_td]:text-[#c4cbd5] dark:[&_td]:border-[#38414e] dark:[&_td_b]:text-[#eef1f5] dark:[&_td_strong]:text-[#eef1f5] dark:[&_tbody_tr:hover]:bg-[#28313d]">
                            <thead>
                                <tr>
                                    <th>Дисциплина</th>
                                    <th>Учебный год</th>
                                    <th>Семестр</th>
                                    <th>Преподаватель</th>
                                    <th>Оценка</th>
                                </tr>
                            </thead>
                            <tbody>
                                {student.grades.map((row) => (
                                    <tr key={row.id}>
                                        <td>{row.discipline}</td>
                                        <td>{row.academicYear}</td>
                                        <td>{row.semester || '—'}</td>
                                        <td>{row.teacherName || '—'}</td>
                                        <td>
                                            <span className={gradeBadgeClass(row.grade)}>
                                                {row.grade}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100 [border:1px_dashed_#dedfdd] rounded-lg p-6 [&_>_svg]:text-[#9ba1a8] [&_.secondary]:mt-2 dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                        Оценок пока нет.
                    </div>
                )}
            </section>
        </section>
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
