import { useEffect, useState } from 'react';
import {
    AlertCircle,
    BookOpen,
    ClipboardList,
    GraduationCap,
    ChartNoAxesCombined,
    Download,
    RefreshCw,
} from 'lucide-react';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    BarChart,
    Bar,
} from 'recharts';
import { request, API_BASE, saveDocuments } from '../services/api';
import type { Row } from '../app/types';

export function YearsPage() {
    const [rows, setRows] = useState<Row[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        request<Row[]>('/analytics/years')
            .then(setRows)
            .catch((e: Error) => setError(e.message))
            .finally(() => setLoading(false));
    }, []);
    return (
        <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border pb-[25px]">
            <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                <div>
                    <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        СРАВНИТЕЛЬНЫЙ МОНИТОРИНГ
                    </div>
                    <h2>Динамика за несколько учебных лет</h2>
                    <p>
                        Сопоставление успеваемости, качества знаний и результатов практики по
                        данным, внесённым в систему.
                    </p>
                </div>
            </div>
            {error && (
                <div className="flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal">
                    {error}
                </div>
            )}
            {loading ? (
                <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100">
                    <RefreshCw className="animate-spin" />
                    Загружаем аналитику…
                </div>
            ) : rows.length ? (
                <>
                    <div className="grid [grid-template-columns:1.2fr_.8fr] gap-[15px] my-[18px] mx-0 max-[820px]:grid-cols-1 max-[1100px]:grid-cols-1">
                        <div className="min-w-0 pt-[17px] px-[17px] pb-3 [border:1px_solid_#e9eae7] rounded-lg dark:bg-night-surface dark:border-night-border dark:text-night-text">
                            <div className="[&_h3]:mt-0 [&_h3]:mx-0 [&_h3]:mb-1.5 [&_h3]:text-college-ink [&_h3]:text-base flex justify-between items-center gap-3 [&_h3]:text-sm [&_span]:text-[#858d96] [&_span]:text-[11px] dark:[&_h3]:text-[#edf0f4] dark:[&_h3]:text-slate-100 dark:[&_span]:text-slate-300">
                                <h3>Успеваемость и качество знаний</h3>
                                <span>В процентах</span>
                            </div>
                            <div className="w-[100%] h-[265px] mt-[13px] min-w-0 max-[820px]:h-[235px] max-[600px]:h-[210px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart
                                        data={rows}
                                        margin={{ top: 10, right: 12, left: -18, bottom: 4 }}>
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            vertical={false}
                                            stroke="#e9e9e8"
                                        />
                                        <XAxis
                                            dataKey="academicYear"
                                            tick={{ fill: '#69717c', fontSize: 12 }}
                                        />
                                        <YAxis
                                            domain={[0, 100]}
                                            tick={{ fill: '#69717c', fontSize: 11 }}
                                        />
                                        <Tooltip />
                                        <Legend />
                                        <Line
                                            type="monotone"
                                            dataKey="success_rate"
                                            name="Успеваемость"
                                            stroke="#2d323e"
                                            strokeWidth={3}
                                            activeDot={{ r: 6 }}
                                        />
                                        <Line
                                            type="monotone"
                                            dataKey="quality_rate"
                                            name="Качество знаний"
                                            stroke="#df793b"
                                            strokeWidth={3}
                                            activeDot={{ r: 6 }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="min-w-0 pt-[17px] px-[17px] pb-3 [border:1px_solid_#e9eae7] rounded-lg dark:bg-night-surface dark:border-night-border dark:text-night-text">
                            <div className="[&_h3]:mt-0 [&_h3]:mx-0 [&_h3]:mb-1.5 [&_h3]:text-college-ink [&_h3]:text-base flex justify-between items-center gap-3 [&_h3]:text-sm [&_span]:text-[#858d96] [&_span]:text-[11px] dark:[&_h3]:text-[#edf0f4] dark:[&_h3]:text-slate-100 dark:[&_span]:text-slate-300">
                                <h3>Количество оценок</h3>
                                <span>По учебным годам</span>
                            </div>
                            <div className="w-[100%] h-[265px] mt-[13px] min-w-0 max-[820px]:h-[235px] max-[600px]:h-[210px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={rows}
                                        margin={{ top: 10, right: 10, left: -18, bottom: 4 }}>
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            vertical={false}
                                            stroke="#e9e9e8"
                                        />
                                        <XAxis
                                            dataKey="academicYear"
                                            tick={{ fill: '#69717c', fontSize: 12 }}
                                        />
                                        <YAxis tick={{ fill: '#69717c', fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar
                                            dataKey="grades"
                                            name="Оценок"
                                            fill="#df793b"
                                            radius={[6, 6, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                    <div className="w-[100%] overflow-x-auto [border:1px_solid_#e9eae7] rounded-lg max-w-[100%] [-webkit-overflow-scrolling:touch] dark:border-night-border mt-[17px]">
                        <table className="w-[100%] min-w-[760px] [border-collapse:collapse] text-left [&_th]:py-[13px] [&_th]:px-3.5 [&_th]:text-[#727b86] [&_th]:bg-[#f7f7f5] [&_th]:text-[11px] [&_th]:font-extrabold [&_th]:whitespace-nowrap [&_td]:py-[13px] [&_td]:px-3.5 [&_td]:[border-top:1px_solid_#eeefec] [&_td]:text-[#555e69] [&_td]:text-xs [&_td]:align-middle [&_td_b]:block [&_td_b]:text-college-ink [&_td_b]:text-xs [&_td_b]:font-extrabold [&_td_small]:block [&_td_small]:mt-[3px] [&_td_small]:text-[#8a929b] [&_td_small]:text-[10px] [&_tbody_tr:hover]:bg-[#fcfcfa] min-w-[720px] dark:[&_th]:bg-[#2a3340] dark:[&_th]:text-[#c1c8d2] dark:[&_td]:text-[#c4cbd5] dark:[&_td]:border-[#38414e] dark:[&_td_b]:text-[#eef1f5] dark:[&_td_strong]:text-[#eef1f5] dark:[&_tbody_tr:hover]:bg-[#28313d]">
                            <thead>
                                <tr>
                                    <th>Учебный год</th>
                                    <th>Количество оценок</th>
                                    <th>Успеваемость</th>
                                    <th>Качество знаний</th>
                                    <th>Средний балл</th>
                                    <th>Практик</th>
                                    <th>Завершено</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((r) => (
                                    <tr key={r.academicYear}>
                                        <td>
                                            <b>{r.academicYear}</b>
                                        </td>
                                        <td>{r.grades}</td>
                                        <td>{r.success_rate}%</td>
                                        <td>{r.quality_rate}%</td>
                                        <td>{r.average}</td>
                                        <td>{r.practice_total}</td>
                                        <td>{r.practice_completed}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            ) : (
                <div className="min-h-[230px] flex flex-col items-center justify-center gap-[11px] text-[#858d97] text-[13px] [&_b]:text-college-ink [&_b]:text-[15px] [&_span]:max-w-[470px] [&_span]:text-center [&_span]:text-xs [&_span]:leading-[1.55] dark:[&_b]:text-night-text dark:text-night-muted dark:[&_b]:text-slate-100 [border:1px_dashed_#dedfdd] rounded-lg p-6 [&_>_svg]:text-[#9ba1a8] [&_.secondary]:mt-2 dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]">
                    <ChartNoAxesCombined size={30} />
                    <b>Пока недостаточно данных для сравнения</b>
                    <span>
                        После внесения оценок за разные учебные годы здесь появятся графики и
                        сравнительная таблица.
                    </span>
                </div>
            )}
        </section>
    );
}

export function DocumentsPage({ year }: { year: string }) {
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState('');
    const reports = [
        {
            type: 'grades',
            title: 'Справка по успеваемости',
            description: 'Количество оценок, успеваемость, качество знаний и средний балл.',
            icon: BookOpen,
        },
        {
            type: 'practice',
            title: 'Аналитический отчёт по практике',
            description: 'Допуск, завершение практики, посещаемость и результаты.',
            icon: ClipboardList,
        },
        {
            type: 'gia',
            title: 'Аналитический отчёт по ГИА',
            description: 'Допуск, участие, средний балл и дипломы с отличием.',
            icon: GraduationCap,
        },
        {
            type: 'years',
            title: 'Сравнительный анализ за несколько лет',
            description: 'Динамика показателей по учебным годам.',
            icon: ChartNoAxesCombined,
        },
    ];
    async function download(type: string) {
        setBusy(type);
        setMessage('');
        try {
            if (type !== 'years') {
                const { files } = await request<{ files: { name: string; data: string }[] }>(
                    `/documents/${type}?year=${encodeURIComponent(year)}`,
                );
                await saveDocuments(files);
                setMessage(
                    files[0]?.name.endsWith('.zip')
                        ? 'Архив с документами загружен.'
                        : 'Документ сформирован и загружен.',
                );
                return;
            }
            const response = await fetch(
                `${API_BASE}/reports/${type}?year=${encodeURIComponent(year)}`,
                { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } },
            );
            if (!response.ok) {
                const result = await response.json().catch(() => ({}));
                throw new Error(result.message || 'Не удалось сформировать документ');
            }
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `analytics-${type}-${year.replace('/', '-')}.docx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            setMessage('Документ сформирован и загружен.');
        } catch (error) {
            setMessage((error as Error).message);
        } finally {
            setBusy('');
        }
    }
    return (
        <section className="bg-white [border:1px_solid_#e8e8e5] rounded-xl shadow-[0_4px_16px_rgba(40,44,52,.025)] min-h-[370px] p-[23px] max-[540px]:p-4 min-w-0 max-[600px]:p-3.5 max-[600px]:rounded-lg dark:bg-night-surface dark:border-night-border dark:shadow-none dark:bg-night-surface dark:border-night-border pb-[25px]">
            <div className="[&_p]:m-0 [&_p]:text-[#777f89] [&_p]:text-sm [&_p]:leading-relaxed flex items-start justify-between gap-5 pb-5 [border-bottom:1px_solid_#edeeeb] [&_h2]:mt-0 [&_h2]:mx-0 [&_h2]:mb-[7px] [&_h2]:text-college-ink [&_h2]:text-[21px] [&_p]:max-w-[720px] max-[540px]:flex-col max-[540px]:[&_>_.primary]:w-[100%] min-w-0 flex-wrap [&_>_div:first-child]:min-w-0 [&_>_div:first-child]:[flex:1_1_320px] [&_>_div:last-child]:min-w-0 [&_>_div:last-child]:flex-wrap [&_h2]:[overflow-wrap:anywhere] max-[600px]:[&_p]:text-xs max-[600px]:gap-3 max-[600px]:[&_>_div:last-child]:w-[100%] max-[600px]:[&_>_div:last-child_button]:[flex:1_1_auto] dark:[&_p]:text-night-muted dark:[&_h2]:text-night-text">
                <div>
                    <div className="text-[11px] font-extrabold tracking-[1.4px] text-[#9299a4] block mb-2 text-college-orange text-[10px]">
                        ВЫХОДНЫЕ ДОКУМЕНТЫ
                    </div>
                    <h2>Формирование аналитической отчётности</h2>
                    <p>
                        Выберите готовый тип отчёта. Показатели будут рассчитаны по данным
                        выбранного учебного года: <b>{year}</b>.
                    </p>
                </div>
            </div>
            {message && (
                <div
                    className={
                        /загружен/i.test(message)
                            ? 'flex items-center gap-2 my-[13px] mx-0 py-[11px] px-[13px] rounded-md text-[#27794f] bg-[#eaf5ee] text-xs dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc]'
                            : 'flex items-start gap-2 my-3 mx-0 py-3 px-[13px] rounded-lg text-[#a44942] bg-[#f9eae8] text-xs leading-normal'
                    }>
                    {message}
                </div>
            )}
            <div className="pt-2">
                {reports.map(({ type, title, description, icon: Icon }) => (
                    <div
                        className="flex items-center gap-3.5 py-[17px] px-1 [border-bottom:1px_solid_#edeeeb] [&_b]:text-college-ink [&_b]:text-sm [&_small]:text-[#777f89] [&_small]:text-xs [&_small]:leading-snug [&_.report-copy_span]:text-[#a0a5ac] [&_.report-copy_span]:text-[10px] max-[540px]:items-start max-[540px]:flex-wrap max-[600px]:items-start max-[600px]:flex-wrap max-[600px]:gap-2.5"
                        key={type}>
                        <div className="w-[43px] h-[43px] [flex:0_0_43px] grid place-items-center rounded-lg text-college-orange bg-[#fcf0e7]">
                            <Icon size={21} />
                        </div>
                        <div className="[flex:1] min-w-0 grid gap-1 max-[540px]:[flex-basis:calc(100%_-_60px)] max-[600px]:[flex-basis:calc(100%_-_60px)]">
                            <b>{title}</b>
                            <small>{description}</small>
                            <span>Формат файла: DOCX</span>
                        </div>
                        <button
                            className="min-h-[38px] py-0 px-3 inline-flex items-center gap-[7px] [border:1px_solid_#dfe1e2] rounded-md text-college-ink bg-white text-xs font-extrabold cursor-pointer whitespace-nowrap hover:border-[#d5a07c] dark:bg-night-input dark:text-night-text dark:border-night-border dark:hover:bg-night-raised hover:text-[#a95727] hover:bg-[#fffdfa] disabled:opacity-60 disabled:cursor-wait max-[540px]:ml-[57px] justify-center gap-2 [&_svg]:[flex:0_0_auto] [&_svg]:block max-[600px]:w-[100%] max-[600px]:justify-center"
                            disabled={Boolean(busy)}
                            onClick={() => void download(type)}>
                            <Download size={16} />
                            {busy === type ? 'Формируем…' : 'Скачать DOCX'}
                        </button>
                    </div>
                ))}
            </div>
            <div className="flex items-start gap-2.5 mt-5 p-[13px] rounded-lg bg-[#f5f5f2] text-[#777f89] [&_svg]:[flex:0_0_18px] [&_svg]:text-college-orange [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[1.55] dark:bg-night-raised dark:border-[#45505e] dark:text-[#cbd2dc] dark:bg-night-raised dark:border-slate-600 dark:text-night-muted dark:[&_p]:text-slate-300">
                <AlertCircle size={18} />
                <p>
                    Успеваемость, практика и ГИА заполняются по формам колледжа. Если документов
                    несколько, они скачиваются одним ZIP-архивом. Перед сдачей проверьте заполнение
                    и впишите вручную то, что система не рассчитывает.
                </p>
            </div>
        </section>
    );
}
