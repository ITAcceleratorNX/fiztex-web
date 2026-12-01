import type { BadgeTone } from '@/components/ui/Badge';
import { ApiError } from '@/lib/api';
import type { JournalStatus, JournalTarget, WorkKind } from '@/lib/homeworkResultsApi';

/**
 * Слова журнала результатов. Ничего не вычисляется: статус и доступные действия приходят с
 * сервера, здесь только их названия и тексты подтверждений.
 */

export const JOURNAL_STATUS_LABELS: Record<JournalStatus, string> = {
  IN_JOURNAL: 'В основном журнале',
  RESULTS_ONLY: 'Только в результатах',
};

export const JOURNAL_STATUS_TONES: Record<JournalStatus, BadgeTone> = {
  IN_JOURNAL: 'green',
  RESULTS_ONLY: 'gray',
};

export const TARGET_OPTIONS: { value: JournalTarget; label: string }[] = [
  { value: 'JOURNAL', label: 'Внести в основной журнал' },
  { value: 'RESULTS_ONLY', label: 'Оставить только в результатах' },
];

export const WORK_KIND_LABELS: Record<WorkKind, string> = {
  HOMEWORK: 'ДЗ',
  TEST: 'Тест',
};

const HISTORY_LABELS: Record<string, string> = {
  CONFIRMED: 'Результат подтверждён',
  UPDATED: 'Результат изменён',
  ADDED_TO_JOURNAL: 'Внесено в основной журнал',
  REMOVED_FROM_JOURNAL: 'Снято из основного журнала',
  IMPORTED: 'Перенесено из журнала',
};

export function historyActionLabel(action: string | undefined): string {
  return (action && HISTORY_LABELS[action]) ?? action ?? '—';
}

export function journalStatusOf(value: string | null | undefined): JournalStatus | null {
  return value === 'IN_JOURNAL' || value === 'RESULTS_ONLY' ? value : null;
}

export function workKindOf(value: string | null | undefined): WorkKind | null {
  return value === 'HOMEWORK' || value === 'TEST' ? value : null;
}

/** Чужая оценка за то же задание уже стоит в журнале — сервер прислал её значение. */
export type SlotConflict = { journalValue: string; resultValue: string };

export function slotConflictOf(error: unknown): SlotConflict | null {
  if (!(error instanceof ApiError) || error.code !== 'HOMEWORK_RESULT_JOURNAL_SLOT_TAKEN') return null;
  const details = (error.details ?? {}) as { journalValue?: unknown; resultValue?: unknown };
  return {
    journalValue: typeof details.journalValue === 'string' ? details.journalValue : '—',
    resultValue: typeof details.resultValue === 'string' ? details.resultValue : '—',
  };
}

/** Результат поменялся под рукой (другая вкладка, другой учитель) — экран перечитывает его. */
export function isStaleResult(error: unknown): boolean {
  return error instanceof ApiError
    && (error.code === 'HOMEWORK_RESULT_CHANGED' || error.code === 'HOMEWORK_WORK_UPDATED');
}

export function replaceConfirmText(conflict: SlotConflict): string {
  return `За это задание в основном журнале уже стоит оценка ${conflict.journalValue}. `
    + `Она будет заменена результатом ${conflict.resultValue} и войдёт в средний балл, рейтинг и итоговую `
    + 'оценку ученика. Ученик и родитель увидят изменение сразу.';
}

export function removeConfirmText(label: string): string {
  return `Оценка ${label} уйдёт из основного журнала: она перестанет учитываться в среднем балле, `
    + 'рейтинге и итоговой оценке ученика. Сам результат работы и его история сохранятся — '
    + 'внести его обратно можно в любой момент.';
}

export function addConfirmText(label: string): string {
  return `Оценка ${label} появится в основном журнале и будет учитываться в среднем балле, рейтинге `
    + 'и итоговой оценке ученика. Ученик и родитель увидят её сразу.';
}

/** Граница периода в адрес журнала: сервер принимает даты включительно. */
export function periodRange(period: { startDate?: string; endDate?: string } | undefined | null): {
  from: string | null;
  to: string | null;
} {
  return { from: period?.startDate ?? null, to: period?.endDate ?? null };
}

/**
 * Куда ведёт «Открыть работу» — в пределах прав. Учитель открывает работу ученика (экран
 * проверки под его токеном); администрации учительские адреса заданий закрыты, ей — карточка
 * урока, к которому выдано задание, а у самостоятельного задания перехода нет.
 */
export function workHref(
  row: { homeworkId?: number; studentProfileId?: number; lessonId?: number },
  role: string | null | undefined,
): string | null {
  if (role === 'TEACHER') {
    return row.homeworkId != null && row.studentProfileId != null
      ? `/homework/${row.homeworkId}/students/${row.studentProfileId}`
      : null;
  }
  return row.lessonId != null ? `/lesson-schedule/lessons/${row.lessonId}` : null;
}
