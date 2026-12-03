import type {
  JournalCalendar,
  JournalEvent,
  JournalQuery,
  JournalState,
} from "@/lib/actionJournalApi";
import { pluralRu } from "@/lib/format";

export const VIEWS = [
  ["ALL", "Все события", "total"],
  ["CHANGES", "История изменений", "changes"],
  ["ACTIVITY", "Активность пользователей", "activity"],
  ["SYSTEM", "Системные события", "system"],
] as const;
export const GROUPS = [
  ["", "Без группировки"],
  ["ATTEMPT", "По попытке теста"],
  ["OPERATION", "По операции"],
  ["LESSON", "По уроку"],
  ["OBJECT", "По объекту"],
  ["STUDENT", "По ученику"],
  ["ACTOR", "По пользователю"],
] as const;
export const PERIODS = [
  ["ALL", "За всё время"],
  ["TODAY", "Сегодня"],
  ["YESTERDAY", "Вчера"],
  ["WEEK", "Неделя"],
  ["MONTH", "Месяц"],
  ["QUARTER", "Четверть"],
  ["ACADEMIC_YEAR", "Учебный год"],
  ["CUSTOM", "Произвольные даты"],
] as const;
export const MODULE_LABELS: Record<string, string> = {
  grading: "Оценки",
  assessment: "СОР/СОЧ",
  finalgrade: "Итоговые оценки",
  attestation: "Аттестация",
  attendance: "Посещаемость",
  absence: "Причины отсутствия",
  homework: "Домашние задания",
  homeworkresult: "Результаты ДЗ",
  admissions: "Вступительные тесты",
  schedule: "Расписание",
  school: "Школа",
  lesson: "Уроки",
  ktp: "КТП",
  ksp: "КСП",
  aireport: "AI-отчёты",
  account: "Аккаунты",
  access: "Пользователи и доступы",
  equipment: "Техника",
  keys: "Ключи",
  teacherrequest: "Заявки сотрудников",
  servicerequest: "Сервисные заявки",
  monthlyfeedback: "Обратная связь",
  lessonfeedback: "Комментарии родителям",
  survey: "Опросы",
  achievement: "Достижения",
  library: "Учебники",
  workspace: "Рабочее пространство",
  content: "Материалы",
  contentembed: "Вложения",
  imports: "Импорт",
  reporting: "Отчётность",
  notification: "Уведомления",
  audit: "Журнал действий",
};
export const OUTCOMES: Record<string, string> = {
  SUCCESS: "Успешно",
  FAILED: "Ошибка",
  DENIED: "Отказ",
  MIXED: "Смешанный результат",
};
export const FIELD_LABELS: Record<string, string> = {
  academicYear: "Учебный год",
  class: "Класс",
  subgroup: "Подгруппа",
  subject: "Предмет",
  student: "Ученик",
  lesson: "Урок",
  homework: "Домашнее задание",
};
export function initialJournalState(): JournalState {
  return {
    filter: {},
    extra: {},
    view: "ALL",
    provenance: "OFFICIAL",
    pageSize: 25,
    period: "WEEK",
  };
}

function dayShift(day: string, amount: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}
export function schoolDay(now: Date, timezone: string): string {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) => p.find((v) => v.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function resolvePeriod(
  state: JournalState,
  timezone: string,
  calendar?: JournalCalendar,
  now = new Date(),
): { from?: string; to?: string; error?: string } {
  const today = schoolDay(now, timezone);
  switch (state.period) {
    case "TODAY":
      return { from: today, to: today };
    case "YESTERDAY":
      return { from: dayShift(today, -1), to: dayShift(today, -1) };
    case "WEEK": {
      const weekDay = new Date(`${today}T12:00:00Z`).getUTCDay();
      const monday = dayShift(today, -(weekDay + 6) % 7);
      return { from: monday, to: dayShift(monday, 6) };
    }
    case "MONTH": {
      const d = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + 1);
      return {
        from: `${today.slice(0, 7)}-01`,
        to: dayShift(d.toISOString().slice(0, 10), -1),
      };
    }
    case "QUARTER": {
      const p = calendar?.periods?.find(
        (p) =>
          p.current ||
          (p.startDate &&
            p.endDate &&
            p.startDate <= today &&
            p.endDate >= today),
      );
      return p?.startDate && p.endDate
        ? { from: p.startDate, to: p.endDate }
        : {
            error:
              "В школьном календаре не найден текущий учебный период. Выберите даты вручную.",
          };
    }
    case "ACADEMIC_YEAR":
      return calendar?.academicYear?.startDate && calendar.academicYear.endDate
        ? {
            from: calendar.academicYear.startDate,
            to: calendar.academicYear.endDate,
          }
        : { error: "Границы учебного года недоступны. Выберите даты вручную." };
    case "CUSTOM": {
      const { from, to } = state.filter ?? {};
      if (!from || !to) return { error: "Укажите начало и конец периода." };
      const valid = (s: string) =>
        /^\d{4}-\d{2}-\d{2}$/.test(s) &&
        Number.isFinite(Date.parse(s)) &&
        new Date(s).toISOString().slice(0, 10) === s;
      if (!valid(from) || !valid(to) || from > to)
        return {
          error: "Проверьте даты: начало периода должно быть не позже конца.",
        };
      return { from, to };
    }
    default:
      return {};
  }
}
export function screenQuery(
  state: JournalState,
  period: { from?: string; to?: string },
  page = 0,
): JournalQuery {
  return {
    ...state.filter,
    ...period,
    ...state.extra,
    view: state.view,
    provenance: state.provenance,
    groupBy: state.groupBy,
    page,
    size: state.pageSize ?? 25,
  };
}
export function changedValue(value: unknown, state?: string): string {
  if (state === "NOT_APPLICABLE") return "Не применимо";
  if (state === "UNKNOWN" || value === undefined) return "Нет данных";
  if (state === "EMPTY" || value === null) return "Пусто";
  if (typeof value === "boolean") return value ? "Да" : "Нет";
  if (typeof value === "string" || typeof value === "number")
    return String(value);
  // Never dump source JSON/diagnostic payload into a user's card.
  return "Состав изменён";
}
export function dateTime(
  value?: string,
  timezone = "UTC",
  timeOnly = false,
  seconds = false,
): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "Нет данных";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: timezone,
    ...(timeOnly
      ? {}
      : ({ day: "2-digit", month: "2-digit", year: "numeric" } as const)),
    hour: "2-digit",
    minute: "2-digit",
    ...(timeOnly && !seconds ? {} : ({ second: "2-digit" } as const)),
  }).format(new Date(value));
}
export function objectRoute(event: JournalEvent): string | null {
  if (event.object?.status === "DELETED") return null;
  const n = event.object?.navigation,
    p = n?.parameters;
  const id = n?.kind === "HOMEWORK" ? p?.homeworkId : p?.lessonId;
  if (!id || !/^[1-9]\d*$/.test(id)) return null;
  if (n?.kind === "HOMEWORK") return `/homework/${id}`;
  if (n?.kind === "LESSON") return `/lesson-schedule/lessons/${id}`;
  if (n?.kind === "LESSON_GRADEBOOK")
    return `/lesson-schedule/lessons/${id}/grades`;
  return null;
}

/**
 * Полнота сигналов попытки считает сервер по номерам событий (`telemetryState`):
 * GAPS — часть не дошла, NO_GAPS — разрывов нет, но хвост перед закрытием приложения
 * невидим, UNKNOWN — сессий наблюдения не было. Отсутствие сигналов не выдаём за полноту.
 */
export function signalCompleteness(attempt?: {
  telemetryState?: string;
  missingSignals?: number;
} | null): { incomplete: boolean; text: string } {
  if (attempt?.telemetryState === "GAPS") {
    const n = Math.max(1, attempt.missingSignals ?? 1);
    return {
      incomplete: true,
      text: `История неполная: не дошло не менее ${n} ${pluralRu(n, ["сигнала", "сигналов", "сигналов"])} с устройства ученика.`,
    };
  }
  if (attempt?.telemetryState === "NO_GAPS")
    return {
      incomplete: false,
      text: "Разрывов в сигналах нет. Сигналы, не отправленные до закрытия приложения, сервер увидеть не может.",
    };
  return { incomplete: false, text: "Полнота клиентских сигналов неизвестна." };
}
