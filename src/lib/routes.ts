/**
 * Пути приложения в одном месте.
 *
 * <p>Приложение делится на две несвязанные зоны, и граница между ними — это то,
 * что легче всего сломать случайной правкой:
 *
 * - **публичная** (`/`, `/announcements/:id`, `/entrance`) — открывается без входа;
 * - **административная** (`/staff/login`, `/dashboard` и всё остальное) — под `Protected`.
 *
 * Главный экран отдан публичному разделу вступительных тестов, а вход
 * администратора уехал на неочевидный `/staff/login`: посторонний, открывший
 * корень сайта, видит анонсы, а не форму входа. Это не мера безопасности —
 * настоящая граница на бэкенде, — а вопрос того, кому адресована главная.
 */
export const ROUTES = {
  actionJournal: '/action-journal',
  /** Публичный раздел анонсов — главная страница сайта. */
  publicAnnouncements: '/',
  publicAnnouncement: (id: number | string) => `/announcements/${id}`,
  /** Ввод персонального кода и прохождение теста. */
  entrance: '/entrance',
  /**
   * Политика конфиденциальности. Язык — в query (`?lang=en`), чтобы у русской
   * и английской версии были отдельные ссылки: их спрашивают магазины приложений.
   */
  privacy: '/privacy',
  privacyIn: (locale: 'ru' | 'en') => (locale === 'ru' ? '/privacy' : `/privacy?lang=${locale}`),

  /** Вход администратора. */
  staffLogin: '/staff/login',
  /**
   * Обязательная смена пароля после входа временным (AUTH-BE-001 §9). Адрес нужен
   * отдельный: до смены бэкенд отвечает 403 на все учебные данные, и пускать человека
   * в раздел, где его встретят одни отказы, нельзя.
   */
  staffNewPassword: '/staff/new-password',
  /** Первый вход по коду активации, который выдал администратор. */
  staffActivate: '/staff/activate',
  /** «Забыли пароль?» — пароль восстанавливает школа, самостоятельного сброса нет. */
  staffForgotPassword: '/staff/forgot-password',
  /** Домашний экран администратора (раньше был на `/`). */
  dashboard: '/dashboard',
  /** Домашние задания учителя (HOMEWORK-005.1). */
  homework: '/homework',
  /** Учебники учителя: назначения классам и загрузка в библиотеку (LIBRARY-BE-001). */
  textbooks: '/textbooks',
  /** Учебники школы — каталог и назначения классам, раздел администрации (V179). */
  schoolTextbooks: '/admin/textbooks',
  /** Личная библиотека и папки учителя. */
  workspace: '/workspace',
  workspaceSection: (code: string) => `/workspace/sections/${encodeURIComponent(code)}`,
  workspaceFolder: (id: number | string) => `/workspace/folders/${id}`,
  workspaceTestNew: '/workspace/tests/new',
  workspaceTestEdit: (id: number | string) => `/workspace/tests/${id}/edit`,
  /** Ежемесячная обратная связь учителя: листы классов, публикация, закрытие месяца (MONTHLY-FEEDBACK-001). */
  feedback: '/feedback',
  /** Своё расписание учителя — ролевой экран поверх `/api/schedule/me/week`. */
  mySchedule: '/my-schedule',
  /** Классы, где учитель сейчас назначен классным руководителем. */
  myClass: '/my-class',
  /**
   * Пункт «Текущий урок»: адрес-переход, а не экран. Спрашивает
   * `GET /api/lessons/current` и уводит на карточку найденного урока.
   */
  currentLesson: '/current-lesson',
  /** Своё рабочее время учителя: заявка админу поверх `/api/teacher/availability`. */
  myAvailability: '/my-availability',
  /** Журнал класса и итоги четверти (GRADES-FE-001). */
  journal: '/grades',
  /**
   * Учебная отчётность администратора по школе. Не под `/grades` и не под `/my-class`:
   * экран читает `/api/admin/academic-reports`; классный руководитель видит свою
   * отчётность вкладкой «Моего класса».
   */
  reporting: '/reporting',
  /**
   * Отчётность учителя-предметника: свои классы по своему предмету, рейтинг и динамика.
   * Отдельно от `/reporting` — тот читает `/api/admin/academic-reports`, а учителю туда
   * нельзя; здесь — `/api/teacher/academic-reports`.
   */
  myReporting: '/my-reporting',
  /**
   * Политика оценивания школы (GRADES-003) — администрации. Не под `/grades`: тот префикс
   * открыт учителю, а экран читает `/api/admin/grading-policies`, и учительский токен
   * получил бы 401 и разлогинился.
   */
  gradingPolicy: '/admin/grading-policy',
  /** Посещаемость по школе — журнал месяца и незакрытые уроки (ATTENDANCE-001 §23). */
  attendance: '/attendance',
  /**
   * Раздел учителя «Посещаемость (QR)» (ATTENDANCE-TEACHER-001): уроки сегодня с кнопкой
   * «Показать QR», код урока и журнал месяца. Отдельно от `/attendance` — тот журнал школы
   * читает `/api/admin/*`, а учителю туда нельзя.
   */
  myAttendance: '/my-attendance',
  myAttendanceQr: (lessonId: number | string) => `/my-attendance/lessons/${lessonId}/qr`,
  myAttendanceMonth: '/my-attendance/month',
  /** Опросы: список и карточка (вопросы, аудитория, результаты, AI-анализ). */
  surveys: '/surveys',
  survey: (id: number | string) => `/surveys/${id}`,
  /** Сервисные заявки автора — Admin и Teacher (SERVICE-FE-001). */
  serviceRequests: '/service',
  serviceRequest: (id: number | string) => `/service/${id}`,
  /** Заявки учителя на освобождение / больничный (TEACHER-REQUEST-FE-001). */
  teacherRequests: '/teacher-requests',
  teacherRequest: (id: number | string) => `/teacher-requests/${id}`,
  /** Школьная очередь заявок учителей. */
  adminTeacherRequests: '/admin/teacher-requests',
  adminTeacherRequest: (id: number | string) => `/admin/teacher-requests/${id}`,
  /** Внутренние сотрудники — раздел Super Admin (SERVICE-FE-004 §3). */
  employees: '/admin/employees',
  /** Состояние физических ключей и журнал операций — read-only раздел Super Admin. */
  keys: '/admin/keys',
  /**
   * Учёт школьной техники и инвентаря — раздел Super Admin. В отличие от ключей, здесь
   * не только смотрят: технику ведёт тот же человек, который сидит в панели (ТЗ §2).
   */
  equipment: '/admin/equipment',
  /**
   * Кабинет психолога — его психологические тесты (PSYCHOLOGIST-002). Под капотом это опросы
   * с `origin=PSYCHOLOGICAL`: тот же раздел опросов, но свой адрес, чтобы у психолога не было
   * пути в школьные `/surveys`.
   */
  psychologistTests: '/psychologist/tests',
  psychologistTest: (id: number | string) => `/psychologist/tests/${id}`,
  /**
   * Свой профиль — единственный экран панели, доступный любой вошедшей роли:
   * он читает `/api/me/profile`, путь без идентификатора, и чужой профиль отсюда
   * не открыть в принципе. Поэтому он не попадает ни в один ролевой список
   * разделов, а разрешается отдельной веткой в `isRouteAllowedForRole`.
   */
  profile: '/profile',
} as const;

/**
 * Разделы, которые ТЗ отдаёт одному Super Admin.
 *
 * Это маршрутизация, а не защита: настоящая граница на бэкенде — глобальные списки
 * заявок закрыты правом `SERVICE_REQUEST_GLOBAL_VIEW`, которое есть только у него
 * (SERVICE-BE-007 §1). Раздел сотрудников бэкенд, наоборот, открывает и обычному
 * администратору — здесь он спрятан потому, что §3 адресует его Super Admin, и это
 * решение продуктовое.
 */
const SUPER_ADMIN_ROUTE_PREFIXES = [ROUTES.employees, ROUTES.keys, ROUTES.equipment];

/**
 * Роли, у которых веб-кабинета нет: ученик и родитель работают только в мобильном
 * приложении (пилот, пункт 5.1). Раньше панель пускала их и показывала меню
 * администратора — любой пункт заканчивался отказом или ошибкой сервера.
 *
 * Это маршрутизация, а не защита: права на `/api/*` проверяет бэкенд, и мобильному
 * родителю те же адреса по-прежнему открыты.
 */
const MOBILE_ONLY_ROLES: ReadonlySet<string> = new Set(['STUDENT', 'PARENT']);

export function isMobileOnlyRole(role: string | undefined): boolean {
  return role != null && MOBILE_ONLY_ROLES.has(role);
}

export const MOBILE_ONLY_MESSAGE =
  'Ученики и родители входят через мобильное приложение PhysTech. Веб-версия — для учителей и администрации школы.';

/** Куда возвращать после входа, если пользователь не шёл на конкретную страницу. */
export const DEFAULT_AUTHENTICATED_ROUTE = ROUTES.dashboard;

/**
 * Стартовый экран по роли.
 *
 * Дашборд — админский: он сразу читает `/api/admin/academic-years`, а учительскому токену
 * это 401. Общий `request()` не отличает «нет прав» от «протух токен» (бэкенд в обоих
 * случаях отдаёт голый 401 без тела) и на всякий случай завершает сессию — учитель входил
 * и его тут же выбрасывало обратно на форму. Поэтому учителя встречает его собственный
 * раздел, а не общая главная.
 *
 * Меню учителя ограничено теми же правилами (`navSectionsForRole`), а прямой заход на
 * чужой адрес разворачивает `isRouteAllowedForRole`.
 */
export function landingRouteForRole(role: string | undefined): string {
  if (role === 'TEACHER') return ROUTES.homework;
  // Тот же случай, что у учителя: `/dashboard` читает `/api/admin/academic-years`,
  // психологу это 401 — и общий `request()` завершил бы сессию вместо «сюда нельзя».
  if (role === 'PSYCHOLOGIST') return ROUTES.psychologistTests;
  return DEFAULT_AUTHENTICATED_ROUTE;
}

/**
 * Куда вести после входа с учётом того, откуда пользователя развернули.
 *
 * `Protected` запоминает страницу, на которую человек шёл, — но учителя разворачивает
 * с админских страниц сам бэкенд (401 → сессия сброшена), и в `from` оседает ровно тот
 * адрес, который его только что выбросил. Наивное «вернуть на from» превращает это в
 * петлю: вход → админская страница → 401 → форма входа с тем же `from` → вход → …
 * Выйти из неё нельзя, пока не почистишь состояние истории вручную.
 *
 * Поэтому `from` принимается, только если ведёт в доступный роли раздел — список тот же,
 * что у `isRouteAllowedForRole`, чтобы вход и навигация не расходились в правилах.
 */
export function loginRedirectTarget(from: unknown, role: string | undefined): string {
  return resolveLoginRedirect(from, role).target;
}

export interface LoginRedirectResolution {
  target: string;
  notice?: string;
}

/**
 * Выбирает безопасный адрес входа с учётом роли и того, кому принадлежала
 * истёкшая сессия. Контекст страницы не переносится в другой аккаунт.
 */
export function resolveLoginRedirect(
  from: unknown,
  role: string | undefined,
  previousLogin?: unknown,
  currentLogin?: unknown,
): LoginRedirectResolution {
  const landing = landingRouteForRole(role);
  const previousIdentity = normalizeLoginIdentity(previousLogin);
  const currentIdentity = normalizeLoginIdentity(currentLogin);

  if (previousIdentity && previousIdentity !== currentIdentity) {
    return {
      target: landing,
      notice: 'Вы вошли в другой аккаунт. Страница предыдущей сессии не открыта; показан стартовый раздел вашей роли.',
    };
  }

  const target = parseSafeReturnTo(from);
  if (!target) return { target: landing };

  const pathname = new URL(target, 'https://fiztex.local').pathname;
  if (!isRouteAllowedForRole(pathname, role)) {
    return {
      target: landing,
      notice: `У этой учётной записи нет доступа к разделу ${pathname}. Открыт стартовый раздел вашей роли.`,
    };
  }

  return { target };
}

/**
 * Доступен ли маршрут этой роли.
 *
 * Чужие разделы панели читают `/api/admin/*`, а это 401, который общий `request()`
 * трактует как конец сессии. Поэтому прямой заход туда разворачиваем сами — молча и
 * без запроса, иначе пользователь вместо «сюда нельзя» получает выход из системы.
 *
 * Это не замена серверной проверке прав: настоящая граница на бэкенде (ТЗ §3),
 * здесь — только маршрутизация.
 */
export function isRouteAllowedForRole(path: string, role: string | undefined): boolean {
  if (isMobileOnlyRole(role)) return false;
  if (matchesRoutePrefix(path, ROUTES.actionJournal)) return ['ADMIN', 'SUPER_ADMIN', 'TEACHER'].includes(role ?? '');
  // Профиль общий: он не читает ни одного административного адреса, и роли,
  // которым панель показывает три раздела, тоже должны знать, под кем вошли.
  if (matchesRoutePrefix(path, ROUTES.profile)) return true;
  if (matchesRoutePrefix(path, ROUTES.myClass)) return role === 'TEACHER';
  if (SUPER_ADMIN_ROUTE_PREFIXES.some((prefix) => matchesRoutePrefix(path, prefix))) {
    return role === 'SUPER_ADMIN';
  }
  if (role === 'PSYCHOLOGIST') {
    return PSYCHOLOGIST_ROUTE_PREFIXES.some((prefix) => matchesRoutePrefix(path, prefix));
  }
  if (role !== 'TEACHER') return true;
  return TEACHER_ROUTE_PREFIXES.some((prefix) => matchesRoutePrefix(path, prefix));
}

function matchesRoutePrefix(path: string, prefix: string): boolean {
  return prefix.endsWith('/')
    ? path.startsWith(prefix)
    : path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Разделы, доступные учителю.
 *
 * Урок сюда входит не целиком: `/lesson-schedule` — админский конструктор расписания и
 * его настройки, они читают `/api/admin/*`. А вот конкретный урок (`/lesson-schedule/
 * lessons/:id`, его посещаемость и его ДЗ) — ролевой экран: бэкенд отдаёт карточку по
 * `/api/lessons/*` всем ролям и сам решает, что в ней доступно. Без этой ветки учитель
 * не мог открыть ни собственный урок, ни создать из него задание (FE-Teacher-002 §2.1).
 *
 * Своё расписание (`/my-schedule`) — тоже ролевой экран: он читает `/api/schedule/me/week`
 * и служит учителю входом в эти самые уроки. Админский конструктор ему по-прежнему закрыт.
 *
 * Своё рабочее время (`/my-availability`) и сервисные заявки (`/service`) — из той же
 * породы: оба читают ролевые эндпоинты вне `/api/admin/*`, и оба уже стоят в меню учителя.
 *
 * «Посещаемость (QR)» (`/my-attendance`) читает только ролевые адреса: свои уроки дня
 * (`/api/schedule/me/today`), код урока и журнал учителя (`/api/attendance/teacher-journal`).
 *
 * «Текущий урок» (`/current-lesson`) — тоже ролевой: `GET /api/lessons/current` бэкенд
 * открывает ученику, учителю и родителю, а администратору отвечает 403 — «своего» урока
 * у него нет.
 */
const TEACHER_ROUTE_PREFIXES = [
  ROUTES.workspace,
  ROUTES.homework,
  ROUTES.myAttendance,
  ROUTES.textbooks,
  ROUTES.feedback,
  ROUTES.mySchedule,
  ROUTES.myClass,
  ROUTES.currentLesson,
  ROUTES.myAvailability,
  ROUTES.journal,
  ROUTES.myReporting,
  ROUTES.serviceRequests,
  ROUTES.teacherRequests,
  '/lesson-schedule/lessons/',
];

/**
 * Разделы, доступные психологу: его психологические тесты (список и карточка). Конструктора
 * тестов `/tests/` здесь больше нет — психологический тест живёт на опросах (PSYCHOLOGIST-002).
 */
const PSYCHOLOGIST_ROUTE_PREFIXES = [ROUTES.psychologistTests];

/**
 * Безопасный разбор `state.from` при редиректе на вход: принимаем только
 * внутренние пути. Внешний URL в `from` превратил бы форму входа в открытый
 * редирект.
 */
export function safeRedirectTarget(from: unknown): string {
  return parseSafeReturnTo(from) ?? DEFAULT_AUTHENTICATED_ROUTE;
}

function parseSafeReturnTo(from: unknown): string | null {
  if (
    typeof from !== 'string' ||
    !from.startsWith('/') ||
    from.startsWith('//') ||
    from.startsWith('/\\')
  ) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(from, 'https://fiztex.local');
  } catch {
    return null;
  }
  if (url.origin !== 'https://fiztex.local') return null;

  // Публичные страницы не требуют входа и не должны стать целью авторедиректа.
  if (
    url.pathname === ROUTES.publicAnnouncements ||
    url.pathname === '/announcements' ||
    url.pathname.startsWith('/announcements/')
  ) {
    return null;
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

function normalizeLoginIdentity(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return value.trim().toLowerCase();
}
