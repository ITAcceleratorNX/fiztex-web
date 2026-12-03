import { describe, expect, it } from 'vitest';
import { navSectionsForRole } from '@/components/layout/navConfig';
import {
  ROUTES,
  isRouteAllowedForRole,
  landingRouteForRole,
  loginRedirectTarget,
  resolveLoginRedirect,
  safeRedirectTarget,
} from './routes';

describe('маршрутизация по роли', () => {
  it('учителя встречает его раздел, админа — дашборд', () => {
    expect(landingRouteForRole('TEACHER')).toBe('/homework');
    expect(landingRouteForRole('ADMIN')).toBe('/dashboard');
    expect(landingRouteForRole(undefined)).toBe('/dashboard');
  });

  it('учителю доступен только раздел ДЗ', () => {
    expect(isRouteAllowedForRole('/homework', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/homework/12', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/my-class', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/my-class', 'ADMIN')).toBe(false);
    expect(isRouteAllowedForRole('/dashboard', 'TEACHER')).toBe(false);
    expect(isRouteAllowedForRole('/admin/classes', 'TEACHER')).toBe(false);
    // Конкретный урок — ролевой экран: карточка, посещаемость и ДЗ урока учителю нужны,
    // а вот конструктор расписания и его настройки остаются админскими.
    expect(isRouteAllowedForRole('/lesson-schedule/lessons/12', 'TEACHER')).toBe(true);
    // Раздел «Посещаемость (QR)» учителя целиком: список, код урока, журнал месяца.
    expect(isRouteAllowedForRole('/my-attendance', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/my-attendance/lessons/12/qr', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/my-attendance/month?scope=3&month=2026-09', 'TEACHER')).toBe(true);
    // Журнал школы — админский, читает `/api/admin/*`.
    expect(isRouteAllowedForRole('/attendance', 'TEACHER')).toBe(false);
    expect(isRouteAllowedForRole('/lesson-schedule/lessons/12/homework', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/lesson-schedule/lessons/12/attendance', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/lesson-schedule', 'TEACHER')).toBe(false);
    expect(isRouteAllowedForRole('/lesson-schedule/bell-templates', 'TEACHER')).toBe(false);
    // Админа не ограничиваем: у него работают все разделы.
    expect(isRouteAllowedForRole('/dashboard', 'ADMIN')).toBe(true);
  });

  /**
   * Раздел сотрудников ТЗ SERVICE-FE-004 §3 адресует одному Super Admin. Бэкенд его,
   * наоборот, открывает и обычному администратору, поэтому граница здесь продуктовая:
   * без неё пункт меню обещал бы Admin раздел, который ему не предназначен.
   */
  it('сотрудники — только Super Admin', () => {
    expect(isRouteAllowedForRole('/admin/employees', 'SUPER_ADMIN')).toBe(true);
    expect(isRouteAllowedForRole('/admin/employees', 'ADMIN')).toBe(false);
    expect(isRouteAllowedForRole('/admin/employees', 'TEACHER')).toBe(false);
    // Роль неизвестна (профиль из старой сессии) — тоже нет: показать раздел «на всякий
    // случай» хуже, чем попросить войти заново.
    expect(isRouteAllowedForRole('/admin/employees', undefined)).toBe(false);
    // Соседние админские разделы правилом не задеты.
    expect(isRouteAllowedForRole('/admin/users', 'ADMIN')).toBe(true);
  });

  it('техника и инвентарь — только Super Admin', () => {
    expect(isRouteAllowedForRole('/admin/equipment', 'SUPER_ADMIN')).toBe(true);
    expect(isRouteAllowedForRole('/admin/equipment', 'ADMIN')).toBe(false);
    expect(isRouteAllowedForRole('/admin/equipment', 'TEACHER')).toBe(false);

    const items = navSectionsForRole('SUPER_ADMIN').flatMap((section) => section.items);
    expect(items.map((item) => item.to)).toContain('/admin/equipment');
    expect(navSectionsForRole('ADMIN').flatMap((section) => section.items).map((item) => item.to))
      .not.toContain('/admin/equipment');
  });

  it('физические ключи — только Super Admin', () => {
    expect(isRouteAllowedForRole('/admin/keys', 'SUPER_ADMIN')).toBe(true);
    expect(isRouteAllowedForRole('/admin/keys', 'ADMIN')).toBe(false);
    expect(isRouteAllowedForRole('/admin/keys', 'TEACHER')).toBe(false);

    const items = navSectionsForRole('SUPER_ADMIN').flatMap((section) => section.items);
    expect(items.map((item) => item.to)).toContain('/admin/keys');
    expect(navSectionsForRole('ADMIN').flatMap((section) => section.items).map((item) => item.to))
      .not.toContain('/admin/keys');
  });

  /**
   * Регрессия на петлю входа: страница, выбросившая учителя по 401, оседала в
   * `state.from`, и следующий вход возвращал ровно туда же — выйти было нельзя.
   */
  it('не возвращает учителя на страницу, которая его выбросила', () => {
    expect(loginRedirectTarget('/dashboard', 'TEACHER')).toBe('/homework');
    expect(loginRedirectTarget('/admin/classes', 'TEACHER')).toBe('/homework');
    // Свой раздел — уважаем: человек шёл именно туда.
    expect(loginRedirectTarget('/homework', 'TEACHER')).toBe('/homework');
    // Урок учителю доступен, значит и возврат на него после входа обязан работать.
    expect(loginRedirectTarget('/lesson-schedule/lessons/12', 'TEACHER'))
      .toBe('/lesson-schedule/lessons/12');
    // Админа `from` по-прежнему возвращает куда шёл.
    expect(loginRedirectTarget('/admin/classes', 'ADMIN')).toBe('/admin/classes');
    expect(loginRedirectTarget(undefined, 'ADMIN')).toBe('/dashboard');
  });

  it('внешний адрес в from не превращает вход в открытый редирект', () => {
    expect(safeRedirectTarget('//evil.example')).toBe('/dashboard');
    expect(loginRedirectTarget('//evil.example', 'ADMIN')).toBe('/dashboard');
    expect(loginRedirectTarget('//evil.example', 'TEACHER')).toBe('/homework');
  });

  it('сохраняет полный внутренний адрес, проверяя роль только по pathname', () => {
    const target = '/homework/new?lessonId=42&groupId=7#questions';
    expect(safeRedirectTarget(target)).toBe(target);
    expect(loginRedirectTarget(target, 'TEACHER')).toBe(target);
    expect(resolveLoginRedirect('/dashboard?tab=classes#list', 'TEACHER')).toMatchObject({
      target: '/homework',
      notice: expect.stringContaining('/dashboard'),
    });
    expect(isRouteAllowedForRole('/homework/new?lessonId=42#questions', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/homework-malicious', 'TEACHER')).toBe(false);
  });

  it('не возвращает другой аккаунт в контекст истёкшей сессии', () => {
    expect(resolveLoginRedirect(
      '/homework/new?lessonId=42#questions',
      'TEACHER',
      'teacher-a@fiztex.local',
      'teacher-a@fiztex.local',
    )).toEqual({ target: '/homework/new?lessonId=42#questions' });

    expect(resolveLoginRedirect(
      '/homework/new?lessonId=42#questions',
      'TEACHER',
      'teacher-a@fiztex.local',
      'teacher-b@fiztex.local',
    )).toMatchObject({
      target: '/homework',
      notice: expect.stringContaining('другой аккаунт'),
    });
  });

  it('не возвращает на публичный URL с query и hash', () => {
    expect(safeRedirectTarget('/?lang=en#privacy')).toBe('/dashboard');
    expect(safeRedirectTarget('/announcements/17?tab=info#details')).toBe('/dashboard');
  });

  it('в меню учителя только его разделы, у админа их нет', () => {
    // Своё расписание, журнал, ДЗ, сервисные и кадровые заявки — экраны, которые работают
    // под учителем; остальные читают `/api/admin/*` и рвут ему сессию.
    const teacher = navSectionsForRole('TEACHER').flatMap((s) => s.items.flatMap((i) => i.children?.map((child) => child.to) ?? [i.to]));
    expect(teacher).toEqual([
      // «Текущий урок» стоит первым — это кнопка к работе, а не раздел (ТЗ Быстрый
      // доступ §1), и её позиция в списке такая же часть решения, как её наличие.
      '/current-lesson',
      '/my-schedule',
      '/my-class',
      '/my-availability',
      '/grades',
      // Отчётность предметника — свои классы по своему предмету на `/api/teacher/*`.
      '/my-reporting',
      '/homework',
      // «Посещаемость (QR)» — свои уроки дня и журнал месяца на ролевых адресах
      // (ATTENDANCE-TEACHER-001); админский журнал школы `/attendance` учителю закрыт.
      '/my-attendance',
      '/textbooks',
      '/workspace',
      '/feedback',
      '/service',
      '/teacher-requests',
      '/action-journal',
    ]);

    const admin = navSectionsForRole('ADMIN').flatMap((s) => s.items.flatMap((i) => i.children?.map((child) => child.to) ?? [i.to]));
    expect(admin).not.toContain('/homework');
    expect(admin).not.toContain('/my-attendance');
    // Учительские адреса отзывов админу отвечают 403 (monthly-feedback-contract §1).
    expect(admin).not.toContain('/feedback');
    expect(admin).not.toContain('/my-schedule');
    expect(admin).not.toContain('/my-class');
    expect(admin).not.toContain('/my-reporting');
    expect(admin).toContain('/dashboard');
  });

  it('«Сотрудники» появляются в «Пользователях» только у Super Admin', () => {
    const userChildrenFor = (role: string) =>
      navSectionsForRole(role)
        .flatMap((section) => section.items)
        .find((item) => item.to === '/admin/users')?.children ?? [];
    const childrenFor = (role: string) => userChildrenFor(role)
        .map((child) => child.to);

    expect(childrenFor('SUPER_ADMIN')).toContain('/admin/employees');
    expect(childrenFor('ADMIN')).not.toContain('/admin/employees');
    // Общий список не мутируем: он один на всё приложение, и подмешанный пункт остался
    // бы в нём после первого же захода Super Admin.
    expect(childrenFor('ADMIN')).toEqual(['/students', '/parents', '/teachers']);
  });

  it('учителю открыто своё расписание, но не админский конструктор', () => {
    expect(isRouteAllowedForRole('/my-schedule', 'TEACHER')).toBe(true);
    // Пункт «Текущий урок» бесполезен, если прямой заход на него разворачивает роль:
    // он и есть прямой заход — по нему приходят из меню и из закладки.
    expect(isRouteAllowedForRole('/current-lesson', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/lesson-schedule', 'TEACHER')).toBe(false);
    expect(isRouteAllowedForRole('/lesson-schedule/lessons/7', 'TEACHER')).toBe(true);
  });

  /**
   * Пункт меню, ведущий на разворот, хуже отсутствующего: заявки стояли в меню
   * учителя, но `Protected` возвращал его с `/service` на `/homework`. Своё рабочее
   * время — из той же породы ролевых экранов и попадает сюда сразу.
   */
  it('ролевые экраны учителя открываются, а не разворачиваются на главную', () => {
    expect(isRouteAllowedForRole('/my-availability', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/service', 'TEACHER')).toBe(true);
    expect(isRouteAllowedForRole('/service/12', 'TEACHER')).toBe(true);
    expect(loginRedirectTarget('/my-availability', 'TEACHER')).toBe('/my-availability');
    // Занятость учителей в конструкторе — по-прежнему админский экран.
    expect(isRouteAllowedForRole('/lesson-schedule/teachers', 'TEACHER')).toBe(false);
  });

  /**
   * Психологу открыт только его кабинет — психологические тесты на опросах (PSYCHOLOGIST-002).
   * Без явной ветки в `isRouteAllowedForRole`/`navSectionsForRole` роль без случая получила бы
   * весь админский раздел, как раньше получала бы TEACHER.
   */
  it('психологу открыт только его кабинет', () => {
    expect(landingRouteForRole('PSYCHOLOGIST')).toBe('/psychologist/tests');
    expect(isRouteAllowedForRole('/psychologist/tests', 'PSYCHOLOGIST')).toBe(true);
    expect(isRouteAllowedForRole(ROUTES.psychologistTest(12), 'PSYCHOLOGIST')).toBe(true);
    // Конструктор тестов и школьные опросы психологу закрыты.
    expect(isRouteAllowedForRole('/tests/12/questions', 'PSYCHOLOGIST')).toBe(false);
    expect(isRouteAllowedForRole('/surveys/12', 'PSYCHOLOGIST')).toBe(false);
    expect(isRouteAllowedForRole('/dashboard', 'PSYCHOLOGIST')).toBe(false);
    expect(isRouteAllowedForRole('/ai-tests', 'PSYCHOLOGIST')).toBe(false);
    expect(isRouteAllowedForRole('/admin/employees', 'PSYCHOLOGIST')).toBe(false);
    expect(loginRedirectTarget('/dashboard', 'PSYCHOLOGIST')).toBe('/psychologist/tests');

    const psychologist = navSectionsForRole('PSYCHOLOGIST').flatMap((s) => s.items.map((i) => i.to));
    expect(psychologist).toEqual(['/psychologist/tests']);
  });

  it('профиль открыт любой роли: он не читает ни одного административного адреса', () => {
    for (const role of ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'PSYCHOLOGIST', undefined]) {
      expect(isRouteAllowedForRole(ROUTES.profile, role)).toBe(true);
    }
  });

  it('ученику и родителю панель закрыта целиком: веб-кабинета у них нет (пилот 5.1)', () => {
    for (const role of ['STUDENT', 'PARENT']) {
      for (const path of [ROUTES.dashboard, ROUTES.journal, ROUTES.homework, ROUTES.profile, '/admin/users']) {
        expect(isRouteAllowedForRole(path, role)).toBe(false);
      }
    }
  });
});
