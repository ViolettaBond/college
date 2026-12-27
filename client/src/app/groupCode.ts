export type GroupCodeInfo = {
    abbreviation: string;
    code: string;
    specialty: string;
    department: string;
    profile: string;
    matched: boolean;
};

const programs: Record<string, Omit<GroupCodeInfo, 'abbreviation' | 'matched'>> = {
    ИСП: {
        code: '09.02.07',
        specialty: 'Информационные системы и программирование',
        department: 'Кафедра информационных технологий',
        profile: '',
    },
    СА: {
        code: '09.02.06',
        specialty: 'Сетевое и системное администрирование',
        department: 'Кафедра информационных технологий',
        profile: '',
    },
    ПД: {
        code: '40.02.02',
        specialty: 'Правоохранительная деятельность',
        department: 'Кафедра права',
        profile: '',
    },
    АРХ: {
        code: '07.02.01',
        specialty: 'Архитектура',
        department: 'Кафедра урбанистики и архитектуры',
        profile: '',
    },
    ЗУ: {
        code: '21.02.19',
        specialty: 'Землеустройство',
        department: 'Кафедра урбанистики и архитектуры',
        profile: '',
    },
    ЗИО: {
        code: '21.02.05',
        specialty: 'Земельно-имущественные отношения',
        department: 'Кафедра урбанистики и архитектуры',
        profile: '',
    },
    ИИ: {
        code: '09.02.13',
        specialty: 'Интеграция решений с применением технологий искусственного интеллекта',
        department: 'Кафедра информационных технологий',
        profile: '',
    },
    РУП: {
        code: '09.02.11',
        specialty: 'Разработка и управление программным обеспечением',
        department: 'Кафедра информационных технологий',
        profile: '',
    },
    ИМС: {
        code: '08.02.15',
        specialty: 'Информационное моделирование в строительстве',
        department: 'Кафедра урбанистики и архитектуры',
        profile: '',
    },
    ИД: {
        code: '42.02.02',
        specialty: 'Издательское дело',
        department: 'Кафедра средств массовой информации',
        profile: '',
    },
};

const empty = (abbreviation = ''): GroupCodeInfo => ({
    abbreviation,
    code: '',
    specialty: '',
    department: '',
    profile: '',
    matched: false,
});

export function getGroupCode(groupName: string): GroupCodeInfo {
    const normalized = String(groupName || '')
        .normalize('NFKC')
        .toLocaleUpperCase('ru')
        .replace(/Ё/g, 'Е');
    const tokens = normalized.match(/[А-Я]{1,8}/g) || [];
    const abbreviation =
        tokens.find((token) => Boolean(programs[token])) ||
        tokens.find((token) => token.length >= 2) ||
        '';
    const known = programs[abbreviation];
    return known ? { abbreviation, ...known, matched: true } : empty(abbreviation);
}

export function getKnownGroupPrograms() {
    return Object.entries(programs).map(([abbreviation, program]) => ({
        abbreviation,
        ...program,
    }));
}
