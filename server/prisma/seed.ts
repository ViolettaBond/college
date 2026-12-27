import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORDS = {
  admin: 'CollegeAdmin2026!',
  director: 'CollegeDirector2026!',
  analyst: 'CollegeAnalyst2026!',
  teacherIt: 'TeacherIT2026!',
  teacherLaw: 'TeacherLaw2026!',
  teacherArchitecture: 'TeacherArch2026!',
  teacherMedia: 'TeacherMedia2026!',
} as const;

const departments = {
  it: 'Кафедра информационных технологий',
  law: 'Кафедра права',
  architecture: 'Кафедра урбанистики и архитектуры',
  media: 'Кафедра средств массовой информации',
};

const groups = [
  { name: 'ИСП-21-1', specialty: 'Информационные системы и программирование', department: departments.it, profile: '' },
  { name: 'ИСП-22-1', specialty: 'Информационные системы и программирование', department: departments.it, profile: '' },
  { name: 'СА-21-1', specialty: 'Сетевое и системное администрирование', department: departments.it, profile: '' },
  { name: 'ИИ-22-1', specialty: 'Интеграция решений с применением технологий искусственного интеллекта', department: departments.it, profile: '' },
  { name: 'ПД-21-1', specialty: 'Правоохранительная деятельность', department: departments.law, profile: '' },
  { name: 'АРХ-21-1', specialty: 'Архитектура', department: departments.architecture, profile: '' },
  { name: 'ЗУ-22-1', specialty: 'Землеустройство', department: departments.architecture, profile: '' },
  { name: 'ИД-21-1', specialty: 'Издательское дело', department: departments.media, profile: '' },
];

const surnames = ['Иванов','Смирнова','Кузнецов','Попова','Соколов','Лебедева','Козлов','Новикова','Морозов','Волкова','Павлов','Семенова','Федоров','Михайлова','Андреев','Егорова','Николаев','Орлова','Макаров','Захарова','Зайцев','Борисова','Петров','Васильева','Соловьев','Панова','Виноградов','Крылова','Белов','Григорьева'];
const names = ['Александр','Мария','Дмитрий','Анна','Максим','Екатерина','Артём','Алиса','Илья','Полина','Кирилл','Виктория','Михаил','Дарья','Роман','Елизавета','Никита','София','Егор','Анастасия'];
const patronymics = ['Алексеевич','Сергеевна','Дмитриевич','Андреевна','Максимович','Игоревна','Олегович','Романовна','Павлович','Владимировна'];
const disciplines = [
  'Основы алгоритмизации и программирования',
  'Операционные системы и среды',
  'Базы данных',
  'Разработка веб-приложений',
  'Информационные технологии',
];
const practiceNames = ['Учебная практика','Производственная практика','Практика по профилю специальности'];
const bases = ['Учебная лаборатория колледжа','ООО «ТехноСервис»','АО «БалтикСофт»','ГКУ «Центр информационных технологий»','ООО «ПроектГрупп»'];
const firstNames = ['Анна Сергеевна Мельникова','Игорь Павлович Соколов','Елена Викторовна Крылова','Дмитрий Андреевич Волков'];

function dateAt(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 9));
}

async function main() {
  const alreadySeeded = await prisma.auditLog.findFirst({
    where: { action: 'CREATE', entity: 'DemoDataset' },
    select: { id: true },
  });
  if (alreadySeeded) {
    console.log('Демонстрационные данные уже существуют. Повторное наполнение пропущено.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    const hashes = await Promise.all(Object.values(DEMO_PASSWORDS).map((password) => bcrypt.hash(password, 12)));
    const [admin, director, analyst, teacherIt, teacherLaw, teacherArchitecture, teacherMedia] = await Promise.all([
      tx.user.create({ data: { email: 'admin@college.demo', fullName: 'Алексей Викторович Орлов', role: Role.ADMIN, position: 'Системный администратор', department: 'Администрация', passwordHash: hashes[0] } }),
      tx.user.create({ data: { email: 'director@college.demo', fullName: 'Ирина Павловна Белова', role: Role.DIRECTOR, position: 'Директор колледжа', department: 'Администрация', passwordHash: hashes[1] } }),
      tx.user.create({ data: { email: 'analyst@college.demo', fullName: 'Марина Сергеевна Волкова', role: Role.ANALYST, position: 'Аналитик учебного отдела', department: 'Учебная часть', passwordHash: hashes[2] } }),
      tx.user.create({ data: { email: 'teacher.it@college.demo', fullName: 'Андрей Николаевич Соколов', role: Role.TEACHER, position: 'Преподаватель', department: departments.it, permissions: ['department_head'], passwordHash: hashes[3] } }),
      tx.user.create({ data: { email: 'teacher.law@college.demo', fullName: 'Ольга Викторовна Смирнова', role: Role.TEACHER, position: 'Преподаватель', department: departments.law, passwordHash: hashes[4] } }),
      tx.user.create({ data: { email: 'teacher.arch@college.demo', fullName: 'Сергей Михайлович Федоров', role: Role.TEACHER, position: 'Преподаватель', department: departments.architecture, passwordHash: hashes[5] } }),
      tx.user.create({ data: { email: 'teacher.media@college.demo', fullName: 'Наталья Андреевна Попова', role: Role.TEACHER, position: 'Преподаватель', department: departments.media, passwordHash: hashes[6] } }),
    ]);
  
    const studentRows: Array<{ id: string; groupName: string; department: string; index: number }> = [];
    for (let g = 0; g < groups.length; g++) {
      const group = groups[g];
      for (let i = 0; i < 10; i++) {
        const n = g * 10 + i;
        const fio = `${surnames[n % surnames.length]} ${names[(n * 3) % names.length]} ${patronymics[(n * 7) % patronymics.length]}`;
        const student = await tx.student.upsert({
          where: { fio_groupName: { fio, groupName: group.name } },
          create: {
            fio, groupName: group.name, specialty: group.specialty,
            department: group.department, profile: group.profile,
          },
          update: {},
        });
        studentRows.push({ id: student.id, groupName: group.name, department: group.department, index: n });
      }
    }
  
    const academicYears = ['2025/2026', '2026/2027'];
    const gradeRows: any[] = [];
    const practiceRows: any[] = [];
    const giaRows: any[] = [];
    const attendanceRows: any[] = [];
  
    for (const student of studentRows) {
      const isLaw = student.department === departments.law;
      const teacher = isLaw ? teacherLaw : teacherIt;
      for (let y = 0; y < academicYears.length; y++) {
        for (let d = 0; d < disciplines.length; d++) {
          const grade = 2 + ((student.index + d * 2 + y) % 4);
          gradeRows.push({
            studentId: student.id, academicYear: academicYears[y], semester: y === 0 ? '2' : '1',
            discipline: disciplines[d], teacherId: teacher.id, teacherName: teacher.fullName,
            assessmentDate: dateAt(y === 0 ? 2026 : 2026, y === 0 ? 5 : 12, Math.min(25, 3 + d * 4)),
            grade,
          } as any);
        }
      }
  
      const completed = student.index % 5 !== 0;
      practiceRows.push({
        studentId: student.id, academicYear: '2025/2026',
        professionalModule: isLaw ? 'Профессиональный модуль ПМ.01' : 'Профессиональный модуль ПМ.02',
        practiceType: student.index % 2 ? 'Производственная' : 'Учебная',
        practiceName: practiceNames[student.index % practiceNames.length],
        hours: 72 + (student.index % 3) * 18,
        startDate: dateAt(2026, 2, 2), endDate: dateAt(2026, 3, 27),
        base: bases[student.index % bases.length], admitted: student.index % 13 !== 0,
        startedOnTime: student.index % 9 !== 0, completed,
        attendanceRate: 72 + ((student.index * 7) % 29),
        workCompletion: completed ? 'Полностью' : 'Частично',
        documentationQuality: ['Высокое','Среднее','Низкое'][student.index % 3],
        docsOnTime: student.index % 6 !== 0,
        supervisorGrade: completed ? 3 + (student.index % 3) : null,
        okLevel: ['высокий','средний','низкий'][student.index % 3],
        pkLevel: ['высокий','средний','низкий'][((student.index + 1) % 3)],
        supervisor: firstNames[student.index % firstNames.length],
        laborDiscipline: student.index % 11 === 0 ? 'Есть замечания' : 'Соблюдены',
        safetyCompliance: student.index % 17 === 0 ? 'Есть замечания' : 'Соблюдены',
        createdById: teacher.id,
      } as any);
  
      giaRows.push({
        studentId: student.id, academicYear: '2025/2026',
        examType: 'Демонстрационный экзамен', examDate: dateAt(2026, 6, 18),
        admitted: student.index % 14 !== 0, attended: student.index % 16 !== 0,
        grade: student.index % 16 === 0 ? null : 3 + (student.index % 3),
        honors: student.index % 10 === 0, diplomaReceived: student.index % 16 !== 0,
      } as any);
  
      for (let day = 0; day < 5; day++) {
        const present = (student.index + day) % 9 !== 0;
        attendanceRows.push({
          studentId: student.id, attendanceDate: dateAt(2026, 12, 1 + day * 2),
          subject: disciplines[(student.index + day) % disciplines.length], hours: 2,
          present, note: present ? '' : ['Болезнь','Семейные обстоятельства','Без уважительной причины'][(student.index + day) % 3],
          createdById: teacher.id,
        } as any);
      }
    }
  
    await tx.grade.createMany({ data: gradeRows as any });
    await tx.practice.createMany({ data: practiceRows as any });
    await tx.giaResult.createMany({ data: giaRows as any });
    await tx.attendanceRecord.createMany({ data: attendanceRows as any });
  
    for (const group of groups) {
      await tx.groupRule.upsert({
        where: { pattern: group.name },
        create: { pattern: group.name, specialty: group.specialty, profile: group.profile, department: group.department },
        update: {},
      });
    }
  
    const auditRows = [
      { userId: admin.id, action: 'CREATE', entity: 'DemoDataset', details: { message: 'Создан демонстрационный набор данных' } },
      { userId: admin.id, action: 'CREATE', entity: 'User', details: { email: director.email, role: director.role } },
      { userId: admin.id, action: 'CREATE', entity: 'User', details: { email: analyst.email, role: analyst.role } },
    { userId: admin.id, action: 'CREATE', entity: 'User', details: { email: teacherArchitecture.email, role: teacherArchitecture.role } },
    { userId: admin.id, action: 'CREATE', entity: 'User', details: { email: teacherMedia.email, role: teacherMedia.role } },
      { userId: analyst.id, action: 'REPORT_VIEW', entity: 'Analytics', details: { academicYear: '2025/2026' } },
      { userId: teacherIt.id, action: 'IMPORT', entity: 'grades', details: { count: studentRows.length * 5, academicYear: '2025/2026' } },
      { userId: teacherLaw.id, action: 'IMPORT', entity: 'practice', details: { count: studentRows.filter(s => s.department === departments.law).length, academicYear: '2025/2026' } },
    ];
    await tx.auditLog.createMany({ data: auditRows as any });
  
    console.log('Демонстрационные данные успешно добавлены.');
    console.log(`Пользователи: 7; студенты: ${studentRows.length}; оценки: ${gradeRows.length}; практики: ${practiceRows.length}; ГИА: ${giaRows.length}; посещаемость: ${attendanceRows.length}; правила групп: ${groups.length}; журнал аудита: ${auditRows.length}.`);
  }, { maxWait: 10000, timeout: 120000 });
}

main()
  .catch((error) => { console.error('Ошибка демо-наполнения БД:', error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
