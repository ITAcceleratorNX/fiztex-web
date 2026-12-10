import { request } from '@/lib/api';
import type { Schema } from '@/lib/apiSchemas';
import type { HomeworkAiJob, HomeworkQuestion, SaveQuestionsRequest } from '@/lib/homeworkAiApi';

/**
 * Варианты учебного теста, сложность вопросов и распределение (TEST-GEN-002).
 *
 * <p>Контракт — `fiztex-back/docs/test-variants-contract.md`. Тест по-прежнему `Homework`
 * с `answerFormat = TEST`; здесь только то, что добавила задача: варианты, назначения
 * учеников, распределение тестов урока и анализ сложности.
 */

export type TestVariant = Schema<'TestVariantView'>;
export type TestVariants = Schema<'TestVariantsView'>;
export type VariantWarning = NonNullable<TestVariants['warnings']>[number];
export type VariantAssignment = Schema<'VariantAssignmentView'>;
export type VariantAssignments = Schema<'VariantAssignmentsView'>;
export type VariantChange = Schema<'VariantChangeView'>;
export type ChangeVariantRequest = Schema<'ChangeVariantRequest'>;
export type DistributionPreview = Schema<'DistributionPreview'>;
export type DistributionMode = Schema<'LessonDistributionRequest'>['mode'];
export type VariantSlot = Schema<'VariantSlot'>;
export type TestPlan = Schema<'TestPlan'>;
export type LessonTest = Schema<'LessonTestView'>;
export type LessonTests = Schema<'LessonTestsView'>;
export type DifficultyAnalysis = Schema<'DifficultyAnalysisView'>;
export type DifficultyProposal = Schema<'DifficultyProposalView'>;
export type DifficultyApply = Schema<'DifficultyApplyView'>;
export type SkipReason = NonNullable<Schema<'SkippedProposal'>['reason']>;
export type Difficulty = NonNullable<HomeworkQuestion['difficulty']>;
export type DifficultySource = NonNullable<HomeworkQuestion['difficultySource']>;
export type DifficultyMix = Schema<'DifficultyMix'>;

function idempotent(key: string) {
  return { 'Idempotency-Key': key };
}

export const testVariantsApi = {
  list: (homeworkId: number, signal?: AbortSignal) =>
    request<TestVariants>(`/homework/${homeworkId}/variants`, { signal }),

  /** Пустой вариант или копия другого (по желанию — с перемешанным порядком вопросов). */
  create: (homeworkId: number, body: Schema<'CreateVariantRequest'> = {}) =>
    request<TestVariants>(`/homework/${homeworkId}/variants`, { method: 'POST', body }),

  remove: (homeworkId: number, variantId: number) =>
    request<TestVariants>(`/homework/${homeworkId}/variants/${variantId}`, { method: 'DELETE' }),

  questions: (homeworkId: number, variantId: number, signal?: AbortSignal) =>
    request<HomeworkQuestion[]>(`/homework/${homeworkId}/variants/${variantId}/questions`, { signal }),

  /** Набор варианта заменяется целиком; `expectedRevision` защищает от второго окна. */
  saveQuestions: (homeworkId: number, variantId: number, body: SaveQuestionsRequest) =>
    request<HomeworkQuestion[]>(`/homework/${homeworkId}/variants/${variantId}/questions`, {
      method: 'PUT',
      body,
    }),

  /** Уровень меняется и у замороженного варианта: в проверке и баллах он не участвует. */
  setDifficulty: (homeworkId: number, questionId: number, difficulty: Difficulty | null) =>
    request<HomeworkQuestion>(`/homework/${homeworkId}/questions/${questionId}/difficulty`, {
      method: 'PATCH',
      body: { difficulty: difficulty ?? undefined },
    }),

  /** Перегенерация с подтверждением: результат ждёт `apply` / `discard` общей очереди. */
  regenerate: (
    homeworkId: number,
    questionId: number,
    key: string,
    body: Schema<'RegenerateQuestionRequest'>,
  ) =>
    request<HomeworkAiJob>(`/homework/${homeworkId}/questions/${questionId}/regenerate`, {
      method: 'POST',
      body,
      headers: idempotent(key),
    }),
};

export const variantAssignmentsApi = {
  list: (homeworkId: number, signal?: AbortSignal) =>
    request<VariantAssignments>(`/homework/${homeworkId}/variant-assignments`, { signal }),

  /** Предпросмотр ничего не пишет: раскладку подтверждают отдельно. */
  preview: (homeworkId: number, body: Schema<'VariantDistributionPreviewRequest'>) =>
    request<DistributionPreview>(`/homework/${homeworkId}/variant-assignments/preview`, {
      method: 'POST',
      body,
    }),

  confirm: (homeworkId: number, body: Schema<'VariantDistributionRequest'>) =>
    request<VariantAssignments>(`/homework/${homeworkId}/variant-assignments`, {
      method: 'PUT',
      body,
    }),

  change: (homeworkId: number, studentProfileId: number, body: ChangeVariantRequest) =>
    request<VariantChange>(`/homework/${homeworkId}/variant-assignments/${studentProfileId}`, {
      method: 'PUT',
      body,
    }),
};

export const lessonTestsApi = {
  list: (lessonId: number, signal?: AbortSignal) =>
    request<LessonTests>(`/lessons/${lessonId}/tests`, { signal }),

  preview: (lessonId: number, body: Schema<'LessonDistributionPreviewRequest'>) =>
    request<DistributionPreview>(`/lessons/${lessonId}/test-distribution/preview`, {
      method: 'POST',
      body,
    }),

  confirm: (lessonId: number, body: Schema<'LessonDistributionRequest'>) =>
    request<LessonTests>(`/lessons/${lessonId}/test-distribution`, { method: 'PUT', body }),
};

export const difficultyAnalysisApi = {
  start: (homeworkId: number, key: string, body: Schema<'StartDifficultyAnalysisRequest'>) =>
    request<HomeworkAiJob>(`/homework/${homeworkId}/difficulty-analyses`, {
      method: 'POST',
      body,
      headers: idempotent(key),
    }),

  get: (homeworkId: number, jobId: number, signal?: AbortSignal) =>
    request<DifficultyAnalysis>(`/homework/${homeworkId}/difficulty-analyses/${jobId}`, { signal }),

  apply: (homeworkId: number, jobId: number, body: Schema<'ApplyDifficultyRequest'>) =>
    request<DifficultyApply>(`/homework/${homeworkId}/difficulty-analyses/${jobId}/apply`, {
      method: 'POST',
      body,
    }),
};
