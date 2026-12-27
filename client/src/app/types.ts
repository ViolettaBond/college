import {
  LayoutDashboard, BookOpen, ClipboardList, GraduationCap, ChartNoAxesCombined,
  FileText, Users, FileUp, UserCog,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type Stats = {
  students: number;
  grades: { total: number; passed: number; success_rate: number; quality_rate: number; average: number; grade2: number; grade3: number; grade4: number; grade5: number };
  practice: { total: number; admitted: number; completed: number; completion_rate: number; average_attendance: number };
  gia: { total: number; attended: number; average: number; honors: number };
};
export type Row = Record<string, any>;
export type Role = 'ADMIN' | 'TEACHER' | 'ANALYST' | 'DIRECTOR';
export type Permission = 'department_head';
export type UserProfile = { id: string; email: string; fullName: string; role: Role; position: string; department: string; permissions: Permission[] };
export type NavItem = { label: string; icon: LucideIcon; group?: string };

export const navigation: NavItem[] = [
  { label: 'Обзор', icon: LayoutDashboard, group: 'Рабочее пространство' },
  { label: 'Оценки и успеваемость', icon: BookOpen },
  { label: 'Практики', icon: ClipboardList },
  { label: 'ГИА', icon: GraduationCap },
  { label: 'Аналитика за несколько лет', icon: ChartNoAxesCombined, group: 'Аналитика' },
  { label: 'Формирование документов', icon: FileText, group: 'Отчётность' },
  { label: 'Студенты', icon: Users, group: 'Справочники' },
  { label: 'Импорт документов', icon: FileUp, group: 'Инструменты' },
  { label: 'Пользователи и роли', icon: UserCog, group: 'Администрирование' },
];
export const roleMeta: Record<Role, { label: string; description: string; duties: string; pages: string[] }> = {
  ADMIN: { label: 'Системный администратор', description: 'Управление самой системой', duties: 'Создаёт учётные записи, назначает роли и управляет настройками доступа. Не выставляет оценки и не заполняет учебные ведомости.', pages: ['Обзор', 'Пользователи и роли'] },
  TEACHER: { label: 'Преподаватель', description: 'Работа с учебными данными', duties: 'Работает со студентами своего подразделения, вносит оценки и сведения по практике. Дополнительное полномочие заведующего кафедрой расширяет доступ к данным подразделения.', pages: ['Обзор', 'Оценки и успеваемость', 'Практики', 'Студенты', 'Импорт документов'] },
  ANALYST: { label: 'Учебная часть / аналитик', description: 'Учёт и аналитическая отчётность', duties: 'Ведение справочника студентов, учёт практик и ГИА, проверка оценок, анализ показателей и подготовка документов.', pages: ['Обзор', 'Оценки и успеваемость', 'Практики', 'ГИА', 'Аналитика за несколько лет', 'Формирование документов', 'Студенты', 'Импорт документов'] },
  DIRECTOR: { label: 'Руководитель', description: 'Просмотр сводных результатов', duties: 'Просмотр ключевых показателей, динамики за несколько лет и готовых аналитических документов. Изменение исходных данных недоступно.', pages: ['Обзор', 'Аналитика за несколько лет', 'Формирование документов'] },
};
export const roleOptions: { value: Role; label: string; description: string }[] = [
  { value: 'TEACHER', label: 'Преподаватель', description: 'Базовые права сотрудника. Дополнительные обязанности назначаются отдельно.' },
  { value: 'ANALYST', label: 'Учебная часть / аналитик', description: 'Ведёт студентов, практики, ГИА и формирует отчёты.' },
  { value: 'DIRECTOR', label: 'Руководитель', description: 'Просматривает сводные показатели и документы.' },
  { value: 'ADMIN', label: 'Системный администратор', description: 'Управляет учётными записями, ролями и системными настройками. Не вносит оценки.' },
];
export const FALLBACK_YEAR = '2026/2027';
