import { ApiError } from '@/lib/api';
import { pluralRu as plural } from '@/lib/format';
import type {
  Difficulty,
  DistributionMode,
  DistributionPreview,
  SkipReason,
  TestVariant,
  VariantAssignment,
  VariantWarning,
} from '@/lib/testVariantsApi';

/**
 * Слова и правила экранов вариантов теста (TEST-GEN-002, ТЗ Frontend «AI-тесты: сложность и
 * варианты»). Ничего из серверных решений здесь не вычисляется: раскладку, сопоставимость
 * вариантов и заморозку присылает бэкенд. Тут — только подписи, проверка формы до отправки
 * (тем же правилом, что у сервера) и правка уже присланной раскладки руками.
 */

export const MAX_VARIANTS = 4;
/**
 * Предел вопросов в одном варианте при генерации. Бэкенд держит его настройкой
 * `homework.ai.max-questions` (30) и отклоняет больше; число в квоте не приходит, поэтому
 * здесь оно — подсказка до отправки, а не правило.
 */
export const MAX_GENERATED_QUESTIONS = 30;

// ─── Сложность ───────────────────────────────────────────────────────────────

export const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: 'Лёгкий',
  MEDIUM: 'Средний',
  HARD: 'Сложный',
};

export const UNDEFINED_DIFFICULTY_LABEL = 'Не определено';

export function difficultyLabel(difficulty: Difficulty | null | undefined): string {
  return difficulty ? DIFFICULTY_LABELS[difficulty] : UNDEFINED_DIFFICULTY_LABEL;
}

/** Цвет флажка; текст рядом обязателен — цвет один не читается. */
export const DIFFICULTY_TONES: Record<Difficulty | 'NONE', { flag: string; chip: string }> = {
  EASY: { flag: 'text-green-600', chip: 'bg-success-bg text-success-fg' },
  MEDIUM: { flag: 'text-orange-400', chip: 'bg-orange-50 text-orange-700' },
  HARD: { flag: 'text-red-500', chip: 'bg-red-50 text-red-700' },
  NONE: { flag: 'text-gray-300', chip: 'bg-neutral-bg text-neutral-fg' },
};

export const SKIP_REASON_LABELS: Record<SkipReason, string> = {
  NO_PROPOSAL: 'ИИ не хватило данных — уровень оставлен как был',
  MANUAL_LEVEL: 'уровень задан вручную — не перезаписан',
  CHANGED: 'вопрос изменили после анализа',
  REMOVED: 'вопрос удалён',
  UNCHANGED: 'уровень не изменился',
};

// ─── Варианты ────────────────────────────────────────────────────────────────

export function variantLabel(position: number | null | undefined): string {
  return position != null ? `Вариант ${position}` : 'Вариант не назначен';
}

export const VARIANT_WARNING_LABELS: Record<VariantWarning, string> = {
  QUESTION_COUNT_DIFFERS: 'в вариантах разное число вопросов',
  DIFFICULTY_MIX_DIFFERS: 'в вариантах разный состав по сложности',
  MAX_SCORE_DIFFERS: 'у вариантов разный максимальный балл',
};

/** Одна фраза-предупреждение о несопоставимости; публикацию оно не блокирует. */
export function variantWarningText(warnings: VariantWarning[] | undefined): string | null {
  if (!warnings || warnings.length === 0) return null;
  const parts = warnings.map((warning) => VARIANT_WARNING_LABELS[warning]);
  return `Варианты несопоставимы: ${parts.join(', ')}. Публиковать можно, но ученики получат разные по трудности задания.`;
}

/** «12 вопросов · 5 / 3 / 4 · макс. 15» — сводка варианта под вкладкой. */
export function variantSummary(variant: TestVariant): string {
  const count = variant.questionCount ?? 0;
  const mix = variant.difficulty;
  const parts = [`${count} ${plural(count, ['вопрос', 'вопроса', 'вопросов'])}`];
  if (mix) {
    const levels = `лёгких ${mix.easy ?? 0} · средних ${mix.medium ?? 0} · сложных ${mix.hard ?? 0}`;
    parts.push((mix.undefined ?? 0) > 0 ? `${levels} · не определено ${mix.undefined}` : levels);
  }
  parts.push(`макс. ${formatScore(variant.maxScore)}`);
  return parts.join(' · ');
}

export function formatScore(score: number | null | undefined): string {
  if (score == null) return '0';
  return Number.isInteger(score) ? String(score) : String(score).replace('.', ',');
}

// ─── Генерация по составу ────────────────────────────────────────────────────

export interface CompositionInput {
  easy: number;
  medium: number;
  hard: number;
  open: number;
  variants: number;
}

export interface CompositionErrors {
  total?: string;
  open?: string;
  variants?: string;
  easy?: string;
  medium?: string;
  hard?: string;
}

function isCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

export function compositionTotal(input: Pick<CompositionInput, 'easy' | 'medium' | 'hard'>): number {
  return input.easy + input.medium + input.hard;
}

/**
 * Правила формы генерации — те же, что у сервера (`HomeworkTestComposition`): уровень —
 * целое неотрицательное, ноль по уровню допустим, пустой состав и больше лимита — нет,
 * открытых не больше общего числа, вариантов 1–4. Пустая карта — можно запускать.
 */
export function validateComposition(
  input: CompositionInput,
  max = MAX_GENERATED_QUESTIONS,
): CompositionErrors {
  const errors: CompositionErrors = {};
  (['easy', 'medium', 'hard'] as const).forEach((level) => {
    if (!isCount(input[level])) errors[level] = 'Целое число от нуля';
  });
  const total = compositionTotal(input);
  if (!errors.easy && !errors.medium && !errors.hard) {
    if (total === 0) errors.total = 'Укажите хотя бы один вопрос';
    else if (total > max) errors.total = `Не больше ${max} вопросов в варианте`;
  }
  if (!isCount(input.open)) errors.open = 'Целое число от нуля';
  else if (input.open > total) errors.open = 'Открытых не может быть больше, чем вопросов';
  if (!Number.isInteger(input.variants) || input.variants < 1 || input.variants > MAX_VARIANTS) {
    errors.variants = `От 1 до ${MAX_VARIANTS}`;
  }
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.values(errors).some(Boolean);
}

// ─── Попытка ученика ─────────────────────────────────────────────────────────

export type AttemptState = 'NOT_STARTED' | 'IN_PROGRESS' | 'FINISHED';

export const ATTEMPT_STATE_LABELS: Record<AttemptState, string> = {
  NOT_STARTED: 'Не начата',
  IN_PROGRESS: 'В процессе',
  FINISHED: 'Завершена',
};

/**
 * Состояние попытки по назначению — отдельно от статуса сдачи (ТЗ: «не смешивать»).
 * Начало — первая выдача вопросов (`startedAt`), завершение — сданная работа.
 */
export function attemptState(assignment: Pick<VariantAssignment, 'startedAt' | 'submissionStatus'>): AttemptState {
  if (assignment.submissionStatus === 'SUBMITTED' || assignment.submissionStatus === 'DONE') return 'FINISHED';
  if (assignment.startedAt) return 'IN_PROGRESS';
  return 'NOT_STARTED';
}

/** Подробности 409 `HOMEWORK_VARIANT_ATTEMPT_STARTED` — что учитель потеряет при сбросе. */
export interface StartedConflict {
  startedAt?: string;
  submissionStatus?: VariantAssignment['submissionStatus'];
  attemptCount?: number;
  gradeExists?: boolean;
}

export function startedConflictOf(error: unknown): StartedConflict | null {
  if (!(error instanceof ApiError) || error.code !== 'HOMEWORK_VARIANT_ATTEMPT_STARTED') return null;
  const details = (error.details ?? {}) as Record<string, unknown>;
  return {
    startedAt: typeof details.startedAt === 'string' ? details.startedAt : undefined,
    submissionStatus: details.submissionStatus as StartedConflict['submissionStatus'],
    attemptCount: typeof details.attemptCount === 'number' ? details.attemptCount : undefined,
    gradeExists: details.gradeExists === true,
  };
}

export function isGradeActionRequired(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'GRADE_ACTION_REQUIRED';
}

/** Человеческий текст известных отказов вариантов; остальное — сообщение сервера. */
export function variantErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.code) {
    case 'HOMEWORK_VARIANTS_LIMIT':
      return `В тесте может быть не больше ${MAX_VARIANTS} вариантов`;
    case 'HOMEWORK_VARIANT_LAST':
      return 'Последний вариант удалить нельзя';
    case 'HOMEWORK_VARIANT_IN_USE':
      return 'Вариант уже открыли или он назначен ученикам — удалить его нельзя';
    case 'HOMEWORK_QUESTIONS_LOCKED':
      return 'Вариант уже открыли ученики — его вопросы и ключи больше не меняются';
    case 'HOMEWORK_VARIANT_REVISION_CHANGED':
      return 'Вариант изменили в другом окне. Обновите его — ваши правки останутся в форме';
    case 'HOMEWORK_VARIANTS_NOT_READY':
      return notReadyMessage(error);
    default:
      return error.message || fallback;
  }
}

function notReadyMessage(error: ApiError): string {
  const details = (error.details ?? {}) as Record<string, unknown>;
  const empty = Array.isArray(details.emptyVariantPositions) ? details.emptyVariantPositions as number[] : [];
  const unassigned = Array.isArray(details.unassignedStudentIds) ? details.unassignedStudentIds as number[] : [];
  if (empty.length > 0) {
    return `Нельзя опубликовать: в ${empty.map((p) => `варианте ${p}`).join(', ')} нет вопросов`;
  }
  if (unassigned.length > 0) {
    return `Нельзя опубликовать: ${unassigned.length} ${plural(unassigned.length, ['ученику', 'ученикам', 'ученикам'])} не назначен вариант. Откройте «Получатели и варианты»`;
  }
  return error.message;
}

// ─── Распределение ───────────────────────────────────────────────────────────

/** Раскладка, которую правит учитель: предпросмотр сервера плюс ручные правки. */
export interface PlanTest {
  homeworkId: number;
  title: string;
  variants: Array<{ variantId: number; position: number; studentIds: number[] }>;
}

export interface Plan {
  mode: DistributionMode;
  tests: PlanTest[];
  /** Ключи `homeworkId:studentId`, которые учитель поставил руками. */
  manual: Set<string>;
  /** Кого сервер не смог разложить — подтверждать с ними нельзя. */
  unplaced: number[];
}

export function planFromPreview(preview: DistributionPreview, mode: DistributionMode): Plan {
  return {
    mode,
    tests: (preview.tests ?? []).map((test) => ({
      homeworkId: test.homeworkId ?? 0,
      title: test.title ?? 'Тест',
      variants: (test.variants ?? [])
        .map((slot) => ({
          variantId: slot.variantId ?? 0,
          position: slot.position ?? 0,
          studentIds: [...(slot.studentIds ?? [])],
        }))
        .sort((a, b) => a.position - b.position),
    })),
    manual: new Set(),
    unplaced: [...(preview.unplacedStudentIds ?? [])],
  };
}

export interface Placement {
  homeworkId: number;
  variantId: number;
  position: number;
}

/** Где стоит ученик: в режиме «все тесты» — по строке на тест, в режиме групп — одна. */
export function placementsOf(plan: Plan, studentId: number): Placement[] {
  const found: Placement[] = [];
  for (const test of plan.tests) {
    for (const variant of test.variants) {
      if (variant.studentIds.includes(studentId)) {
        found.push({ homeworkId: test.homeworkId, variantId: variant.variantId, position: variant.position });
      }
    }
  }
  return found;
}

/**
 * Поставить ученика в вариант теста. В режиме «один тест на ученика» он уходит из всех
 * остальных тестов; в режиме «все тесты» меняется только строка этого теста.
 */
export function placeStudent(plan: Plan, studentId: number, homeworkId: number, variantId: number): Plan {
  const single = plan.mode === 'ONE_TEST_PER_STUDENT';
  const tests = plan.tests.map((test) => {
    if (!single && test.homeworkId !== homeworkId) return test;
    return {
      ...test,
      variants: test.variants.map((variant) => {
        const without = variant.studentIds.filter((id) => id !== studentId);
        const target = test.homeworkId === homeworkId && variant.variantId === variantId;
        return { ...variant, studentIds: target ? [...without, studentId] : without };
      }),
    };
  });
  const manual = new Set(plan.manual);
  manual.add(`${homeworkId}:${studentId}`);
  return { ...plan, tests, manual, unplaced: plan.unplaced.filter((id) => id !== studentId) };
}

export function isManual(plan: Plan, homeworkId: number, studentId: number): boolean {
  return plan.manual.has(`${homeworkId}:${studentId}`);
}

/**
 * Почему подтверждать нельзя. Пусто — можно. Правило ТЗ: без тестов или получателей, с
 * неназначенными учениками, а в режиме групп — с учеником в двух тестах.
 */
export function planProblems(plan: Plan, studentIds: number[]): string[] {
  const problems: string[] = [];
  if (plan.tests.length === 0) problems.push('Не выбран ни один тест');
  if (studentIds.length === 0) problems.push('Не выбран ни один ученик');
  const unassigned = studentIds.filter((id) => {
    const placed = placementsOf(plan, id).length;
    return plan.mode === 'EVERY_TEST' ? placed < plan.tests.length : placed === 0;
  });
  if (unassigned.length > 0) {
    problems.push(`${unassigned.length} ${plural(unassigned.length, ['ученик не назначен', 'ученика не назначены', 'учеников не назначены'])}`);
  }
  if (plan.mode === 'ONE_TEST_PER_STUDENT' && studentIds.some((id) => placementsOf(plan, id).length > 1)) {
    problems.push('Ученик стоит сразу в двух тестах');
  }
  return problems;
}

/** Учеников меньше, чем вариантов, — предупреждение, не ошибка: пустые варианты допустимы. */
export function fewerStudentsWarning(plan: Plan, studentCount: number): string | null {
  const variants = Math.max(0, ...plan.tests.map((test) => test.variants.length));
  if (studentCount === 0 || studentCount >= variants) return null;
  return `Учеников (${studentCount}) меньше, чем вариантов (${variants}) — часть вариантов останется без учеников. Это допустимо.`;
}

export function planToTests(plan: Plan) {
  return plan.tests.map((test) => ({
    homeworkId: test.homeworkId,
    variants: test.variants.map((variant) => ({ variantId: variant.variantId, studentIds: variant.studentIds })),
  }));
}

export const DISTRIBUTION_MODE_LABELS: Record<NonNullable<DistributionMode>, { title: string; hint: string }> = {
  EVERY_TEST: { title: 'Все тесты — каждому', hint: 'Каждый ученик выполняет все выбранные тесты' },
  ONE_TEST_PER_STUDENT: { title: 'Один тест на ученика', hint: 'Ученики делятся между тестами' },
};

export function distributionErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось подтвердить распределение';
  switch (error.code) {
    case 'HOMEWORK_DISTRIBUTION_STUDENT_OUTSIDE_CLASS':
      return 'В раскладке есть ученик не из класса урока';
    case 'HOMEWORK_DISTRIBUTION_DUPLICATE_STUDENT':
      return 'Ученик стоит дважды — в одном тесте или в двух тестах режима групп';
    case 'HOMEWORK_VARIANT_STUDENT_NOT_RECIPIENT':
      return 'Ученик не получает этот тест';
    case 'HOMEWORK_VARIANT_ATTEMPT_STARTED':
      return 'Кто-то из учеников уже начал тест — его вариант менять нельзя. Обновите распределение';
    case 'HOMEWORK_RECIPIENTS_LOCKED':
      return 'По тесту уже есть сдачи — получателей менять нельзя';
    default:
      return error.message || 'Не удалось подтвердить распределение';
  }
}
