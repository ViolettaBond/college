import JSZip from 'jszip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type El = any;
const all = (n: El, tag: string): El[] => Array.from(n.getElementsByTagName(tag));
const kids = (n: El, tag: string): El[] =>
    Array.from(n.childNodes as any).filter((x: any) => x.nodeName === tag) as El[];
const textOf = (n: El) =>
    all(n, 'w:t')
        .map((t) => t.textContent)
        .join('');
const setT = (t: El, value: string) => {
    t.textContent = value;
    t.setAttribute('xml:space', 'preserve');
};

function splice(p: El, start: number, end: number, value: string) {
    let pos = 0;
    let done = false;
    for (const t of all(p, 'w:t')) {
        const s: string = t.textContent || '';
        const from = pos;
        const to = (pos += s.length);
        if (done && from >= end) break;
        if (to < start || from > end || (!done && to === start && start !== end)) continue;
        const head = s.slice(0, Math.max(0, start - from));
        const tail = s.slice(Math.max(0, end - from));
        setT(t, head + (done ? '' : value) + tail);
        done = true;
    }
}

function fillBlanks(p: El, values: string[]) {
    const found = [...textOf(p).matchAll(/_{3,}/g)].slice(0, values.length);
    for (let i = found.length - 1; i >= 0; i--) {
        if (!values[i]) continue;
        splice(p, found[i].index!, found[i].index! + found[i][0].length, ` ${values[i]} `);
    }
}

function writeOnLine(p: El, value: string) {
    const m = /_{3,}/.exec(textOf(p));
    if (m && value)
        splice(p, m.index, m.index + Math.min(m[0].length, Math.ceil(value.length * 1.5)), value);
}

function makeRun(doc: El, rPr: El | undefined, value: string) {
    const r = doc.createElement('w:r');
    if (rPr) r.appendChild(rPr.cloneNode(true));
    const t = doc.createElement('w:t');
    setT(t, value);
    r.appendChild(t);
    return r;
}

function setParagraph(p: El, value: string) {
    const texts = all(p, 'w:t');
    if (texts.length) {
        setT(texts[0], value);
        texts.slice(1).forEach((t) => setT(t, ''));
        return;
    }
    const pPr = kids(p, 'w:pPr')[0];
    p.appendChild(makeRun(p.ownerDocument, pPr && kids(pPr, 'w:rPr')[0], value));
}
const setCell = (tc: El, value: string) => {
    const [first, ...rest] = kids(tc, 'w:p');
    setParagraph(first, value);
    rest.forEach((p) => all(p, 'w:t').forEach((t) => setT(t, '')));
};

function after(p: El, label: string, value: string, stop?: string) {
    const text = textOf(p);
    const from = text.indexOf(label);
    if (from < 0) return;
    const start = from + label.length;
    const end = stop ? text.indexOf(stop, start) : text.length;
    splice(p, start, end < 0 ? text.length : end, value);
}

function emptyBoxes(block: El) {
    for (const tag of ['wps:txbx', 'v:textbox'])
        all(block, tag).forEach((node) => node.parentNode.removeChild(node));
}
const cells = (row: El) => kids(row, 'w:tc');
const rows = (table: El) => kids(table, 'w:tr');

function fillBox(anchorBlock: El, value: string) {
    const doc = anchorBlock.ownerDocument;
    const content = () => {
        const c = doc.createElement('w:txbxContent');
        const p = doc.createElement('w:p');
        const pPr = doc.createElement('w:pPr');
        const jc = doc.createElement('w:jc');
        jc.setAttribute('w:val', 'center');
        pPr.appendChild(jc);
        p.appendChild(pPr);
        const rPr = doc.createElement('w:rPr');
        const sz = doc.createElement('w:sz');
        sz.setAttribute('w:val', '18');
        rPr.appendChild(sz);
        p.appendChild(makeRun(doc, rPr, value));
        c.appendChild(p);
        return c;
    };
    for (const shape of all(anchorBlock, 'wps:wsp')) {
        const txbx = doc.createElement('wps:txbx');
        txbx.appendChild(content());
        const bodyPr = kids(shape, 'wps:bodyPr')[0];
        for (const a of ['lIns', 'tIns', 'rIns', 'bIns']) bodyPr?.setAttribute(a, '0');
        shape.insertBefore(txbx, bodyPr || null);
    }
    for (const rect of [...all(anchorBlock, 'v:rect'), ...all(anchorBlock, 'v:shape')]) {
        const box = doc.createElement('v:textbox');
        box.setAttribute('inset', '0,0,0,0');
        box.appendChild(content());
        rect.appendChild(box);
    }
}

function boxes(blocks: El[]) {
    const x = (a: El) =>
        Number(all(all(a, 'wp:positionH')[0], 'wp:posOffset')[0]?.textContent || 0);
    return blocks
        .flatMap((block) => all(block, 'mc:AlternateContent'))
        .filter((a) => all(a, 'wp:anchor').length)
        .sort((a, b) => x(a) - x(b));
}

async function open(name: string) {
    const path = fileURLToPath(new URL(`../templates/praktika/${name}`, import.meta.url));
    const zip = await JSZip.loadAsync(readFileSync(path));
    const xml = await zip.file('word/document.xml')!.async('string');
    const doc: El = new DOMParser().parseFromString(xml, 'text/xml');
    const body = all(doc, 'w:body')[0];
    const blocks: El[] = Array.from(body.childNodes as any).filter(
        (n: any) => n.nodeType === 1,
    ) as El[];
    const save = async () => {
        zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
        return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    };
    return { doc, body, blocks, save };
}

const share = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
const countShare = (n: number, total: number) => (n ? `${n} (${share(n, total)}%)` : '0');
const uniq = (list: string[]) => [...new Set(list.map((x) => (x || '').trim()).filter(Boolean))];
const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString('ru-RU') : '');
const period = (list: any[]) => {
    const from = list
        .map((p) => p.startDate)
        .filter(Boolean)
        .sort((a, b) => +a - +b)[0];
    const to = list
        .map((p) => p.endDate)
        .filter(Boolean)
        .sort((a, b) => +b - +a)[0];
    return from || to ? `${date(from)} – ${date(to)}` : '';
};

const normalizeLevel = (v: string) =>
    (v || '').trim().toLowerCase().replace('достаточный', 'средний');
const mainLevel = (raw: string[]) => {
    const values = raw.map(normalizeLevel);
    const c = uniq(values).map((v) => [v, values.filter((x) => x === v).length] as const);
    return c.sort((a, b) => b[1] - a[1])[0]?.[0] || '';
};
const hoursText = (list: any[]) => {
    const h = Math.max(0, ...list.map((p) => p.hours));
    return h ? `${h} ч.` : '';
};

function practiceTemplate(p: any): [string, string] {
    const text = `${p.professionalModule} ${p.practiceName}`;
    const mdk = /(0\d)\.(0\d)/.exec(text);
    const num = Number(mdk?.[1] || /(?:ПМ|ПП|УП|практика)\s*\.?\s*(\d{1,2})/i.exec(text)?.[1] || 0);
    if (/производ/i.test(p.practiceType)) {
        if ([1, 2, 4, 11].includes(num)) {
            const n = String(num).padStart(2, '0');
            return [`pp${n}`, `Производственная практика ПМ ${n}`];
        }
        if (/информационных систем/i.test(text))
            return ['p42', 'Аналитический отчет по практике 4_2'];
    } else {
        if (num === 8) return ['p32', 'Аналитический отчет о практике 3_2'];
        if (num === 1)
            return mdk?.[2] === '04'
                ? ['up0104', 'Учебная практика 01.04']
                : ['up0101', 'Учебная практика 01.01'];
        if (num === 2) return ['up0201', 'Учебная практика 02.01'];
        if (num === 4) return ['up04', 'Учебная практика 04'];
    }
    return ['pp02', 'Аналитический отчет руководителя практики'];
}

export async function practiceReport(list: any[], groupSize: number) {
    const first = list[0];
    const { blocks, save } = await open(`${practiceTemplate(first)[0]}.docx`);
    const admitted = list.filter((p) => p.admitted);
    const n = admitted.length;

    const info = rows(blocks[4]).map((r) => cells(r)[1]);
    [
        uniq(list.map((p) => p.student.specialty)).join(', '),
        first.professionalModule || '',
        first.practiceName.toLowerCase().includes(first.practiceType.toLowerCase())
            ? first.practiceName
            : uniq([first.practiceType, first.practiceName]).join(', '),
        hoursText(list),
        period(list),
        String(groupSize),
    ].forEach((v, i) => setCell(info[i], v));
    all(info[3], 'w:caps').forEach((node) => node.parentNode.removeChild(node));
    const bases = uniq(list.map((p) => p.base));
    const lines = kids(info[6], 'w:p');
    lines.forEach((line) => all(line, 'w:t').forEach((t) => setT(t, '')));
    bases.forEach((base, i) => {
        if (!lines[i]) lines[i] = info[6].appendChild(lines[i - 1].cloneNode(true));
        setParagraph(lines[i], base);
    });

    after(blocks[6], 'к практике:', ` ${n} (${share(n, groupSize)}%)`);
    const onTime = admitted.filter((p) => p.startedOnTime).length;
    after(blocks[8], 'назначенный срок', ` ${onTime} (${share(onTime, n)}% `, 'от общего');
    for (const [i, values] of [
        [12, list.map((p) => p.laborDiscipline)],
        [14, list.map((p) => p.safetyCompliance)],
    ] as [number, string[]][]) {
        const line = textOf(blocks[i]).indexOf('_');
        if (line > 0) splice(blocks[i], 0, line, '');
        writeOnLine(blocks[i], uniq(values).join(', '));
    }

    const count = (test: (p: any) => boolean) => `${share(admitted.filter(test).length, n)}%`;
    const known = admitted.some((p) => p.attendanceRate > 0);
    const attendance = (test: (a: number) => boolean) =>
        known ? count((p) => p.attendanceRate > 0 && test(p.attendanceRate)) : '';
    const work = (re: RegExp) => count((p) => re.test(p.workCompletion));
    const quality = (re: RegExp) => count((p) => re.test(p.documentationQuality));
    const values = [
        attendance((a) => a >= 100),
        attendance((a) => a >= 50 && a < 100),
        attendance((a) => a < 50),
        count((p) => p.docsOnTime),
        count((p) => !p.docsOnTime),
        work(/^(полностью|соответств)/i),
        work(/^(частично|неполн)/i),
        work(/^не\s?(выполн|соответств)/i),
        quality(/высок/i),
        quality(/средн|хорош/i),
        quality(/низк/i),
    ];

    [[15], [17], [20, 21], [23, 24]].forEach((group, g) => {
        const part = group.map((i) => blocks[i]);
        part.forEach(emptyBoxes);
        const offset = [0, 3, 5, 8][g];
        boxes(part).forEach((box, i) => values[offset + i] && fillBox(box, values[offset + i]));
    });

    const table = rows(blocks[26]).slice(2);
    const named = (r: El) => /^(ОК|ПК)/.test(textOf(cells(r)[0]).trim());
    const hasNames = table.some(named);
    let level = '';
    for (const row of table) {
        const c = cells(row);
        const title = textOf(c[1]);
        if (/Общие компетенции/.test(title)) level = mainLevel(admitted.map((p) => p.okLevel));
        if (/Профессиональные компетенции/.test(title))
            level = mainLevel(admitted.map((p) => p.pkLevel));
        [2, 3, 4].forEach((col) => setCell(c[col], ''));
        const mark = hasNames ? named(row) : /компетенции/.test(title);
        const col = ['высокий', 'средний', 'низкий'].indexOf(level);
        if (mark && col >= 0) setCell(c[2 + col], '+');
    }

    blocks[27].parentNode.removeChild(blocks[27]);
    const sign = rows(blocks[29]);
    const supervisor = uniq(list.map((p) => p.supervisor)).join(', ');
    if (supervisor) writeOnLine(kids(cells(sign[0])[2], 'w:p')[0], supervisor);
    for (const p of all(blocks[29], 'w:p')) {
        const m = /\d{2}\.\d{2}\.\d{4}/.exec(textOf(p));
        if (m) splice(p, m.index, m.index + m[0].length, '__________');
    }
    return save();
}

export async function practiceStudentsReport(list: any[]) {
    const { blocks, save } = await open('students.docx');
    const first = list[0];
    const header = [
        uniq(list.map((p) => p.student.specialty)).join(', '),
        first.professionalModule || first.practiceName,
        first.practiceType,
        hoursText(list),
        period(list),
    ];
    const labels = [
        'Специальность',
        'Профессиональный модуль',
        'Вид и название практики',
        'Трудоемкость практики',
        'Сроки проведения практики',
    ];
    rows(blocks[2]).forEach((row, i) => {
        const p = kids(cells(row)[0], 'w:p')[0];
        const text = textOf(p);
        const at = text.indexOf(labels[i]);
        splice(p, at + labels[i].length, text.length, ` ${header[i]}`);
    });

    const table = blocks[4];
    const old = rows(table).slice(2);
    const model = old[1];
    const marks: Record<number, string> = {
        5: 'отлично',
        4: 'хорошо',
        3: 'удовлетворительно',
        2: 'неудовлетворительно',
    };
    list.forEach((p, i) => {
        const row = model.cloneNode(true);
        const a = p.attendanceRate;
        [
            all(cells(row)[0], 'w:numPr').length ? '' : `${i + 1}.`,
            p.student.fio,
            p.base || '',
            !p.admitted ? '-' : a >= 100 ? 'ежедневно' : a > 0 ? `${a}%` : '',
            p.completed ? 'в полном объеме' : '-',
            p.docsOnTime ? 'в полном объеме' : 'не предоставлена',
            p.docsOnTime ? 'в срок' : 'не сдана',
            marks[p.supervisorGrade] || '-',
            p.admitted ? normalizeLevel(p.okLevel) : '-',
            p.admitted ? normalizeLevel(p.pkLevel) : '-',
        ].forEach((v, col) => setCell(cells(row)[col], String(v)));
        table.appendChild(row);
    });
    old.forEach((row) => table.removeChild(row));

    const n = list.length;
    const c = (test: (p: any) => boolean) => countShare(list.filter(test).length, n);
    const regular = list.some((p) => p.attendanceRate > 0) ? c((p) => p.attendanceRate >= 100) : '';
    const done = c((p) => p.completed);
    const docs = c((p) => p.docsOnTime);
    const ok = mainLevel(list.map((p) => p.okLevel));
    const pk = mainLevel(list.map((p) => p.pkLevel));
    const append = (i: number, value: string) => {
        if (!value) return;
        const len = textOf(blocks[i]).length;
        splice(blocks[i], len, len, ` ${value}`);
    };
    [regular, done, docs, docs, `${ok} / ${pk}`].forEach((v, i) => append(6 + i, v));
    [regular, done, docs, docs, ok, pk].forEach((v, i) => append(13 + i, v));
    return save();
}

export async function courseworkReport(info: {
    department: string;
    specialty: string;
    discipline: string;
    total: number;
}) {
    const code = /(0\d)\.(0\d)/.exec(info.discipline)?.slice(1).join('');
    const file = ['0103', '0201', '0501'].includes(code || '') ? code : '0101';
    const { blocks, save } = await open(`k${file}.docx`);
    const find = (part: string) => blocks.find((b) => textOf(b).includes(part))!;
    blocks.forEach(emptyBoxes);
    after(
        find('Кафедра'),
        'Кафедра',
        ` ${info.department.replace(/^кафедра\s+/i, '') || '_______________________'}`,
    );
    after(find('Специальность:'), 'Специальность:', ` ${info.specialty.replace(/[«»"]/g, '')}`);
    const line = find('Дисциплина');
    const label = textOf(line).includes('(МДК про')
        ? 'Дисциплина (МДК профессионального модуля)'
        : 'Дисциплина';
    after(line, label, `: ${info.discipline}`);
    after(find('представлено'), 'представлено', ` ${info.total} `, 'курсовых');
    blocks.forEach((b) => {
        const m = /201_+/.exec(textOf(b));
        if (m) splice(b, m.index, m.index + m[0].length, '20___');
    });
    const criteria = blocks.find((b) => b.nodeName === 'w:tbl' && textOf(b).includes('Критерий'));
    rows(criteria)
        .slice(1)
        .forEach((row) => setCell(cells(row)[1], ''));
    return save();
}

const SAMPLE_GIA = [
    { code: '07.02.01', count: 20, marks: 153 },
    { code: '54.02.01', count: 50, marks: 190 },
    { code: '38.02.04', count: 72, marks: 231 },
    { code: '21.02.05', count: 88, marks: 263 },
];
const yearKey = (s: string) => (s.match(/\d{4}/g) || []).join('-');

export async function giaFullReport(results: any[], year: string) {
    const { blocks, save } = await open('gia.docx');
    for (const spec of SAMPLE_GIA) {
        const list = results.filter(
            (r) => r.academicYear === year && r.student.specialty.includes(spec.code),
        );
        if (!list.length) continue;
        const put = (index: number, make: (old: string[]) => string[]) => {
            const node = blocks[index];
            const all = rows(node);
            let row = all.find((r) => yearKey(textOf(cells(r)[0])) === yearKey(year));
            const old = row ? cells(row).map(textOf) : [];
            if (!row) row = node.appendChild(all[all.length - 1].cloneNode(true));
            make(old).forEach((v, col) => setCell(cells(row)[col], v));
        };
        const marks = list.map((r) => r.grade).filter((g): g is number => g !== null);
        const by = (g: number) => String(marks.filter((x) => x === g).length || '-');
        const diplomas = String(list.filter((r) => r.diplomaReceived).length);
        const honors = String(list.filter((r) => r.honors).length);
        put(spec.count, (old) => [year, old[1] || '', diplomas, honors, old[4] || '']);
        put(spec.marks, () => [
            year,
            diplomas,
            String(list.filter((r) => r.admitted).length),
            by(5),
            by(4),
            by(3),
            by(2),
            marks.length
                ? (marks.reduce((a, b) => a + b, 0) / marks.length).toFixed(2).replace('.', ',')
                : '-',
            honors,
            String(share(marks.filter((g) => g >= 4).length, marks.length)),
        ]);
    }
    return save();
}

export async function giaReport(results: any[], department: string, year: string) {
    const { body, blocks, save } = await open('gia.docx');
    const out: El[] = [];
    const copy = (i: number, text?: string) => {
        const node = blocks[i].cloneNode(true);
        if (text !== undefined) setParagraph(node, text);
        out.push(node);
        return node;
    };
    const specialties = uniq(results.map((r) => r.student.specialty || 'Специальность не указана'));
    const of = (s: string, y: string) =>
        results.filter(
            (r) =>
                (r.student.specialty || 'Специальность не указана') === s && r.academicYear === y,
        );
    const years = uniq(results.map((r) => r.academicYear))
        .sort()
        .slice(-2);
    const table = (i: number, headerRows: number, data: (string[] | null)[]) => {
        const node = copy(i);
        const old = rows(node).slice(headerRows);
        const model = old[old.length - 1];
        for (const values of data) {
            if (!values) continue;
            const row = model.cloneNode(true);
            values.forEach((v, col) => setCell(cells(row)[col], v));
            node.appendChild(row);
        }
        old.forEach((row) => node.removeChild(row));
    };

    copy(0);
    copy(1, department ? `Кафедра ${department.replace(/^кафедра\s+/i, '')}` : 'Кафедра');
    [2, 3, 4, 5].forEach((i) => copy(i));
    specialties.forEach((s) => copy(6, s));
    [11, 12, 13].forEach((i) => copy(i));
    const total = results.filter((r) => r.academicYear === year && r.attended).length;
    copy(
        14,
        `В ${year} учебном году государственную итоговую аттестацию по специальностям кафедры проходило ${total} выпускников.`,
    );
    let number = 1;
    specialties.forEach((s) => {
        copy(16);
        copy(17);
        copy(18, s);
        copy(19, `Таблица ${number++}.`);
        table(
            20,
            1,
            years.map((y) => {
                const list = of(s, y);
                if (!list.length) return null;
                return [
                    y,
                    '',
                    String(list.filter((r) => r.diplomaReceived).length),
                    String(list.filter((r) => r.honors).length),
                    '',
                ];
            }),
        );
        copy(21);
    });
    specialties.forEach((s) => {
        copy(151, `Результаты ГИА по специальности ${s}`);
        copy(152, `Таблица ${number++}`);
        table(
            153,
            2,
            years.map((y) => {
                const list = of(s, y);
                if (!list.length) return null;
                const marks = list.map((r) => r.grade).filter((g): g is number => g !== null);
                const by = (g: number) => String(marks.filter((x) => x === g).length || '-');
                const avg = marks.length
                    ? (marks.reduce((a, b) => a + b, 0) / marks.length).toFixed(2).replace('.', ',')
                    : '-';
                return [
                    y,
                    String(list.filter((r) => r.diplomaReceived).length),
                    String(list.filter((r) => r.admitted).length),
                    by(5),
                    by(4),
                    by(3),
                    by(2),
                    avg,
                    String(list.filter((r) => r.honors).length),
                    String(share(marks.filter((g) => g >= 4).length, marks.length)),
                ];
            }),
        );
        copy(154);
    });
    const section = blocks[blocks.length - 1];
    blocks.slice(0, -1).forEach((b) => body.removeChild(b));
    out.forEach((node) => body.insertBefore(node, section));
    return save();
}

const safe = (title: string, suffix = '') => {
    const clean = (s: string) =>
        s
            .replace(/\//g, '-')
            .replace(/[\\:*?"<>|]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    const end = clean(suffix);
    return `${clean(title)
        .slice(0, 110 - end.length)
        .trim()} ${end}`.trim();
};

type Filter = {
    kind: 'grades' | 'practice' | 'gia';
    academicYear?: string;
    discipline?: string;
    examType?: string;
    studentIds?: string[];
    departments?: string[];
};

export async function buildDocuments(prisma: any, input: Filter) {
    const include = { student: true };
    const scope = input.departments?.length
        ? { student: { department: { in: input.departments } } }
        : {};
    const where: any = {
        ...scope,
        ...(input.academicYear ? { academicYear: input.academicYear } : {}),
        ...(input.studentIds ? { studentId: { in: input.studentIds } } : {}),
    };
    const files: { name: string; data: Buffer }[] = [];
    const add = (title: string, data: Buffer, suffix = '') => {
        const base = safe(title, suffix);
        let name = `${base}.docx`;
        for (let i = 2; files.some((f) => f.name === name); i++) name = `${base} (${i}).docx`;
        files.push({ name, data });
    };
    const groupBy = (list: any[], key: (x: any) => string) => {
        const map = new Map<string, any[]>();
        for (const x of list) map.set(key(x), [...(map.get(key(x)) || []), x]);
        return [...map.values()];
    };
    const newest = (list: any[], key: (x: any) => string) => groupBy(list, key).map((x) => x[0]);
    const query = { where, include, orderBy: { createdAt: 'desc' } };

    if (input.kind === 'practice') {
        const found = newest(await prisma.practice.findMany(query), (p) =>
            [
                p.studentId,
                p.academicYear,
                p.professionalModule,
                p.practiceName,
                p.practiceType,
            ].join('|'),
        );
        const sets = groupBy(found, (p) =>
            [
                p.student.groupName,
                p.academicYear,
                p.professionalModule,
                p.practiceName,
                p.practiceType,
            ].join('|'),
        );
        for (const list of sets) {
            list.sort((a, b) => a.student.fio.localeCompare(b.student.fio, 'ru'));
            const { groupName } = list[0].student;
            const size = groupName
                ? await prisma.student.count({ where: { groupName } })
                : list.length;
            const title = practiceTemplate(list[0])[1];
            add(title, await practiceReport(list, size), groupName);
            add(`Отчет по студентам ${title}`, await practiceStudentsReport(list), groupName);
        }
    } else if (input.kind === 'grades') {
        let found = await prisma.grade.findMany({
            ...query,
            where: { ...where, ...(input.discipline ? { discipline: input.discipline } : {}) },
        });
        const course = found.filter((g: any) => /МДК|курсов/i.test(g.discipline));
        if (!input.discipline && course.length) found = course;
        for (const list of groupBy(found, (g) =>
            [g.student.groupName, g.discipline, g.academicYear].join('|'),
        )) {
            const { discipline, student } = list[0];
            add(
                `Аналитическая справка руководителя курсовой работы ${discipline}`,
                await courseworkReport({
                    department: student.department,
                    specialty: uniq(list.map((g) => g.student.specialty)).join(', '),
                    discipline,
                    total: new Set(list.map((g) => g.studentId)).size,
                }),
                `${student.groupName} ${list[0].academicYear}`,
            );
        }
    } else {
        const found = await prisma.giaResult.findMany({
            ...query,
            where: { ...scope, ...(input.examType ? { examType: input.examType } : {}) },
        });
        const results = newest(found, (r) => [r.studentId, r.academicYear, r.examType].join('|'));
        const year =
            input.academicYear ||
            uniq(results.map((r) => r.academicYear))
                .sort()
                .pop() ||
            '';
        const current = results.filter(
            (r) =>
                r.academicYear === year &&
                (!input.studentIds || input.studentIds.includes(r.studentId)),
        );
        if (current.length) {
            const inSample = current.every((r) =>
                SAMPLE_GIA.some((s) => r.student.specialty.includes(s.code)),
            );
            const specialties = uniq(current.map((r) => r.student.specialty));
            const past = results.filter(
                (r) => r.academicYear <= year && specialties.includes(r.student.specialty),
            );
            add(
                `Аналитический отчет по результатам ГИА ${year}`,
                inSample
                    ? await giaFullReport(current, year)
                    : await giaReport(
                          past,
                          uniq(current.map((r) => r.student.department)).join(', '),
                          year,
                      ),
            );
            const it = current.filter((r) => r.student.specialty.includes('09.02.07'));
            const web = (r: any) => /веб|web/i.test(`${r.student.specialty} ${r.student.profile}`);
            const program = (file: string, name: string) =>
                add(
                    name,
                    readFileSync(
                        fileURLToPath(
                            new URL(`../templates/praktika/${file}.docx`, import.meta.url),
                        ),
                    ),
                );
            if (it.some(web)) program('program-web', 'Программа ГИА Web');
            if (it.some((r) => !web(r))) program('program-prog', 'Программа ГИА программист');
        }
    }
    if (!files.length) throw new Error('За выбранный период нет данных для этих документов');
    if (files.length > 1) {
        const zip = new JSZip();
        files.forEach((f) => zip.file(f.name, f.data));
        const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
        const label = { grades: 'по успеваемости', practice: 'по практике', gia: 'по ГИА' };
        return [{ name: `Отчеты ${label[input.kind]}.zip`, data: data.toString('base64') }];
    }
    return files.map((f) => ({ name: f.name, data: f.data.toString('base64') }));
}
