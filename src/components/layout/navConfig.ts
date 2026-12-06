import {
  Home,
  History,
  Users,
  School,
  CalendarRange,
  CalendarDays,
  Clock,
  Clock3,
  BookText,
  KeyRound,
  Laptop,
  Upload,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  Heart,
  Calendar,
  BookOpen,
  BookOpenCheck,
  QrCode,
  Sparkles,
  ListChecks,
  Briefcase,
  CalendarX2,
  Wrench,
  Brain,
  Library,
  MessageSquareHeart,
  LayoutGrid,
  type LucideIcon,
  Scale,
  ChartColumn,
} from 'lucide-react';
import { ROUTES } from '@/lib/routes';

export interface NavItem {
  /** Link target; absent for a collapsible visual group. */
  to?: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /**
   * Пункт-действие, а не раздел: залит фирменным оранжевым независимо от того, где
   * пользователь сейчас (Figma `sidebar-tekushchiy-urok`). Нужен «Текущему уроку» —
   * он никуда не приводит сам, а сразу уводит на карточку урока, поэтому подсветки
   * «вы здесь» у него не бывает в принципе.
   */
  accent?: boolean;
  /** Nested items shown when this item or one of its children is on the current route. */
  children?: NavItem[];
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

/** Меню управления школой и приёмом. Для учителя см. {@link navSectionsForRole}. */
export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'home',
    label: '',
    // `/` — публичный раздел анонсов, домашний экран администратора живёт на `/dashboard`.
    items: [{ to: ROUTES.dashboard, label: 'Главная', icon: Home, end: true }],
  },
  {
    id: 'platform',
    label: 'Управление школой',
    items: [
      {
        to: '/admin/users',
        label: 'Пользователи',
        icon: Users,
        children: [
          { to: '/students', label: 'Ученики', icon: Users },
          { to: '/parents', label: 'Родители', icon: Heart },
          { to: '/teachers', label: 'Учителя', icon: GraduationCap },
        ],
      },
      { to: '/admin/classes', label: 'Классы', icon: School },
      { to: '/admin/academic-year', label: 'Учебный год', icon: CalendarRange },
      { to: '/admin/periods', label: 'Учебные периоды', icon: CalendarDays },
      { to: '/admin/school-subjects', label: 'Школьные предметы', icon: BookText },
      { to: '/admin/access-codes', label: 'Доступы / коды', icon: KeyRound },
      { to: '/admin/import', label: 'Импорт', icon: Upload },
      { to: ROUTES.actionJournal, label: 'Журнал действий', icon: History },
    ],
  },
  {
    id: 'school',
    label: 'Учебный процесс',
    items: [
      { to: '/lesson-schedule', label: 'Расписание', icon: Calendar },
      { to: ROUTES.journal, label: 'Журнал оценок', icon: BookOpen },
      // Правила расчёта четвертной (GRADES-003) — рядом с журналом, который по ним считает.
      { to: ROUTES.gradingPolicy, label: 'Политика оценивания', icon: Scale },
      { to: ROUTES.attendance, label: 'Посещаемость', icon: QrCode },
      // Учебник загружается в школу один раз и назначается классам отсюда (V179).
      { to: ROUTES.schoolTextbooks, label: 'Учебники', icon: Library },
      // Учебная отчётность по школе; классный руководитель видит свою во вкладке «Моего класса».
      { to: ROUTES.reporting, label: 'Отчётность', icon: ChartColumn },
      { to: '/ai-tests', label: 'AI-тесты', icon: Sparkles },
      { to: ROUTES.surveys, label: 'Опросы', icon: ListChecks },
      {
        label: 'Заявки',
        icon: Briefcase,
        children: [
          { to: ROUTES.serviceRequests, label: 'Сервисные заявки', icon: Wrench },
          { to: ROUTES.adminTeacherRequests, label: 'Освобождения учителей', icon: CalendarX2 },
        ],
      },
    ],
  },
  {
    id: 'admissions',
    label: 'Приём',
    items: [
      { to: '/admissions', label: 'Вступительные тесты', icon: ClipboardList },
      { to: '/results', label: 'Результаты', icon: FileCheck2 },
    ],
  },
];

/**
 * Меню учителя (ТЗ HOMEWORK-005.1 §3).
 *
 * Пунктов ровно столько, сколько разделов реально работает под учителем. Остальное в
 * панели читает `/api/admin/*`, а учительскому токену это 401, который общий `request()`
 * считает концом сессии: пункт меню, выбрасывающий на форму входа, хуже отсутствующего.
 *
 * «Расписание» здесь — не админский конструктор, а свой экран поверх ролевого
 * `/api/schedule/me/week`: из него учитель открывает урок, а из урока — его задания.
 */
export const TEACHER_NAV_SECTIONS: NavSection[] = [
  {
    id: 'teaching',
    label: '',
    items: [
      // Первым пунктом и отдельным цветом (Figma `sidebar-tekushchiy-urok-inactive`
      // и `…-open`): это кнопка «отведи меня к работе», а не ещё один раздел, и
      // искать её среди разделов учителю пришлось бы каждый урок.
      { to: ROUTES.currentLesson, label: 'Текущий урок', icon: Clock3, accent: true },
      { to: ROUTES.mySchedule, label: 'Расписание', icon: Calendar },
      { to: ROUTES.myClass, label: 'Мой класс', icon: School },
      { to: ROUTES.myAvailability, label: 'Моё рабочее время', icon: Clock },
      { to: ROUTES.journal, label: 'Журнал оценок', icon: BookOpen },
      // Отчётность учителя — свои классы по своему предмету (`/api/teacher/academic-reports`);
      // свой класс целиком классный руководитель смотрит вкладкой «Моего класса».
      { to: ROUTES.myReporting, label: 'Отчётность', icon: ChartColumn },
      { to: ROUTES.homework, label: 'Домашние задания', icon: BookOpenCheck },
      // Свой раздел, а не пункт админского `/attendance`: учитель показывает классу код и
      // смотрит журнал по своим урокам — всё на ролевых адресах (ATTENDANCE-TEACHER-001).
      { to: ROUTES.myAttendance, label: 'Посещаемость (QR)', icon: QrCode },
      // Учебники своих классов — только чтение (`/api/teacher/*`): назначает их
      // администрация из каталога школы (V179).
      { to: ROUTES.textbooks, label: 'Учебники', icon: Library },
      { to: ROUTES.workspace, label: 'Рабочее пространство', icon: LayoutGrid },
      // Отзывы пишет только учитель по своим классам (`/api/monthly-feedback/teacher/*`):
      // администратору эти адреса отвечают 403, поэтому в его меню пункта нет.
      { to: ROUTES.feedback, label: 'Обратная связь', icon: MessageSquareHeart },
      // Оба учительских сценария заявок собраны в раскрываемую группу.
      {
        label: 'Заявки',
        icon: Briefcase,
        children: [
          { to: ROUTES.serviceRequests, label: 'Сервисные заявки', icon: Wrench },
          { to: ROUTES.teacherRequests, label: 'Освобождения', icon: CalendarX2 },
        ],
      },
      { to: ROUTES.actionJournal, label: 'Журнал действий', icon: History },
    ],
  },
];

/**
 * Меню психолога — единственный пункт «Психологические тесты» (опросы психолога,
 * PSYCHOLOGIST-002), кабинет ни с чем не делится.
 * Без этой ветки роль без явного случая в {@link navSectionsForRole} получила бы весь
 * админский `NAV_SECTIONS` — функция различает только TEACHER и SUPER_ADMIN.
 */
export const PSYCHOLOGIST_NAV_SECTIONS: NavSection[] = [
  {
    id: 'psychologist',
    label: '',
    items: [
      { to: ROUTES.psychologistTests, label: 'Психологические тесты', icon: Brain },
    ],
  },
];

/**
 * Пункт «Сотрудники» внутри «Пользователей» — только Super Admin (SERVICE-FE-004 §3).
 *
 * Ветка собирается здесь, а не объявляется в `NAV_SECTIONS`, потому что зависит от роли:
 * держать её в общем списке и прятать при отрисовке значило бы разложить одно правило по
 * двум местам — меню и `isRouteAllowedForRole`.
 */
const EMPLOYEES_NAV_ITEM: NavItem = { to: ROUTES.employees, label: 'Сотрудники', icon: Wrench };
const KEYS_NAV_ITEM: NavItem = { to: ROUTES.keys, label: 'Ключи', icon: KeyRound };
/**
 * «Техника и инвентарь» стоит рядом с «Ключами», а не в учебном процессе: это учёт
 * школьного имущества, и ведёт его тот же Super Admin.
 */
const EQUIPMENT_NAV_ITEM: NavItem = { to: ROUTES.equipment, label: 'Техника и инвентарь', icon: Laptop };

export function navSectionsForRole(role: string | undefined): NavSection[] {
  if (role === 'TEACHER') return TEACHER_NAV_SECTIONS;
  if (role === 'PSYCHOLOGIST') return PSYCHOLOGIST_NAV_SECTIONS;
  if (role !== 'SUPER_ADMIN') return NAV_SECTIONS;

  return NAV_SECTIONS.map((section) =>
    section.id === 'platform'
      ? {
          ...section,
          items: [
            ...section.items.map((item) =>
              item.to === '/admin/users'
                ? { ...item, children: [...(item.children ?? []), EMPLOYEES_NAV_ITEM] }
                : item,
            ),
            KEYS_NAV_ITEM,
            EQUIPMENT_NAV_ITEM,
          ],
        }
      : section,
  );
}
