import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
    Document,
    Paragraph,
    TextRun,
    Table,
    TableRow,
    TableCell,
    WidthType,
    AlignmentType,
    ShadingType,
    ImageRun,
    PageOrientation,
} from 'docx';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import multer from 'multer';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import nodemailer from 'nodemailer';
import { buildDocuments } from './praktikaReports.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
if (!process.env.DATABASE_URL?.trim()) {
    console.error(
        'Configuration error: DATABASE_URL is missing. Create server/.env from server/.env.example and set the PostgreSQL connection string.',
    );
    process.exit(1);
}
const prisma = new PrismaClient();
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));
const PORT = Number(process.env.PORT || 8000);
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-change-me';
type AppRole = 'ADMIN' | 'TEACHER' | 'ANALYST' | 'DIRECTOR';
type AuthUser = {
    id: string;
    role: AppRole;
    fullName: string;
    email: string;
    position: string;
    department: string;
    permissions: string[];
};
type AuthRequest = express.Request & { user?: AuthUser };
const isDepartmentHead = (user?: AuthUser) =>
    Boolean(user?.permissions?.includes('department_head') && user.department.trim());
const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
const normalizeDepartment = (value: string) =>
    String(value || '')
        .toLocaleLowerCase('ru')
        .replace(/^кафедра\s+/, '')
        .replace(/[^а-яёa-z0-9]/gi, '');
const isMissingMetadata = (value: unknown) => {
    const v = String(value ?? '')
        .trim()
        .toLocaleLowerCase('ru');
    return !v || ['—', '-', 'нет', 'не указано', 'не определено', 'не заполнено'].includes(v);
};
const sameDepartment = (a: string, b: string) =>
    Boolean(String(a || '').trim() && String(b || '').trim()) &&
    normalizeDepartment(a) === normalizeDepartment(b);
const departmentVariants = (value: string) => {
    const raw = String(value || '').trim();
    if (!raw) return [];
    const bare = raw.replace(/^кафедра\s+/i, '').trim();
    return [...new Set([raw, bare, `Кафедра ${bare}`])];
};
async function auth(req: AuthRequest, res: express.Response, next: express.NextFunction) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer '))
        return res.status(401).json({ message: 'Требуется авторизация' });
    try {
        const payload = jwt.verify(header.slice(7), JWT_SECRET) as { id: string };
        const user = await prisma.user.findUnique({
            where: { id: payload.id },
            select: {
                id: true,
                role: true,
                fullName: true,
                email: true,
                position: true,
                department: true,
                permissions: true,
            },
        });
        if (!user) return res.status(401).json({ message: 'Учётная запись не найдена' });
        req.user = { ...user, role: user.role as AppRole };
        next();
    } catch {
        return res.status(401).json({ message: 'Недействительный токен' });
    }
}
function requireRoles(...roles: AppRole[]) {
    return (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
        if (
            !req.user ||
            (!roles.includes(req.user.role) &&
                !(
                    req.user.role === 'TEACHER' &&
                    isDepartmentHead(req.user) &&
                    roles.includes('ANALYST')
                ))
        )
            return res.status(403).json({ message: 'У вашей роли нет прав на это действие' });
        next();
    };
}
function requireExactRoles(...roles: AppRole[]) {
    return (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
        if (!req.user || !roles.includes(req.user.role))
            return res.status(403).json({
                message: 'Это действие доступно только учебной части или системному администратору',
            });
        next();
    };
}
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 10000) / 100 : 0);
const yearQ = z.object({ year: z.string().optional() });
type GroupMetadata = {
    abbreviation: string;
    code: string;
    specialty: string;
    department: string;
    profile: string;
};
const knownGroupPrograms: Record<string, Omit<GroupMetadata, 'abbreviation'>> = {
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
function resolveGroupMetadata(groupName: string): GroupMetadata | null {
    const normalized = String(groupName || '')
        .normalize('NFKC')
        .toLocaleUpperCase('ru')
        .replace(/Ё/g, 'Е');
    const tokens = normalized.match(/[А-Я]{1,8}/g) || [];
    const abbreviation = tokens.find((token) => Boolean(knownGroupPrograms[token]));
    return abbreviation ? { abbreviation, ...knownGroupPrograms[abbreviation] } : null;
}
async function studentId(data: any, allowStudentUpdate = true, defaultDepartment = '') {
    const fio = String(data.fio || '').trim();
    if (!fio) throw new Error('ФИО студента обязательно');
    const groupName = String(data.groupName || '').trim();
    const detected = resolveGroupMetadata(groupName);
    const specialty = String(
        detected?.specialty || (!isMissingMetadata(data.specialty) ? data.specialty : '') || '',
    ).trim();
    const profile = String(
        detected?.profile || (!isMissingMetadata(data.profile) ? data.profile : '') || '',
    ).trim();
    const detectedDepartment = String(detected?.department || '').trim();
    if (
        defaultDepartment &&
        detectedDepartment &&
        normalizeDepartment(detectedDepartment) !== normalizeDepartment(defaultDepartment)
    )
        throw new Error(
            'Эта учебная группа относится к другому подразделению. Проверьте кафедру студента.',
        );
    const department = String(
        defaultDepartment ||
            detectedDepartment ||
            (!isMissingMetadata(data.department) ? data.department : '') ||
            '',
    ).trim();
    const existing = await prisma.student.findUnique({
        where: { fio_groupName: { fio, groupName } },
    });
    const updateData: any = {};
    if (existing) {
        if (isMissingMetadata(existing.specialty) && specialty) updateData.specialty = specialty;
        if (isMissingMetadata(existing.profile) && profile) updateData.profile = profile;
        if (isMissingMetadata(existing.department) && department)
            updateData.department = department;
    }
    return (
        await prisma.student.upsert({
            where: { fio_groupName: { fio, groupName } },
            update: updateData,
            create: { fio, groupName, specialty, profile, department },
        })
    ).id;
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'edu-analytics-api' }));
app.get('/api/auth/setup-status', async (_req, res) => {
    const users = await prisma.user.count();
    res.json({ initialized: users > 0, emailRecoveryEnabled: Boolean(process.env.SMTP_HOST) });
});
app.post('/api/auth/register', async (req, res) => {
    try {
        const data = z
            .object({
                email: z.string().email(),
                password: z.string().min(8),
                fullName: z.string().min(2),
            })
            .parse(req.body);
        const count = await prisma.user.count();
        if (count > 0)
            return res.status(403).json({
                message:
                    'Регистрация закрыта. Попросите администратора создать для вас учётную запись.',
            });
        const user = await prisma.user.create({
            data: {
                email: data.email.toLowerCase(),
                fullName: data.fullName.trim(),
                passwordHash: await bcrypt.hash(data.password, 12),
                role: 'ADMIN',
            },
        });
        res.status(201).json({ id: user.id, email: user.email, role: user.role });
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.post('/api/auth/login', async (req, res) => {
    const data = z.object({ email: z.string().email(), password: z.string() }).safeParse(req.body);
    if (!data.success) return res.status(400).json({ message: 'Проверьте логин и пароль' });
    const user = await prisma.user.findUnique({ where: { email: data.data.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(data.data.password, user.passwordHash)))
        return res.status(401).json({ message: 'Неверный логин или пароль' });
    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '8h' });
    res.json({
        token,
        user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    });
});
app.get('/api/auth/me', auth, async (req: AuthRequest, res) => res.json({ user: req.user }));
app.get('/api/profile', auth, async (req: AuthRequest, res) => res.json({ user: req.user }));
app.get('/api/profile/activity', auth, async (req: AuthRequest, res) =>
    res.json(
        await prisma.auditLog.findMany({
            where: { userId: req.user!.id },
            orderBy: { createdAt: 'desc' },
            take: 20,
            select: { id: true, action: true, entity: true, details: true, createdAt: true },
        }),
    ),
);
app.patch('/api/profile', auth, async (req: AuthRequest, res) => {
    try {
        const d = z.object({ fullName: z.string().min(2) }).parse(req.body);
        const user = await prisma.user.update({
            where: { id: req.user!.id },
            data: { fullName: d.fullName.trim() },
            select: {
                id: true,
                email: true,
                fullName: true,
                role: true,
                position: true,
                department: true,
                permissions: true,
            },
        });
        await prisma.auditLog.create({
            data: { userId: req.user!.id, action: 'UPDATE', entity: 'Profile' },
        });
        res.json({ user });
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.post('/api/profile/password', auth, async (req: AuthRequest, res) => {
    try {
        const d = z
            .object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) })
            .parse(req.body);
        const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
        if (!user || !(await bcrypt.compare(d.currentPassword, user.passwordHash)))
            return res.status(400).json({ message: 'Текущий пароль указан неверно' });
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: await bcrypt.hash(d.newPassword, 12) },
        });
        await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
        await prisma.auditLog.create({
            data: { userId: user.id, action: 'SECURITY', entity: 'Password' },
        });
        res.json({ message: 'Пароль успешно изменён' });
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.post('/api/auth/forgot-password', async (req, res) => {
    try {
        const d = z.object({ email: z.string().email() }).parse(req.body);
        const user = await prisma.user.findUnique({ where: { email: d.email.toLowerCase() } });
        const smtpHost = process.env.SMTP_HOST;
        if (!smtpHost)
            return res.status(503).json({
                message:
                    'Самостоятельное восстановление по почте ещё не настроено. Обратитесь к администратору.',
            });
        if (user && smtpHost) {
            const raw = randomBytes(32).toString('hex');
            await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
            await prisma.passwordResetToken.create({
                data: {
                    userId: user.id,
                    tokenHash: hashToken(raw),
                    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
                },
            });
            const transporter = nodemailer.createTransport({
                host: smtpHost,
                port: Number(process.env.SMTP_PORT || 587),
                secure: String(process.env.SMTP_SECURE || 'false') === 'true',
                auth: process.env.SMTP_USER
                    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
                    : undefined,
            });
            const link = `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/?reset=${raw}`;
            await transporter.sendMail({
                from: process.env.MAIL_FROM || process.env.SMTP_USER,
                to: user.email,
                subject: 'Восстановление пароля',
                text: `Для установки нового пароля откройте ссылку (действует 30 минут): ${link}`,
                html: `<p>Для установки нового пароля нажмите на ссылку. Она действует 30 минут.</p><p><a href="${link}">Установить новый пароль</a></p>`,
            });
        }
        res.json({
            message:
                'Если учётная запись с такой почтой существует и почтовая отправка настроена, инструкция отправлена.',
        });
    } catch (e: any) {
        console.error('Password recovery:', e);
        res.status(400).json({
            message:
                'Не удалось отправить письмо. Проверьте настройки почты или обратитесь к администратору.',
        });
    }
});
app.post('/api/auth/reset-password', async (req, res) => {
    try {
        const d = z
            .object({ token: z.string().min(20), newPassword: z.string().min(8) })
            .parse(req.body);
        const row = await prisma.passwordResetToken.findFirst({
            where: { tokenHash: hashToken(d.token), expiresAt: { gt: new Date() } },
        });
        if (!row)
            return res
                .status(400)
                .json({ message: 'Ссылка недействительна или срок её действия истёк' });
        await prisma.$transaction([
            prisma.user.update({
                where: { id: row.userId },
                data: { passwordHash: await bcrypt.hash(d.newPassword, 12) },
            }),
            prisma.passwordResetToken.deleteMany({ where: { userId: row.userId } }),
        ]);
        res.json({ message: 'Пароль изменён. Теперь войдите с новым паролем.' });
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.get('/api/users', auth, requireRoles('ADMIN'), async (_req, res) =>
    res.json(
        await prisma.user.findMany({
            select: {
                id: true,
                email: true,
                fullName: true,
                role: true,
                position: true,
                department: true,
                permissions: true,
                createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
        }),
    ),
);
app.post('/api/users', auth, requireRoles('ADMIN'), async (req: AuthRequest, res) => {
    try {
        const d = z
            .object({
                fullName: z.string().min(2),
                email: z.string().email(),
                password: z.string().min(8),
                role: z.enum(['ADMIN', 'TEACHER', 'ANALYST', 'DIRECTOR']),
                position: z.string().max(120).optional(),
                department: z.string().max(120).optional(),
                permissions: z.array(z.enum(['department_head'])).default([]),
            })
            .parse(req.body);
        if (d.role === 'TEACHER' && !d.department?.trim())
            return res.status(400).json({
                message:
                    'Для учётной записи преподавателя обязательно укажите кафедру или подразделение',
            });
        const user = await prisma.user.create({
            data: {
                fullName: d.fullName.trim(),
                email: d.email.toLowerCase(),
                passwordHash: await bcrypt.hash(d.password, 12),
                role: d.role,
                position: d.position || '',
                department: d.department || '',
                permissions: d.role === 'TEACHER' ? d.permissions : [],
            },
        });
        await prisma.auditLog.create({
            data: { userId: req.user!.id, action: 'CREATE', entity: 'User', entityId: user.id },
        });
        res.status(201).json({
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            position: user.position,
            department: user.department,
            permissions: user.permissions,
            createdAt: user.createdAt,
        });
    } catch (e: any) {
        res.status(400).json({
            message: e.code === 'P2002' ? 'Пользователь с такой почтой уже существует' : e.message,
        });
    }
});
app.patch('/api/users/:id', auth, requireRoles('ADMIN'), async (req: AuthRequest, res) => {
    try {
        const d = z
            .object({
                fullName: z.string().min(2).optional(),
                role: z.enum(['ADMIN', 'TEACHER', 'ANALYST', 'DIRECTOR']).optional(),
                position: z.string().max(120).optional(),
                department: z.string().max(120).optional(),
                permissions: z.array(z.enum(['department_head'])).optional(),
            })
            .refine((v) => Object.keys(v).length > 0)
            .parse(req.body);
        const target = await prisma.user.findUnique({ where: { id: req.params.id } });
        if (!target) return res.status(404).json({ message: 'Пользователь не найден' });
        const nextRole = d.role || target.role;
        const nextDepartment = d.department ?? target.department;
        if (nextRole === 'TEACHER' && !nextDepartment.trim())
            return res.status(400).json({
                message: 'Для преподавателя обязательно укажите кафедру или подразделение',
            });
        if (target.id === req.user?.id && d.role && d.role !== 'ADMIN')
            return res.status(400).json({
                message: 'Нельзя снять роль администратора со своей активной учётной записи',
            });
        if (
            target.role === 'ADMIN' &&
            d.role &&
            d.role !== 'ADMIN' &&
            (await prisma.user.count({ where: { role: 'ADMIN' } })) <= 1
        )
            return res
                .status(400)
                .json({ message: 'Нельзя понизить роль последнего администратора' });
        const updateData: any = { ...d };
        if (updateData.role && updateData.role !== 'TEACHER') updateData.permissions = [];
        const updated = await prisma.user.update({
            where: { id: req.params.id },
            data: updateData,
            select: {
                id: true,
                email: true,
                fullName: true,
                role: true,
                position: true,
                department: true,
                permissions: true,
                createdAt: true,
            },
        });
        await prisma.auditLog.create({
            data: { userId: req.user!.id, action: 'UPDATE', entity: 'User', entityId: updated.id },
        });
        res.json(updated);
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.post(
    '/api/users/:id/reset-password',
    auth,
    requireRoles('ADMIN'),
    async (req: AuthRequest, res) => {
        try {
            const d = z.object({ newPassword: z.string().min(8) }).parse(req.body);
            const target = await prisma.user.findUnique({ where: { id: req.params.id } });
            if (!target) return res.status(404).json({ message: 'Пользователь не найден' });
            await prisma.user.update({
                where: { id: target.id },
                data: { passwordHash: await bcrypt.hash(d.newPassword, 12) },
            });
            await prisma.passwordResetToken.deleteMany({ where: { userId: target.id } });
            await prisma.auditLog.create({
                data: {
                    userId: req.user!.id,
                    action: 'RESET_PASSWORD',
                    entity: 'User',
                    entityId: target.id,
                },
            });
            res.json({
                message:
                    'Пароль сброшен. Передайте сотруднику временный пароль безопасным способом.',
            });
        } catch (e: any) {
            res.status(400).json({ message: e.message });
        }
    },
);
app.delete('/api/users/:id', auth, requireRoles('ADMIN'), async (req: AuthRequest, res) => {
    try {
        if (req.params.id === req.user?.id)
            return res
                .status(400)
                .json({ message: 'Нельзя удалить собственную активную учётную запись' });
        const target = await prisma.user.findUnique({ where: { id: req.params.id } });
        if (!target) return res.status(404).json({ message: 'Пользователь не найден' });
        if (target.role === 'ADMIN' && (await prisma.user.count({ where: { role: 'ADMIN' } })) <= 1)
            return res.status(400).json({ message: 'Нельзя удалить последнего администратора' });
        await prisma.user.delete({ where: { id: req.params.id } });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'DELETE',
                entity: 'User',
                entityId: req.params.id,
            },
        });
        res.status(204).end();
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.get(
    '/api/students',
    auth,
    requireRoles('ADMIN', 'ANALYST', 'TEACHER'),
    async (req: AuthRequest, res) => {
        const teacher = req.user?.role === 'TEACHER';
        const students = await prisma.student.findMany({
            orderBy: { fio: 'asc' },
            ...(teacher
                ? {
                      include: {
                          grades: { where: { teacherId: req.user!.id }, select: { id: true } },
                          practices: { where: { createdById: req.user!.id }, select: { id: true } },
                      },
                  }
                : {}),
        });
        const visible: any[] = [];
        for (const raw of students as any[]) {
            const detected = resolveGroupMetadata(raw.groupName || '');
            const effectiveDepartment = !isMissingMetadata(raw.department)
                ? raw.department
                : detected?.department || '';
            const belongsToDepartment =
                teacher && sameDepartment(effectiveDepartment, req.user!.department);
            const hasOwnRecord =
                teacher && (raw.grades?.length || 0) + (raw.practices?.length || 0) > 0;
            if (teacher && !belongsToDepartment && !hasOwnRecord) continue;
            const updateData: any = {};
            if (isMissingMetadata(raw.specialty) && detected?.specialty)
                updateData.specialty = detected.specialty;
            if (isMissingMetadata(raw.profile) && detected?.profile)
                updateData.profile = detected.profile;
            if (isMissingMetadata(raw.department) && detected?.department)
                updateData.department = detected.department;
            const hydrated = Object.keys(updateData).length
                ? await prisma.student.update({ where: { id: raw.id }, data: updateData })
                : raw;
            const { grades, practices, ...student } = hydrated;
            visible.push(student);
        }
        res.json(visible);
    },
);
app.get(
    '/api/students/:id',
    auth,
    requireRoles('ADMIN', 'ANALYST', 'TEACHER'),
    async (req: AuthRequest, res) => {
        let student = await prisma.student.findUnique({
            where: { id: req.params.id },
            include: {
                grades: { orderBy: { createdAt: 'desc' } },
                practices: { orderBy: { createdAt: 'desc' } },
                gia: { orderBy: { createdAt: 'desc' } },
                attendance: {
                    orderBy: { attendanceDate: 'desc' },
                    include: { createdBy: { select: { fullName: true } } },
                },
            },
        });
        if (!student) return res.status(404).json({ message: 'Студент не найден' });
        const detected = resolveGroupMetadata(student.groupName || '');
        const effectiveDepartment = !isMissingMetadata(student.department)
            ? student.department
            : detected?.department || '';
        if (req.user?.role === 'TEACHER') {
            const hasDepartment = sameDepartment(effectiveDepartment, req.user.department);
            const hasOwnRecord =
                student.grades.some((g) => g.teacherId === req.user!.id) ||
                student.practices.some((p) => p.createdById === req.user!.id);
            if (!hasDepartment && !hasOwnRecord)
                return res
                    .status(403)
                    .json({ message: 'Нет доступа к карточке студента другого подразделения' });
        }
        const metadataUpdate: any = {};
        if (isMissingMetadata(student.specialty) && detected?.specialty)
            metadataUpdate.specialty = detected.specialty;
        if (isMissingMetadata(student.profile) && detected?.profile)
            metadataUpdate.profile = detected.profile;
        if (isMissingMetadata(student.department) && detected?.department)
            metadataUpdate.department = detected.department;
        if (Object.keys(metadataUpdate).length)
            student = await prisma.student.update({
                where: { id: student.id },
                data: metadataUpdate,
                include: {
                    grades: { orderBy: { createdAt: 'desc' } },
                    practices: { orderBy: { createdAt: 'desc' } },
                    gia: { orderBy: { createdAt: 'desc' } },
                    attendance: {
                        orderBy: { attendanceDate: 'desc' },
                        include: { createdBy: { select: { fullName: true } } },
                    },
                },
            });
        const averageGrade = student.grades.length
            ? Math.round(
                  (student.grades.reduce((sum, g) => sum + g.grade, 0) / student.grades.length) *
                      100,
              ) / 100
            : 0;
        const attendedHours = student.attendance
            .filter((a) => a.present)
            .reduce((sum, a) => sum + a.hours, 0);
        const missedHours = student.attendance
            .filter((a) => !a.present)
            .reduce((sum, a) => sum + a.hours, 0);
        const plannedHours = attendedHours + missedHours;
        const { attendance, ...studentData } = student;
        res.json({
            ...studentData,
            attendance,
            summary: {
                averageGrade,
                gradesCount: student.grades.length,
                attendedHours,
                missedHours,
                plannedHours,
                attendanceRate: plannedHours
                    ? Math.round((attendedHours / plannedHours) * 10000) / 100
                    : 0,
            },
        });
    },
);
app.post(
    '/api/students/:id/attendance',
    auth,
    requireRoles('TEACHER', 'ANALYST'),
    async (req: AuthRequest, res) => {
        try {
            const d = z
                .object({
                    attendanceDate: z.string().min(8),
                    subject: z.string().max(160).default(''),
                    hours: z.coerce.number().int().min(1).max(24),
                    present: z.boolean(),
                    note: z.string().max(500).default(''),
                })
                .parse(req.body);
            const student = await prisma.student.findUnique({ where: { id: req.params.id } });
            if (!student) return res.status(404).json({ message: 'Студент не найден' });
            if (req.user?.role === 'TEACHER') {
                const detected = resolveGroupMetadata(student.groupName || '');
                const effectiveDepartment = !isMissingMetadata(student.department)
                    ? student.department
                    : detected?.department || '';
                const sameDepartmentAccess = sameDepartment(
                    effectiveDepartment,
                    req.user.department,
                );
                const ownRelation =
                    (await prisma.grade.count({
                        where: { studentId: student.id, teacherId: req.user.id },
                    })) +
                        (await prisma.practice.count({
                            where: { studentId: student.id, createdById: req.user.id },
                        })) >
                    0;
                if (!sameDepartmentAccess && !ownRelation)
                    return res.status(403).json({
                        message: 'Можно отмечать посещение только у студентов своего подразделения',
                    });
            }
            const row = await prisma.attendanceRecord.create({
                data: {
                    studentId: student.id,
                    attendanceDate: new Date(d.attendanceDate),
                    subject: d.subject.trim(),
                    hours: d.hours,
                    present: d.present,
                    note: d.note.trim(),
                    createdById: req.user!.id,
                },
                include: { createdBy: { select: { fullName: true } } },
            });
            await prisma.auditLog.create({
                data: {
                    userId: req.user!.id,
                    action: 'CREATE',
                    entity: 'AttendanceRecord',
                    entityId: row.id,
                },
            });
            res.status(201).json(row);
        } catch (e: any) {
            res.status(400).json({ message: e.message || 'Не удалось сохранить посещаемость' });
        }
    },
);
app.post(
    '/api/students',
    auth,
    requireRoles('ANALYST', 'TEACHER'),
    async (req: AuthRequest, res) => {
        try {
            const id = await studentId(
                req.body,
                req.user?.role !== 'TEACHER',
                req.user?.role === 'TEACHER' ? req.user.department : '',
            );
            const created = await prisma.student.findUnique({ where: { id } });
            if (
                req.user?.role === 'TEACHER' &&
                !sameDepartment(created?.department || '', req.user.department || '')
            )
                return res.status(403).json({
                    message:
                        'Нельзя добавлять или переносить карточку студента из другого подразделения',
                });
            await prisma.auditLog.create({
                data: { userId: req.user!.id, action: 'CREATE', entity: 'Student', entityId: id },
            });
            res.status(201).json(created);
        } catch (e: any) {
            res.status(400).json({ message: e.message });
        }
    },
);
app.put(
    '/api/students/:id',
    auth,
    requireRoles('ANALYST', 'TEACHER'),
    async (req: AuthRequest, res) => {
        try {
            const d = z
                .object({
                    fio: z.string().min(2),
                    groupName: z.string().optional(),
                    specialty: z.string().optional(),
                    profile: z.string().optional(),
                    department: z.string().optional(),
                })
                .parse(req.body);
            const existing = await prisma.student.findUnique({ where: { id: req.params.id } });
            if (!existing) return res.status(404).json({ message: 'Студент не найден' });
            if (
                req.user?.role === 'TEACHER' &&
                !sameDepartment(existing.department, req.user.department || '')
            )
                return res.status(403).json({
                    message: 'Преподаватель может изменять карточки только своего подразделения',
                });
            const detected = resolveGroupMetadata(d.groupName || '');
            if (
                req.user?.role === 'TEACHER' &&
                detected?.department &&
                !sameDepartment(detected.department, existing.department)
            )
                return res.status(403).json({
                    message:
                        'Эта группа относится к другому подразделению. Обратитесь в учебную часть.',
                });
            const updated = await prisma.student.update({
                where: { id: req.params.id },
                data: {
                    fio: d.fio.trim(),
                    groupName: d.groupName || '',
                    specialty: detected?.specialty || d.specialty || existing.specialty,
                    profile: detected?.profile || d.profile || existing.profile,
                    department:
                        req.user?.role === 'TEACHER'
                            ? existing.department
                            : detected?.department || d.department || existing.department,
                },
            });
            await prisma.auditLog.create({
                data: {
                    userId: req.user!.id,
                    action: 'UPDATE',
                    entity: 'Student',
                    entityId: updated.id,
                },
            });
            res.json(updated);
        } catch (e: any) {
            res.status(400).json({ message: e.message });
        }
    },
);
app.delete('/api/students/:id', auth, requireRoles('ANALYST'), async (req: AuthRequest, res) => {
    try {
        const existing = await prisma.student.findUnique({ where: { id: req.params.id } });
        if (!existing) return res.status(404).json({ message: 'Студент не найден' });
        if (
            req.user?.role !== 'ADMIN' &&
            req.user?.role !== 'ANALYST' &&
            (!isDepartmentHead(req.user) ||
                !sameDepartment(existing.department, req.user?.department || ''))
        )
            return res
                .status(403)
                .json({ message: 'Нет доступа к студенту другого подразделения' });
        await prisma.student.delete({ where: { id: req.params.id } });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'DELETE',
                entity: 'Student',
                entityId: req.params.id,
            },
        });
        res.status(204).end();
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.get(
    '/api/grades',
    auth,
    requireRoles('ADMIN', 'TEACHER', 'ANALYST'),
    async (req: AuthRequest, res) => {
        const where: any = {};
        if (req.query.year) where.academicYear = String(req.query.year);
        if (req.user?.role === 'TEACHER') {
            if (isDepartmentHead(req.user))
                where.student = { department: { in: departmentVariants(req.user.department) } };
            else where.teacherId = req.user.id;
        }
        res.json(
            await prisma.grade.findMany({
                where,
                include: { student: true },
                orderBy: { createdAt: 'desc' },
            }),
        );
    },
);
app.post('/api/grades', auth, requireRoles('TEACHER'), async (req: AuthRequest, res) => {
    try {
        const d = z
            .object({
                fio: z.string().min(2),
                groupName: z.string().optional(),
                specialty: z.string().optional(),
                profile: z.string().optional(),
                department: z.string().optional(),
                academicYear: z.string().min(4),
                semester: z.string().optional(),
                discipline: z.string().min(2),
                teacherName: z.string().optional(),
                assessmentDate: z.string().optional(),
                grade: z.coerce.number().int().min(2).max(5),
            })
            .parse(req.body);
        if (!req.user?.department.trim())
            return res.status(403).json({
                message:
                    'В профиле преподавателя не указано подразделение. Обратитесь к системному администратору.',
            });
        const id = await studentId(d, false, req.user.department);
        const linkedStudent = await prisma.student.findUnique({ where: { id } });
        if (!sameDepartment(linkedStudent?.department || '', req.user.department))
            return res.status(403).json({
                message:
                    'Можно выставлять оценки только студентам своего подразделения. Проверьте кафедру студента.',
            });
        const row = await prisma.grade.create({
            data: {
                studentId: id,
                academicYear: d.academicYear,
                semester: d.semester,
                discipline: d.discipline,
                teacherName:
                    req.user?.role === 'TEACHER'
                        ? req.user.fullName
                        : d.teacherName || req.user?.fullName || '',
                assessmentDate: d.assessmentDate ? new Date(d.assessmentDate) : undefined,
                grade: d.grade,
                teacherId: req.user?.id,
            },
        });
        await prisma.auditLog.create({
            data: { userId: req.user?.id, action: 'CREATE', entity: 'Grade', entityId: row.id },
        });
        res.status(201).json(row);
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.put('/api/grades/:id', auth, async (req: AuthRequest, res) => {
    try {
        const existing = await prisma.grade.findUnique({ where: { id: req.params.id } });
        if (!existing) return res.status(404).json({ message: 'Запись не найдена' });
        const departmentAccess =
            isDepartmentHead(req.user) &&
            Boolean(
                await prisma.student.count({
                    where: {
                        id: existing.studentId,
                        department: { in: departmentVariants(req.user!.department) },
                    },
                }),
            );
        const ownTeacherRecord =
            req.user?.role === 'TEACHER' &&
            !isDepartmentHead(req.user) &&
            existing.teacherId === req.user.id;
        if (!(req.user?.role === 'TEACHER' && (ownTeacherRecord || departmentAccess)))
            return res.status(403).json({
                message: 'Оценки могут изменять только преподаватель или заведующий своей кафедры',
            });
        const d = z
            .object({
                fio: z.string().min(2),
                groupName: z.string().optional(),
                specialty: z.string().optional(),
                profile: z.string().optional(),
                department: z.string().optional(),
                grade: z.coerce.number().int().min(2).max(5),
                discipline: z.string().min(2),
                academicYear: z.string().min(4),
                semester: z.string().optional(),
                teacherName: z.string().optional(),
                assessmentDate: z.string().optional(),
            })
            .parse(req.body);
        if (req.user?.role === 'TEACHER' && isDepartmentHead(req.user)) {
            const detected = resolveGroupMetadata(d.groupName || '');
            if (detected?.department && !sameDepartment(detected.department, req.user.department))
                return res.status(403).json({
                    message:
                        'Эта учебная группа относится к другому подразделению. Оценку и карточку студента нельзя переносить в чужую кафедру.',
                });
            const studentUpdate: any = { fio: d.fio.trim(), groupName: (d.groupName || '').trim() };
            if (detected?.specialty) studentUpdate.specialty = detected.specialty;
            else if (d.specialty?.trim()) studentUpdate.specialty = d.specialty.trim();
            if (detected?.profile) studentUpdate.profile = detected.profile;
            else if (d.profile?.trim()) studentUpdate.profile = d.profile.trim();
            await prisma.student.update({ where: { id: existing.studentId }, data: studentUpdate });
        }
        const updated = await prisma.grade.update({
            where: { id: req.params.id },
            data: {
                grade: d.grade,
                discipline: d.discipline,
                academicYear: d.academicYear,
                semester: d.semester || '',
                teacherName: req.user?.role === 'TEACHER' ? req.user.fullName : d.teacherName || '',
                assessmentDate: d.assessmentDate ? new Date(d.assessmentDate) : null,
            },
        });
        await prisma.auditLog.create({
            data: { userId: req.user!.id, action: 'UPDATE', entity: 'Grade', entityId: updated.id },
        });
        res.json(updated);
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.delete('/api/grades/:id', auth, async (req: AuthRequest, res) => {
    try {
        const existing = await prisma.grade.findUnique({ where: { id: req.params.id } });
        if (!existing) return res.status(404).json({ message: 'Запись не найдена' });
        const departmentAccess =
            isDepartmentHead(req.user) &&
            Boolean(
                await prisma.student.count({
                    where: {
                        id: existing.studentId,
                        department: { in: departmentVariants(req.user!.department) },
                    },
                }),
            );
        const ownTeacherRecord =
            req.user?.role === 'TEACHER' &&
            !isDepartmentHead(req.user) &&
            existing.teacherId === req.user.id;
        if (!(req.user?.role === 'TEACHER' && (ownTeacherRecord || departmentAccess)))
            return res.status(403).json({
                message: 'Оценки могут удалять только преподаватель или заведующий своей кафедры',
            });
        await prisma.grade.delete({ where: { id: req.params.id } });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'DELETE',
                entity: 'Grade',
                entityId: req.params.id,
            },
        });
        res.status(204).end();
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.get(
    '/api/practices',
    auth,
    requireRoles('ADMIN', 'TEACHER', 'ANALYST'),
    async (req: AuthRequest, res) => {
        const where: any = {};
        if (req.query.year) where.academicYear = String(req.query.year);
        if (req.user?.role === 'TEACHER') {
            if (isDepartmentHead(req.user))
                where.student = { department: { in: departmentVariants(req.user.department) } };
            else where.createdById = req.user.id;
        }
        res.json(
            await prisma.practice.findMany({
                where,
                include: { student: true },
                orderBy: { createdAt: 'desc' },
            }),
        );
    },
);
app.post(
    '/api/practices',
    auth,
    requireRoles('ANALYST', 'TEACHER'),
    async (req: AuthRequest, res) => {
        try {
            const d = z
                .object({
                    fio: z.string().min(2),
                    groupName: z.string().optional(),
                    specialty: z.string().optional(),
                    profile: z.string().optional(),
                    department: z.string().optional(),
                    academicYear: z.string().min(4),
                    practiceType: z.string(),
                    practiceName: z.string().min(2),
                    professionalModule: z.string().optional(),
                    hours: z.coerce.number().int().min(0).optional(),
                    startDate: z.string().optional(),
                    endDate: z.string().optional(),
                    base: z.string().optional(),
                    admitted: z.boolean(),
                    startedOnTime: z.boolean(),
                    completed: z.boolean(),
                    attendanceRate: z.coerce.number().min(0).max(100),
                    workCompletion: z.string().optional(),
                    documentationQuality: z.string().optional(),
                    docsOnTime: z.boolean(),
                    supervisorGrade: z.preprocess(
                        (v) => (v === '' ? undefined : v),
                        z.coerce.number().int().min(2).max(5).optional(),
                    ),
                    okLevel: z.string().optional(),
                    pkLevel: z.string().optional(),
                    supervisor: z.string().optional(),
                    laborDiscipline: z.string().optional(),
                    safetyCompliance: z.string().optional(),
                })
                .parse(req.body);
            const id = await studentId(
                d,
                req.user?.role !== 'TEACHER',
                req.user?.role === 'TEACHER' ? req.user.department : '',
            );
            const linkedStudent = await prisma.student.findUnique({ where: { id } });
            if (
                req.user?.role === 'TEACHER' &&
                req.user.department &&
                !sameDepartment(linkedStudent?.department || '', req.user.department)
            )
                return res.status(403).json({
                    message:
                        'Карточка студента не привязана к вашему подразделению. Попросите администратора или учебную часть проверить кафедру студента.',
                });
            const { fio, groupName, specialty, profile, department, ...fields } = d;
            const row = await prisma.practice.create({
                data: {
                    ...fields,
                    studentId: id,
                    startDate: d.startDate ? new Date(d.startDate) : undefined,
                    endDate: d.endDate ? new Date(d.endDate) : undefined,
                    createdById: req.user?.id,
                },
            });
            await prisma.auditLog.create({
                data: {
                    userId: req.user!.id,
                    action: 'CREATE',
                    entity: 'Practice',
                    entityId: row.id,
                },
            });
            res.status(201).json(row);
        } catch (e: any) {
            res.status(400).json({ message: e.message });
        }
    },
);
app.put('/api/practices/:id', auth, async (req: AuthRequest, res) => {
    try {
        const existing = await prisma.practice.findUnique({ where: { id: req.params.id } });
        if (!existing) return res.status(404).json({ message: 'Запись не найдена' });
        const departmentAccess =
            isDepartmentHead(req.user) &&
            Boolean(
                await prisma.student.count({
                    where: {
                        id: existing.studentId,
                        department: { in: departmentVariants(req.user!.department) },
                    },
                }),
            );
        const ownTeacherRecord =
            req.user?.role === 'TEACHER' &&
            !isDepartmentHead(req.user) &&
            existing.createdById === req.user.id;
        if (
            req.user?.role !== 'ANALYST' &&
            !(req.user?.role === 'TEACHER' && (ownTeacherRecord || departmentAccess))
        )
            return res.status(403).json({
                message: 'Можно изменять только собственные записи или записи своей кафедры',
            });
        const d = z
            .object({
                fio: z.string().min(2),
                groupName: z.string().optional(),
                specialty: z.string().optional(),
                profile: z.string().optional(),
                department: z.string().optional(),
                academicYear: z.string().min(4),
                practiceType: z.string(),
                practiceName: z.string().min(2),
                professionalModule: z.string().optional(),
                hours: z.coerce.number().int().min(0).optional(),
                startDate: z.string().optional(),
                endDate: z.string().optional(),
                base: z.string().optional(),
                admitted: z.boolean(),
                startedOnTime: z.boolean(),
                completed: z.boolean(),
                attendanceRate: z.coerce.number().min(0).max(100),
                workCompletion: z.string().optional(),
                documentationQuality: z.string().optional(),
                docsOnTime: z.boolean(),
                supervisorGrade: z.preprocess(
                    (v) => (v === '' ? undefined : v),
                    z.coerce.number().int().min(2).max(5).optional(),
                ),
                okLevel: z.string().optional(),
                pkLevel: z.string().optional(),
                supervisor: z.string().optional(),
                laborDiscipline: z.string().optional(),
                safetyCompliance: z.string().optional(),
            })
            .parse(req.body);
        if (req.user?.role !== 'TEACHER' || isDepartmentHead(req.user)) {
            const detected = resolveGroupMetadata(d.groupName || '');
            if (
                req.user?.role === 'TEACHER' &&
                detected?.department &&
                !sameDepartment(detected.department, req.user.department)
            )
                return res
                    .status(403)
                    .json({ message: 'Эта учебная группа относится к другому подразделению.' });
            const studentUpdate: any = { fio: d.fio.trim(), groupName: (d.groupName || '').trim() };
            if (detected?.specialty) studentUpdate.specialty = detected.specialty;
            else if (d.specialty?.trim()) studentUpdate.specialty = d.specialty.trim();
            if (detected?.profile) studentUpdate.profile = detected.profile;
            else if (d.profile?.trim()) studentUpdate.profile = d.profile.trim();
            if (detected?.department && req.user?.role !== 'TEACHER')
                studentUpdate.department = detected.department;
            await prisma.student.update({ where: { id: existing.studentId }, data: studentUpdate });
        }
        const { fio, groupName, specialty, profile, department, ...fields } = d;
        const data: any = {
            ...fields,
            startDate: d.startDate ? new Date(d.startDate) : null,
            endDate: d.endDate ? new Date(d.endDate) : null,
        };
        const updated = await prisma.practice.update({ where: { id: req.params.id }, data });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'UPDATE',
                entity: 'Practice',
                entityId: updated.id,
            },
        });
        res.json(updated);
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.delete('/api/practices/:id', auth, async (req: AuthRequest, res) => {
    try {
        const existing = await prisma.practice.findUnique({ where: { id: req.params.id } });
        if (!existing) return res.status(404).json({ message: 'Запись не найдена' });
        const departmentAccess =
            isDepartmentHead(req.user) &&
            Boolean(
                await prisma.student.count({
                    where: {
                        id: existing.studentId,
                        department: { in: departmentVariants(req.user!.department) },
                    },
                }),
            );
        const ownTeacherRecord =
            req.user?.role === 'TEACHER' &&
            !isDepartmentHead(req.user) &&
            existing.createdById === req.user.id;
        if (
            req.user?.role !== 'ANALYST' &&
            !(req.user?.role === 'TEACHER' && (ownTeacherRecord || departmentAccess))
        )
            return res.status(403).json({
                message: 'Можно удалять только собственные записи или записи своей кафедры',
            });
        await prisma.practice.delete({ where: { id: req.params.id } });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'DELETE',
                entity: 'Practice',
                entityId: req.params.id,
            },
        });
        res.status(204).end();
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.get('/api/gia', auth, requireRoles('ANALYST'), async (req: AuthRequest, res) => {
    const where: any = req.query.year ? { academicYear: String(req.query.year) } : {};
    if (req.user?.role === 'TEACHER' && isDepartmentHead(req.user))
        where.student = { department: { in: departmentVariants(req.user.department) } };
    res.json(
        await prisma.giaResult.findMany({
            where,
            include: { student: true },
            orderBy: { createdAt: 'desc' },
        }),
    );
});
app.post('/api/gia', auth, requireRoles('ANALYST'), async (req: AuthRequest, res) => {
    try {
        const d = z
            .object({
                fio: z.string().min(2),
                groupName: z.string().optional(),
                specialty: z.string().optional(),
                profile: z.string().optional(),
                department: z.string().optional(),
                academicYear: z.string().min(4),
                examType: z.string(),
                examDate: z.string().optional(),
                admitted: z.boolean(),
                attended: z.boolean(),
                grade: z.preprocess(
                    (v) => (v === '' || v === null ? null : v),
                    z.coerce.number().int().min(2).max(5).nullable(),
                ),
                honors: z.boolean(),
                diplomaReceived: z.boolean(),
            })
            .parse(req.body);
        const id = await studentId(
            d,
            req.user?.role !== 'TEACHER',
            req.user?.role === 'TEACHER' ? req.user.department : '',
        );
        const linkedStudent = await prisma.student.findUnique({ where: { id } });
        if (
            req.user?.role === 'TEACHER' &&
            req.user.department &&
            !sameDepartment(linkedStudent?.department || '', req.user.department)
        )
            return res
                .status(403)
                .json({ message: 'Нельзя вносить результат ГИА студенту другого подразделения' });
        const { fio, groupName, specialty, profile, department, ...fields } = d;
        const row = await prisma.giaResult.create({
            data: {
                ...fields,
                studentId: id,
                examDate: d.examDate ? new Date(d.examDate) : undefined,
            },
        });
        await prisma.auditLog.create({
            data: { userId: req.user!.id, action: 'CREATE', entity: 'GiaResult', entityId: row.id },
        });
        res.status(201).json(row);
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.put('/api/gia/:id', auth, requireRoles('ANALYST'), async (req: AuthRequest, res) => {
    try {
        const d = z
            .object({
                fio: z.string().min(2),
                groupName: z.string().optional(),
                specialty: z.string().optional(),
                profile: z.string().optional(),
                department: z.string().optional(),
                academicYear: z.string().min(4),
                examType: z.string(),
                examDate: z.string().optional(),
                admitted: z.boolean(),
                attended: z.boolean(),
                grade: z.preprocess(
                    (v) => (v === '' || v === null ? null : v),
                    z.coerce.number().int().min(2).max(5).nullable(),
                ),
                honors: z.boolean(),
                diplomaReceived: z.boolean(),
            })
            .parse(req.body);
        const existing = await prisma.giaResult.findUnique({ where: { id: req.params.id } });
        if (!existing) return res.status(404).json({ message: 'Запись не найдена' });
        const student = await prisma.student.findUnique({ where: { id: existing.studentId } });
        if (
            req.user?.role === 'TEACHER' &&
            (!isDepartmentHead(req.user) ||
                !sameDepartment(student?.department || '', req.user.department))
        )
            return res.status(403).json({ message: 'Нет доступа к записи другой кафедры' });
        const detected = resolveGroupMetadata(d.groupName || '');
        if (
            req.user?.role === 'TEACHER' &&
            detected?.department &&
            !sameDepartment(detected.department, req.user.department)
        )
            return res
                .status(403)
                .json({ message: 'Эта учебная группа относится к другому подразделению.' });
        const studentUpdate: any = { fio: d.fio.trim(), groupName: (d.groupName || '').trim() };
        if (detected?.specialty) studentUpdate.specialty = detected.specialty;
        else if (d.specialty?.trim()) studentUpdate.specialty = d.specialty.trim();
        if (detected?.profile) studentUpdate.profile = detected.profile;
        else if (d.profile?.trim()) studentUpdate.profile = d.profile.trim();
        if (detected?.department && req.user?.role !== 'TEACHER')
            studentUpdate.department = detected.department;
        await prisma.student.update({ where: { id: existing.studentId }, data: studentUpdate });
        const { fio, groupName, specialty, profile, department, ...fields } = d;
        const updated = await prisma.giaResult.update({
            where: { id: req.params.id },
            data: { ...fields, examDate: d.examDate ? new Date(d.examDate) : null },
        });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'UPDATE',
                entity: 'GiaResult',
                entityId: updated.id,
            },
        });
        res.json(updated);
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
app.delete('/api/gia/:id', auth, requireRoles('ANALYST'), async (req: AuthRequest, res) => {
    try {
        const existing = await prisma.giaResult.findUnique({
            where: { id: req.params.id },
            include: { student: true },
        });
        if (!existing) return res.status(404).json({ message: 'Запись не найдена' });
        if (
            req.user?.role === 'TEACHER' &&
            (!isDepartmentHead(req.user) ||
                !sameDepartment(existing.student.department, req.user.department))
        )
            return res.status(403).json({ message: 'Нет доступа к записи другой кафедры' });
        await prisma.giaResult.delete({ where: { id: req.params.id } });
        await prisma.auditLog.create({
            data: {
                userId: req.user!.id,
                action: 'DELETE',
                entity: 'GiaResult',
                entityId: req.params.id,
            },
        });
        res.status(204).end();
    } catch (e: any) {
        res.status(400).json({ message: e.message });
    }
});
function decodeUploadFilename(name: string) {
    if (/[ÃÂÐÑ]|[\u0080-\u009f]/.test(name)) {
        try {
            return Buffer.from(name, 'latin1').toString('utf8');
        } catch {
            return name;
        }
    }
    return name;
}
const importUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 12 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const ext = file.originalname.toLowerCase().split('.').pop();
        if (!['pdf', 'docx'].includes(ext || ''))
            return cb(new Error('Поддерживаются только файлы PDF и DOCX'));
        cb(null, true);
    },
});
type ImportKind = 'grades' | 'students' | 'practice' | 'gia';
function importPermission(user: AuthUser | undefined, kind: ImportKind) {
    if (!user) return false;
    if (kind === 'grades') return user.role === 'TEACHER';
    if (kind === 'students') return user.role === 'ANALYST' || user.role === 'TEACHER';
    if (kind === 'practice') return user.role === 'ANALYST' || user.role === 'TEACHER';
    return user.role === 'ANALYST' || (user.role === 'TEACHER' && isDepartmentHead(user));
}
function normalizeImportLine(value: string) {
    return value
        .replace(/\u00a0/g, ' ')
        .replace(/[|;]/g, '\t')
        .trim();
}
function findImportName(value: string) {
    const match = value.match(
        /(?:^|\s)([А-ЯЁ][а-яё-]+\s+[А-ЯЁ][а-яё-]+(?:\s+[А-ЯЁ][а-яё-]+)?)(?=\s|$)/u,
    );
    return match?.[1]?.replace(/\s+/g, ' ').trim() || '';
}
function findImportGroup(value: string) {
    const match = value.match(/(?:\d{2}[- ]?)?[А-ЯЁA-Z]{1,6}[- ]?\d{1,2}(?:[/. -]\d{1,2})?/iu);
    return match?.[0]?.replace(/\s+/g, '').trim() || '';
}
function parseImportRows(kind: ImportKind, text: string) {
    const lines = text.split(/\r?\n/).map(normalizeImportLine).filter(Boolean);
    const rows: any[] = [];
    for (const rawLine of lines) {
        const line = rawLine.replace(/^\s*\d+[.)]\s*/, '').trim();
        if (/^(фио|ф\.и\.о|студент|обучающийся|№|ведомость|дисциплина)/iu.test(line)) continue;
        if (kind === 'grades') {
            const gradeMatch = line.match(/(?:^|\s)([2-5])(?:\s|$)/);
            const fio = findImportName(line);
            if (fio && gradeMatch)
                rows.push({ fio, grade: Number(gradeMatch[1]), groupName: findImportGroup(line) });
            continue;
        }
        const cells = line
            .split(/\t+|\s{2,}/)
            .map((x) => x.trim())
            .filter(Boolean);
        const fio = findImportName(line) || findImportName(cells[0] || '');
        if (!fio) continue;
        const groupName = findImportGroup(line) || cells.map(findImportGroup).find(Boolean) || '';
        if (kind === 'students') {
            rows.push({ fio, groupName });
        } else if (kind === 'practice') {
            const practiceName =
                cells.find(
                    (x) =>
                        x !== fio &&
                        !findImportGroup(x) &&
                        x.length > 3 &&
                        !/^\d+([.,]\d+)?%?$/.test(x),
                ) || '';
            const hoursMatch = line.match(/(?:^|\s)(\d{1,3})\s*(?:ч\.?|час(?:а|ов)?)?(?:\s|$)/iu);
            const attendanceMatch = line.match(/(\d{1,3}(?:[.,]\d+)?)\s*%/u);
            const notAdmitted = /не\s+допущ/iu.test(line);
            const notCompleted = /не\s+(?:заверш|пройден|выполн)/iu.test(line);
            const completed =
                /(?:завершен|завершена|пройден|пройдена|выполнен|выполнена)/iu.test(line) &&
                !notCompleted;
            rows.push({
                fio,
                groupName,
                practiceName,
                hours: hoursMatch ? Number(hoursMatch[1]) : 0,
                attendanceRate: attendanceMatch ? Number(attendanceMatch[1].replace(',', '.')) : 0,
                admitted: !notAdmitted,
                startedOnTime: !/опоздал|с опозданием/iu.test(line),
                completed,
                docsOnTime: /документы\s+сданы\s+вовремя/iu.test(line),
            });
        } else {
            const gradeMatch = line.match(/(?:^|\s)([2-5])(?:\s|$)/);
            const notAdmitted = /не\s+допущ/iu.test(line);
            const notAttended = /не\s+(?:явился|явилась|участвовал|участвовала)/iu.test(line);
            const notDiploma = /диплом\s+не\s+(?:получен|выдан)/iu.test(line);
            rows.push({
                fio,
                groupName,
                grade: gradeMatch ? Number(gradeMatch[1]) : null,
                admitted: !notAdmitted,
                attended: !notAttended,
                honors: /диплом\s+с\s+отличием/iu.test(line),
                diplomaReceived: !notDiploma,
            });
        }
    }
    return rows;
}
app.post(
    '/api/import/preview',
    auth,
    importUpload.single('file'),
    async (req: AuthRequest, res) => {
        try {
            const kind = String(req.query.kind || 'grades') as ImportKind;
            if (!['grades', 'students', 'practice', 'gia'].includes(kind))
                return res.status(400).json({ message: 'Неизвестный тип импорта' });
            if (!importPermission(req.user, kind))
                return res
                    .status(403)
                    .json({ message: 'У вашей роли нет прав на импорт этого раздела' });
            if (!req.file) return res.status(400).json({ message: 'Выберите PDF или DOCX-файл' });
            const safeFileName = decodeUploadFilename(req.file.originalname);
            const ext = safeFileName.toLowerCase().split('.').pop();
            let text = '';
            if (ext === 'docx') {
                const result = await mammoth.extractRawText({ buffer: req.file.buffer });
                text = result.value || '';
            } else {
                const result = await pdfParse(req.file.buffer);
                text = result.text || '';
            }
            const rows = parseImportRows(kind, text);
            res.json({
                fileName: safeFileName,
                characters: text.length,
                lines: text.split(/\r?\n/).filter(Boolean).length,
                rows,
                text: text.slice(0, 30000),
                scanned: ext === 'pdf' && text.trim().length < 30,
                kind,
            });
        } catch (e: any) {
            res.status(400).json({ message: e.message || 'Не удалось прочитать документ' });
        }
    },
);
app.post('/api/import/save', auth, async (req: AuthRequest, res) => {
    try {
        const kind = String(req.body?.kind || '') as ImportKind;
        if (!['grades', 'students', 'practice', 'gia'].includes(kind))
            return res.status(400).json({ message: 'Неизвестный тип импорта' });
        if (!importPermission(req.user, kind))
            return res
                .status(403)
                .json({ message: 'У вашей роли нет прав на импорт этого раздела' });
        const common = z
            .object({
                kind: z.enum(['grades', 'students', 'practice', 'gia']),
                academicYear: z.string().optional(),
                groupName: z.string().optional(),
                discipline: z.string().optional(),
                semester: z.string().optional(),
                practiceName: z.string().optional(),
                practiceType: z.string().optional(),
                examType: z.string().optional(),
                rows: z.array(z.record(z.any())).min(1).max(500),
            })
            .parse(req.body);
        if (kind === 'grades' && !common.discipline?.trim())
            return res.status(400).json({ message: 'Укажите дисциплину перед импортом' });
        if (
            (kind === 'grades' || kind === 'practice' || kind === 'gia') &&
            !common.academicYear?.trim()
        )
            return res.status(400).json({ message: 'Укажите учебный год' });
        if (
            kind === 'practice' &&
            !common.practiceName?.trim() &&
            !common.rows.some((r: any) => String(r.practiceName || '').trim())
        )
            return res.status(400).json({ message: 'Укажите название практики' });
        if (kind === 'gia' && !common.examType?.trim())
            return res.status(400).json({ message: 'Укажите вид ГИА' });
        if (req.user?.role === 'TEACHER' && !req.user.department.trim())
            return res.status(403).json({
                message:
                    'В профиле преподавателя не указана кафедра. Обратитесь к системному администратору.',
            });
        const imported = await prisma.$transaction(
            async (tx: any) => {
                let count = 0;
                for (const row of common.rows as any[]) {
                    const fio = String(row.fio || '').trim();
                    if (fio.length < 4) continue;
                    const groupName = String(row.groupName || common.groupName || '').trim();
                    const detected = resolveGroupMetadata(groupName);
                    if (
                        req.user?.role === 'TEACHER' &&
                        detected?.department &&
                        !sameDepartment(detected.department, req.user.department)
                    )
                        throw new Error(`Группа ${groupName} относится к другому подразделению`);
                    const key = { fio, groupName };
                    const existing = await tx.student.findUnique({ where: { fio_groupName: key } });
                    if (
                        existing &&
                        req.user?.role === 'TEACHER' &&
                        !sameDepartment(existing.department, req.user.department)
                    )
                        throw new Error(`Студент ${fio} относится к другому подразделению`);
                    const department =
                        req.user?.role === 'TEACHER'
                            ? req.user.department
                            : detected?.department || String(row.department || '');
                    const data: any = {};
                    if (
                        isMissingMetadata(existing?.specialty) &&
                        (detected?.specialty || row.specialty)
                    )
                        data.specialty = detected?.specialty || String(row.specialty);
                    if (isMissingMetadata(existing?.department) && department)
                        data.department = department;
                    if (isMissingMetadata(existing?.profile) && (detected?.profile || row.profile))
                        data.profile = detected?.profile || String(row.profile);
                    const student = existing
                        ? await tx.student.update({ where: { id: existing.id }, data })
                        : await tx.student.create({
                              data: {
                                  ...key,
                                  specialty: detected?.specialty || String(row.specialty || ''),
                                  profile: detected?.profile || String(row.profile || ''),
                                  department,
                              },
                          });
                    if (kind === 'students') {
                        count++;
                        continue;
                    }
                    if (kind === 'grades') {
                        const grade = Number(row.grade);
                        if (![2, 3, 4, 5].includes(grade)) continue;
                        await tx.grade.create({
                            data: {
                                studentId: student.id,
                                academicYear: common.academicYear!,
                                discipline: common.discipline!.trim(),
                                semester: common.semester || '',
                                teacherId: req.user!.role === 'TEACHER' ? req.user!.id : null,
                                teacherName: req.user!.fullName,
                                grade,
                            },
                        });
                    } else if (kind === 'practice') {
                        await tx.practice.create({
                            data: {
                                studentId: student.id,
                                academicYear: common.academicYear!,
                                practiceName: String(
                                    row.practiceName || common.practiceName || 'Практика',
                                ).trim(),
                                practiceType: String(
                                    row.practiceType || common.practiceType || 'Учебная',
                                ),
                                hours: Math.max(0, Number(row.hours) || 0),
                                admitted: row.admitted !== false,
                                startedOnTime: row.startedOnTime !== false,
                                completed: row.completed === true,
                                attendanceRate: Math.min(
                                    100,
                                    Math.max(0, Number(row.attendanceRate) || 0),
                                ),
                                docsOnTime: row.docsOnTime === true,
                                createdById: req.user!.id,
                            },
                        });
                    } else {
                        const parsedGrade =
                            row.grade === null || row.grade === '' || row.grade === undefined
                                ? null
                                : Number(row.grade);
                        await tx.giaResult.create({
                            data: {
                                studentId: student.id,
                                academicYear: common.academicYear!,
                                examType: String(row.examType || common.examType || 'ГИА'),
                                grade:
                                    parsedGrade !== null && [2, 3, 4, 5].includes(parsedGrade)
                                        ? parsedGrade
                                        : null,
                                admitted: row.admitted !== false,
                                attended: row.attended !== false,
                                honors: Boolean(row.honors),
                                diplomaReceived: row.diplomaReceived !== false,
                            },
                        });
                    }
                    count++;
                }
                await tx.auditLog.create({
                    data: {
                        userId: req.user!.id,
                        action: 'IMPORT',
                        entity: kind,
                        details: { count, academicYear: common.academicYear || null },
                    },
                });
                return count;
            },
            { maxWait: 10000, timeout: 60000 },
        );
        res.status(201).json({ imported, message: `Импортировано записей: ${imported}` });
    } catch (e: any) {
        res.status(400).json({
            message: e.message || 'Не удалось сохранить импортированные данные',
        });
    }
});

app.post('/api/import/documents', auth, async (req: AuthRequest, res) => {
    try {
        const input = z
            .object({
                kind: z.enum(['grades', 'practice', 'gia']),
                academicYear: z.string().min(1),
                discipline: z.string().optional(),
                examType: z.string().optional(),
                groupName: z.string().optional(),
                rows: z.array(z.record(z.any())).min(1).max(500),
            })
            .parse(req.body);
        if (!importPermission(req.user, input.kind))
            return res.status(403).json({ message: 'Нет прав на формирование отчётов' });
        const departments =
            req.user?.role === 'TEACHER' ? [...departmentVariants(req.user.department)] : [];
        const students = await prisma.student.findMany({
            where: {
                OR: input.rows.map((r: any) => ({
                    fio: String(r.fio || '').trim(),
                    groupName: String(r.groupName || input.groupName || '').trim(),
                })),
            },
            select: { id: true },
        });
        const files = await buildDocuments(prisma, {
            kind: input.kind,
            academicYear: input.academicYear,
            discipline: input.discipline?.trim(),
            examType: input.examType,
            studentIds: students.map((x: { id: string }) => x.id),
            departments,
        });
        res.json({ files });
    } catch (e: any) {
        res.status(400).json({ message: e.message || 'Не удалось сформировать отчёты' });
    }
});

app.get(
    '/api/documents/:kind',
    auth,
    requireRoles('ADMIN', 'ANALYST', 'DIRECTOR'),
    async (req: AuthRequest, res) => {
        try {
            const kind = z.enum(['grades', 'practice', 'gia']).parse(req.params.kind);
            const files = await buildDocuments(prisma, {
                kind,
                academicYear: String(req.query.year || ''),
                departments:
                    req.user?.role === 'TEACHER' ? departmentVariants(req.user.department) : [],
            });
            res.json({ files });
        } catch (e: any) {
            res.status(400).json({ message: e.message || 'Не удалось сформировать документы' });
        }
    },
);

app.get('/api/analytics/summary', auth, async (req: AuthRequest, res) => {
    const year = String(req.query.year || '');
    const gradeWhere: any = year ? { academicYear: year } : {};
    const practiceWhere: any = year ? { academicYear: year } : {};
    if (req.user?.role === 'TEACHER') {
        if (isDepartmentHead(req.user)) {
            gradeWhere.student = { department: { in: departmentVariants(req.user.department) } };
            practiceWhere.student = { department: { in: departmentVariants(req.user.department) } };
        } else {
            gradeWhere.teacherId = req.user.id;
            practiceWhere.createdById = req.user.id;
        }
    }
    const [students, grades, practices, gia] = await Promise.all([
        req.user?.role === 'TEACHER'
            ? isDepartmentHead(req.user)
                ? prisma.student.count({
                      where: { department: { in: departmentVariants(req.user!.department) } },
                  })
                : prisma.grade
                      .findMany({
                          where: gradeWhere,
                          distinct: ['studentId'],
                          select: { studentId: true },
                      })
                      .then((x) => x.length)
            : prisma.student.count(),
        prisma.grade.findMany({ where: gradeWhere }),
        prisma.practice.findMany({ where: practiceWhere }),
        req.user?.role === 'TEACHER' && !isDepartmentHead(req.user)
            ? Promise.resolve([])
            : prisma.giaResult.findMany({
                  where: {
                      ...(year ? { academicYear: year } : {}),
                      ...(req.user?.role === 'TEACHER'
                          ? {
                                student: {
                                    department: { in: departmentVariants(req.user!.department) },
                                },
                            }
                          : {}),
                  },
              }),
    ]);
    const marks = grades.map((g) => g.grade);
    const passed = marks.filter((x) => x >= 3).length;
    const quality = marks.filter((x) => x >= 4).length;
    const admitted = practices.filter((x) => x.admitted);
    const completed = admitted.filter((x) => x.completed).length;
    const giaMarks = gia
        .filter((x) => x.attended && x.grade !== null)
        .map((x) => x.grade as number);
    res.json({
        students,
        grades: {
            total: marks.length,
            passed,
            success_rate: pct(passed, marks.length),
            quality_rate: pct(quality, marks.length),
            average: marks.length
                ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 100) / 100
                : 0,
            grade2: marks.filter((x) => x === 2).length,
            grade3: marks.filter((x) => x === 3).length,
            grade4: marks.filter((x) => x === 4).length,
            grade5: marks.filter((x) => x === 5).length,
        },
        practice: {
            total: practices.length,
            admitted: admitted.length,
            completed,
            completion_rate: pct(completed, admitted.length),
            average_attendance: admitted.length
                ? Math.round(
                      (admitted.reduce((a, b) => a + b.attendanceRate, 0) / admitted.length) * 100,
                  ) / 100
                : 0,
        },
        gia: {
            total: gia.length,
            attended: gia.filter((x) => x.attended).length,
            average: giaMarks.length
                ? Math.round((giaMarks.reduce((a, b) => a + b, 0) / giaMarks.length) * 100) / 100
                : 0,
            honors: gia.filter((x) => x.honors).length,
        },
    });
});
app.get('/api/analytics/years', auth, async (req: AuthRequest, res) => {
    const teacher = req.user?.role === 'TEACHER';
    const departmentHead = teacher && isDepartmentHead(req.user);
    const gradeFilter: any = teacher
        ? departmentHead
            ? { student: { department: { in: departmentVariants(req.user!.department) } } }
            : { teacherId: req.user!.id }
        : {};
    const practiceFilter: any = teacher
        ? departmentHead
            ? { student: { department: { in: departmentVariants(req.user!.department) } } }
            : { createdById: req.user!.id }
        : {};
    const [gradeYears, practiceYears, giaYears] = await Promise.all([
        prisma.grade.findMany({
            where: gradeFilter,
            distinct: ['academicYear'],
            select: { academicYear: true },
        }),
        prisma.practice.findMany({
            where: practiceFilter,
            distinct: ['academicYear'],
            select: { academicYear: true },
        }),
        teacher && !departmentHead
            ? Promise.resolve([])
            : prisma.giaResult.findMany({
                  where: departmentHead
                      ? {
                            student: {
                                department: { in: departmentVariants(req.user!.department) },
                            },
                        }
                      : {},
                  distinct: ['academicYear'],
                  select: { academicYear: true },
              }),
    ]);
    const yearSet = new Set(
        [...gradeYears, ...practiceYears, ...giaYears].map((x: any) => x.academicYear),
    );
    const out = [];
    for (const academicYear of [...yearSet].sort()) {
        const [g, p, gia] = await Promise.all([
            prisma.grade.findMany({ where: { academicYear, ...gradeFilter } }),
            prisma.practice.findMany({ where: { academicYear, ...practiceFilter } }),
            teacher && !departmentHead
                ? Promise.resolve([])
                : prisma.giaResult.findMany({
                      where: {
                          academicYear,
                          ...(departmentHead
                              ? {
                                    student: {
                                        department: {
                                            in: departmentVariants(req.user!.department),
                                        },
                                    },
                                }
                              : {}),
                      },
                  }),
        ]);
        const m = g.map((x) => x.grade);
        out.push({
            academicYear,
            grades: m.length,
            success_rate: pct(m.filter((x) => x >= 3).length, m.length),
            quality_rate: pct(m.filter((x) => x >= 4).length, m.length),
            average: m.length
                ? Math.round((m.reduce((a, b) => a + b, 0) / m.length) * 100) / 100
                : 0,
            practice_total: p.length,
            practice_completed: p.filter((x) => x.completed).length,
            gia_total: gia.length,
        });
    }
    res.json(out);
});
async function reportData(year: string, department = '') {
    const scope = department
        ? { student: { department: { in: departmentVariants(department) } } }
        : {};
    const [grades, practices, gia] = await Promise.all([
        prisma.grade.findMany({
            where: { ...(year ? { academicYear: year } : {}), ...scope },
            include: { student: true },
        }),
        prisma.practice.findMany({
            where: { ...(year ? { academicYear: year } : {}), ...scope },
            include: { student: true },
        }),
        prisma.giaResult.findMany({
            where: { ...(year ? { academicYear: year } : {}), ...scope },
            include: { student: true },
        }),
    ]);
    const marks = grades.map((x) => x.grade);
    return {
        year,
        totalGrades: marks.length,
        success: pct(marks.filter((x) => x >= 3).length, marks.length),
        quality: pct(marks.filter((x) => x >= 4).length, marks.length),
        average: marks.length
            ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 100) / 100
            : 0,
        practiceTotal: practices.length,
        practiceAdmitted: practices.filter((x) => x.admitted).length,
        practiceCompleted: practices.filter((x) => x.completed).length,
        practiceRate: pct(
            practices.filter((x) => x.admitted && x.completed).length,
            practices.filter((x) => x.admitted).length,
        ),
        giaTotal: gia.length,
        giaAttended: gia.filter((x) => x.attended).length,
        giaHonors: gia.filter((x) => x.honors).length,
        grades,
        practices,
        gia,
    };
}
app.get(
    '/api/reports/:type',
    auth,
    requireRoles('ADMIN', 'ANALYST', 'DIRECTOR'),
    async (req: AuthRequest, res) => {
        try {
            const reportType = String(req.params.type);
            const department =
                req.user?.role === 'TEACHER' && isDepartmentHead(req.user)
                    ? req.user.department
                    : '';
            const data = await reportData(String(req.query.year || ''), department);
            const titles: Record<string, string> = {
                grades: 'Справка об итогах успеваемости',
                practice: 'Отчёт о прохождении практики',
                gia: 'Отчёт о результатах государственной итоговой аттестации',
                years: 'Сравнительный анализ показателей за несколько учебных лет',
            };
            const title = titles[reportType];
            if (!title) return res.status(404).json({ message: 'Неизвестный тип отчёта' });

            const textRun = (text: string, options: Record<string, unknown> = {}) =>
                new TextRun({
                    text,
                    font: 'Times New Roman',
                    size: 28,
                    color: '000000',
                    ...options,
                } as any);
            const bodyParagraph = (text: string, options: Record<string, unknown> = {}) =>
                new Paragraph({
                    alignment: AlignmentType.BOTH,
                    indent: { firstLine: 709 },
                    spacing: { after: 120, line: 360 },
                    children: [textRun(text)],
                    ...options,
                } as any);
            const cell = (text: string, header = false) =>
                new TableCell({
                    shading: header ? { fill: 'E7E7E7', type: ShadingType.CLEAR } : undefined,
                    margins: { top: 90, bottom: 90, left: 90, right: 90 },
                    children: [
                        new Paragraph({
                            alignment: header ? AlignmentType.CENTER : AlignmentType.LEFT,
                            spacing: { after: 0 },
                            children: [textRun(String(text), { bold: header, size: 22 })],
                        }),
                    ],
                });
            const table = (headers: string[], rows: string[][]) =>
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: [
                        new TableRow({
                            tableHeader: true,
                            children: headers.map((h) => cell(h, true)),
                        }),
                        ...rows.map(
                            (row) =>
                                new TableRow({
                                    children: headers.map((_, i) => cell(row[i] ?? '')),
                                }),
                        ),
                    ],
                });

            const children: any[] = [];
            const logoPath = fileURLToPath(
                new URL('../templates/college-emblem.png', import.meta.url),
            );
            try {
                children.push(
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 80 },
                        children: [
                            new ImageRun({
                                type: 'png',
                                data: readFileSync(logoPath),
                                transformation: { width: 62, height: 62 },
                            }),
                        ],
                    }),
                );
            } catch {}
            children.push(
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 60 },
                    children: [textRun('КАЛИНИНГРАДСКИЙ БИЗНЕС-КОЛЛЕДЖ', { bold: true, size: 28 })],
                }),
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 240 },
                    children: [textRun(title.toLocaleUpperCase('ru'), { bold: true, size: 28 })],
                }),
                new Paragraph({
                    alignment: AlignmentType.LEFT,
                    spacing: { after: 120 },
                    children: [
                        textRun(
                            `Учебный год: ${reportType === 'years' ? 'сравнение всех доступных периодов' : data.year || 'не указан'}`,
                            { bold: true },
                        ),
                    ],
                }),
            );

            let summaryRows: string[][] =
                reportType === 'years'
                    ? [['Режим формирования', 'Сравнение всех учебных лет']]
                    : [];
            let headers: string[] = [];
            let detailRows: string[][] = [];
            if (reportType === 'grades') {
                summaryRows = [
                    ['Всего оценок', String(data.totalGrades)],
                    ['Успеваемость', `${data.success}%`],
                    ['Качество знаний', `${data.quality}%`],
                    ['Средний балл', String(data.average)],
                ];
                headers = ['№', 'Студент', 'Группа', 'Дисциплина', 'Оценка', 'Преподаватель'];
                detailRows = data.grades.map((g: any, i: number) => [
                    String(i + 1),
                    g.student?.fio || '—',
                    g.student?.groupName || '—',
                    g.discipline,
                    String(g.grade),
                    g.teacherName || '—',
                ]);
            } else if (reportType === 'practice') {
                summaryRows = [
                    ['Всего записей по практике', String(data.practiceTotal)],
                    ['Допущено к практике', String(data.practiceAdmitted)],
                    ['Завершили практику', String(data.practiceCompleted)],
                    ['Доля завершивших среди допущенных', `${data.practiceRate}%`],
                ];
                headers = [
                    '№',
                    'Студент',
                    'Группа',
                    'Практика',
                    'База практики',
                    'Период',
                    'Результат',
                ];
                detailRows = data.practices.map((p: any, i: number) => [
                    String(i + 1),
                    p.student?.fio || '—',
                    p.student?.groupName || '—',
                    p.practiceName || '—',
                    p.base || '—',
                    `${p.startDate ? new Date(p.startDate).toLocaleDateString('ru-RU') : '—'} – ${p.endDate ? new Date(p.endDate).toLocaleDateString('ru-RU') : '—'}`,
                    p.completed ? 'Завершена' : p.admitted ? 'В процессе' : 'Не допущен',
                ]);
            } else if (reportType === 'gia') {
                summaryRows = [
                    ['Всего результатов ГИА', String(data.giaTotal)],
                    ['Приняли участие', String(data.giaAttended)],
                    ['Дипломов с отличием', String(data.giaHonors)],
                ];
                headers = [
                    '№',
                    'Студент',
                    'Группа',
                    'Вид испытания',
                    'Дата',
                    'Допуск',
                    'Участие',
                    'Оценка',
                ];
                detailRows = data.gia.map((g: any, i: number) => [
                    String(i + 1),
                    g.student?.fio || '—',
                    g.student?.groupName || '—',
                    g.examType || '—',
                    g.examDate ? new Date(g.examDate).toLocaleDateString('ru-RU') : '—',
                    g.admitted ? 'Да' : 'Нет',
                    g.attended ? 'Да' : 'Нет',
                    g.grade === null ? '—' : String(g.grade),
                ]);
            } else {
                const [gy, py, ay] = await Promise.all([
                    prisma.grade.findMany({
                        where: department
                            ? { student: { department: { in: departmentVariants(department) } } }
                            : {},
                        distinct: ['academicYear'],
                        select: { academicYear: true },
                    }),
                    prisma.practice.findMany({
                        where: department
                            ? { student: { department: { in: departmentVariants(department) } } }
                            : {},
                        distinct: ['academicYear'],
                        select: { academicYear: true },
                    }),
                    prisma.giaResult.findMany({
                        where: department
                            ? { student: { department: { in: departmentVariants(department) } } }
                            : {},
                        distinct: ['academicYear'],
                        select: { academicYear: true },
                    }),
                ]);
                const yearSet = new Set([...gy, ...py, ...ay].map((x: any) => x.academicYear));
                headers = [
                    'Учебный год',
                    'Количество оценок',
                    'Успеваемость',
                    'Качество знаний',
                    'Средний балл',
                    'Практик',
                    'Завершено практик',
                    'Результатов ГИА',
                ];
                for (const academicYear of [...yearSet].sort()) {
                    const [gs, ps, as] = await Promise.all([
                        prisma.grade.findMany({
                            where: {
                                academicYear,
                                ...(department
                                    ? {
                                          student: {
                                              department: { in: departmentVariants(department) },
                                          },
                                      }
                                    : {}),
                            },
                        }),
                        prisma.practice.findMany({
                            where: {
                                academicYear,
                                ...(department
                                    ? {
                                          student: {
                                              department: { in: departmentVariants(department) },
                                          },
                                      }
                                    : {}),
                            },
                        }),
                        prisma.giaResult.count({
                            where: {
                                academicYear,
                                ...(department
                                    ? {
                                          student: {
                                              department: { in: departmentVariants(department) },
                                          },
                                      }
                                    : {}),
                            },
                        }),
                    ]);
                    const marks = gs.map((x: any) => x.grade);
                    detailRows.push([
                        academicYear,
                        String(marks.length),
                        `${pct(marks.filter((x: number) => x >= 3).length, marks.length)}%`,
                        `${pct(marks.filter((x: number) => x >= 4).length, marks.length)}%`,
                        marks.length
                            ? String(
                                  Math.round(
                                      (marks.reduce((a: number, b: number) => a + b, 0) /
                                          marks.length) *
                                          100,
                                  ) / 100,
                              )
                            : '0',
                        String(ps.length),
                        String(ps.filter((x: any) => x.completed).length),
                        String(as),
                    ]);
                }
            }

            children.push(
                new Paragraph({
                    spacing: { before: 100, after: 120 },
                    children: [textRun('Сводные показатели', { bold: true })],
                }),
            );
            children.push(table(['Показатель', 'Значение'], summaryRows));
            children.push(
                new Paragraph({
                    spacing: { before: 260, after: 120 },
                    children: [
                        textRun(
                            reportType === 'years' ? 'Сравнение учебных лет' : 'Подробные сведения',
                            { bold: true },
                        ),
                    ],
                }),
            );
            children.push(
                table(
                    headers,
                    detailRows.length
                        ? detailRows
                        : [
                              [
                                  '—',
                                  'Сведения за выбранный период отсутствуют',
                                  ...Array(Math.max(0, headers.length - 2)).fill('—'),
                              ],
                          ],
                ),
            );
            children.push(
                bodyParagraph(
                    'Документ сформирован автоматически на основании сведений, внесённых ответственными сотрудниками в информационную систему колледжа.',
                ),
                new Paragraph({
                    spacing: { before: 420, after: 160 },
                    children: [textRun('Ответственное лицо: ____________________________________')],
                }),
                new Paragraph({
                    spacing: { after: 100 },
                    children: [
                        textRun(`Дата формирования: ${new Date().toLocaleDateString('ru-RU')}`),
                    ],
                }),
            );
            const doc = new Document({
                styles: {
                    default: {
                        document: {
                            run: { font: 'Times New Roman', size: 28, color: '000000' },
                            paragraph: { spacing: { after: 120, line: 360 } },
                        },
                    },
                },
                sections: [
                    {
                        properties: {
                            page: {
                                size: {
                                    width: 11906,
                                    height: 16838,
                                    orientation:
                                        reportType === 'practice' ||
                                        reportType === 'gia' ||
                                        reportType === 'years'
                                            ? PageOrientation.LANDSCAPE
                                            : PageOrientation.PORTRAIT,
                                },
                                margin: { top: 1134, right: 567, bottom: 1134, left: 1701 },
                            },
                        },
                        children,
                    },
                ],
            });
            const buffer = await PackerBuffer(doc);
            res.setHeader(
                'Content-Type',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            );
            res.setHeader(
                'Content-Disposition',
                `attachment; filename="college-${reportType}-${new Date().toISOString().slice(0, 10)}.docx"`,
            );
            res.send(buffer);
        } catch (e: any) {
            res.status(500).json({ message: e.message });
        }
    },
);
async function PackerBuffer(doc: Document) {
    const { Packer } = await import('docx');
    return Packer.toBuffer(doc);
}
if (process.env.NODE_ENV === 'production') {
    const clientDist = resolve(fileURLToPath(new URL('../../client/dist', import.meta.url)));
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(resolve(clientDist, 'index.html'), (err) => {
            if (err) next(err);
        });
    });
}
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ message: 'Внутренняя ошибка сервера' });
});
app.listen(PORT, () => console.log(`API listening at http://localhost:${PORT}/api`));
