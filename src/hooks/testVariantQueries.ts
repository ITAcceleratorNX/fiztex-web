import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Schema } from '@/lib/apiSchemas';
import {
  difficultyAnalysisApi,
  lessonTestsApi,
  testVariantsApi,
  variantAssignmentsApi,
  type ChangeVariantRequest,
  type Difficulty,
} from '@/lib/testVariantsApi';
import type { SaveQuestionsRequest } from '@/lib/homeworkAiApi';

/**
 * Запросы вариантов теста (TEST-GEN-002). Ключи — в пространстве `['homework']`: любое
 * действие с заданием сбрасывает раздел целиком (так устроены `queries.ts`), и варианты,
 * назначения и сводка урока обязаны обновиться вместе с карточкой.
 */
export const variantKeys = {
  variants: (homeworkId: number) => ['homework', homeworkId, 'variants'] as const,
  variantQuestions: (homeworkId: number, variantId: number) =>
    ['homework', homeworkId, 'variants', variantId, 'questions'] as const,
  assignments: (homeworkId: number) => ['homework', homeworkId, 'variant-assignments'] as const,
  lessonTests: (lessonId: number) => ['homework', 'lesson-tests', lessonId] as const,
  difficultyAnalysis: (homeworkId: number, jobId: number) =>
    ['homework', homeworkId, 'difficulty-analyses', jobId] as const,
};

export function useTestVariants(homeworkId: number | null) {
  return useQuery({
    queryKey: variantKeys.variants(homeworkId ?? 0),
    queryFn: ({ signal }) => testVariantsApi.list(homeworkId as number, signal),
    enabled: homeworkId != null,
  });
}

export function useVariantQuestions(homeworkId: number, variantId: number | null) {
  return useQuery({
    queryKey: variantKeys.variantQuestions(homeworkId, variantId ?? 0),
    queryFn: ({ signal }) => testVariantsApi.questions(homeworkId, variantId as number, signal),
    enabled: variantId != null,
  });
}

function useHomeworkCommand<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['homework'] });
    },
  });
}

export function useCreateVariant(homeworkId: number) {
  return useHomeworkCommand((body: Schema<'CreateVariantRequest'>) => testVariantsApi.create(homeworkId, body));
}

export function useDeleteVariant(homeworkId: number) {
  return useHomeworkCommand((variantId: number) => testVariantsApi.remove(homeworkId, variantId));
}

/**
 * Сохранение одного варианта. Сброс раздела здесь не нужен: ответ — новый набор, а
 * сводку вариантов перечитываем отдельно, иначе форма соседних вкладок перечитывалась бы
 * под руками учителя.
 */
export function useSaveVariantQuestions(homeworkId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { variantId: number; body: SaveQuestionsRequest }) =>
      testVariantsApi.saveQuestions(homeworkId, vars.variantId, vars.body),
    onSuccess: (questions, vars) => {
      qc.setQueryData(variantKeys.variantQuestions(homeworkId, vars.variantId), questions);
      void qc.invalidateQueries({ queryKey: variantKeys.variants(homeworkId), exact: true });
      void qc.invalidateQueries({ queryKey: ['homework', 'card', homeworkId] });
    },
  });
}

export function useSetQuestionDifficulty(homeworkId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { questionId: number; difficulty: Difficulty | null }) =>
      testVariantsApi.setDifficulty(homeworkId, vars.questionId, vars.difficulty),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: variantKeys.variants(homeworkId), exact: true });
    },
  });
}

export function useRegenerateQuestionConfirmed(homeworkId: number) {
  return useMutation({
    mutationFn: (vars: { questionId: number; key: string; difficulty?: Difficulty; teacherPrompt?: string }) =>
      testVariantsApi.regenerate(homeworkId, vars.questionId, vars.key, {
        awaitConfirmation: true,
        difficulty: vars.difficulty,
        teacherPrompt: vars.teacherPrompt,
      }),
  });
}

// ─── Назначения ──────────────────────────────────────────────────────────────

export function useVariantAssignments(homeworkId: number | null) {
  return useQuery({
    queryKey: variantKeys.assignments(homeworkId ?? 0),
    queryFn: ({ signal }) => variantAssignmentsApi.list(homeworkId as number, signal),
    enabled: homeworkId != null,
  });
}

export function usePreviewVariantDistribution(homeworkId: number) {
  return useMutation({
    mutationFn: (body: Schema<'VariantDistributionPreviewRequest'>) =>
      variantAssignmentsApi.preview(homeworkId, body),
  });
}

export function useConfirmVariantDistribution(homeworkId: number) {
  return useHomeworkCommand((body: Schema<'VariantDistributionRequest'>) =>
    variantAssignmentsApi.confirm(homeworkId, body));
}

export function useChangeStudentVariant(homeworkId: number) {
  return useHomeworkCommand((vars: { studentProfileId: number; body: ChangeVariantRequest }) =>
    variantAssignmentsApi.change(homeworkId, vars.studentProfileId, vars.body));
}

// ─── Тесты урока ─────────────────────────────────────────────────────────────

export function useLessonTests(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: variantKeys.lessonTests(lessonId ?? 0),
    queryFn: ({ signal }) => lessonTestsApi.list(lessonId as number, signal),
    enabled: enabled && lessonId != null,
  });
}

export function usePreviewLessonDistribution(lessonId: number) {
  return useMutation({
    mutationFn: (body: Schema<'LessonDistributionPreviewRequest'>) => lessonTestsApi.preview(lessonId, body),
  });
}

export function useConfirmLessonDistribution(lessonId: number) {
  return useHomeworkCommand((body: Schema<'LessonDistributionRequest'>) => lessonTestsApi.confirm(lessonId, body));
}

// ─── Анализ сложности ────────────────────────────────────────────────────────

export function useStartDifficultyAnalysis(homeworkId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { key: string; body: Schema<'StartDifficultyAnalysisRequest'> }) =>
      difficultyAnalysisApi.start(homeworkId, vars.key, vars.body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['homework', 'ai-quota'] });
    },
  });
}

/** Опрос анализа, пока задача идёт; дальше — готовые предложения. */
export function useDifficultyAnalysis(homeworkId: number, jobId: number | null) {
  return useQuery({
    queryKey: variantKeys.difficultyAnalysis(homeworkId, jobId ?? 0),
    queryFn: ({ signal }) => difficultyAnalysisApi.get(homeworkId, jobId as number, signal),
    enabled: jobId != null,
    refetchInterval: (query) => {
      const status = query.state.data?.job?.status;
      return status === 'DONE' || status === 'FAILED' ? false : 1500;
    },
    refetchIntervalInBackground: true,
  });
}

export function useApplyDifficulty(homeworkId: number) {
  return useHomeworkCommand((vars: { jobId: number; body: Schema<'ApplyDifficultyRequest'> }) =>
    difficultyAnalysisApi.apply(homeworkId, vars.jobId, vars.body));
}
