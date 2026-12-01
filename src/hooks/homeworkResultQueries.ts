import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { keys } from '@/hooks/queries';
import {
  homeworkResultsApi,
  type ConfirmResultInput,
  type HomeworkResult,
  type HomeworkResultsQuery,
} from '@/lib/homeworkResultsApi';

export const homeworkResultKeys = {
  all: ['homework-results'] as const,
  list: (query: HomeworkResultsQuery) => [...homeworkResultKeys.all, 'list', query] as const,
  forHomework: (homeworkId: number) => [...homeworkResultKeys.all, 'homework', homeworkId] as const,
  history: (homeworkId: number, studentProfileId: number) =>
    [...homeworkResultKeys.all, 'history', homeworkId, studentProfileId] as const,
};

export function useHomeworkResults(query: HomeworkResultsQuery) {
  return useQuery({
    queryKey: homeworkResultKeys.list(query),
    queryFn: ({ signal }) => homeworkResultsApi.list(query, signal),
    placeholderData: (previous) => previous,
  });
}

export function useHomeworkResultsOf(homeworkId: number | null) {
  return useQuery({
    queryKey: homeworkResultKeys.forHomework(homeworkId ?? 0),
    queryFn: ({ signal }) => homeworkResultsApi.forHomework(homeworkId as number, signal),
    enabled: homeworkId != null,
  });
}

export function useHomeworkResultHistory(homeworkId: number, studentProfileId: number, enabled: boolean) {
  return useQuery({
    queryKey: homeworkResultKeys.history(homeworkId, studentProfileId),
    queryFn: ({ signal }) => homeworkResultsApi.history(homeworkId, studentProfileId, signal),
    enabled,
  });
}

/**
 * После любой команды статус берётся из ответа сервера и всё, что от него зависит,
 * перечитывается: оценка журнала за задание, сам журнал и средние.
 */
function refreshAfter(qc: QueryClient, homeworkId: number) {
  void qc.invalidateQueries({ queryKey: homeworkResultKeys.all });
  void qc.invalidateQueries({ queryKey: keys.homeworkGrades(homeworkId) });
  void qc.invalidateQueries({ queryKey: ['gradebook'] });
}

type Target = { homeworkId: number; studentProfileId: number };

export function useConfirmHomeworkResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: Target & { input: ConfirmResultInput }) =>
      homeworkResultsApi.confirm(vars.homeworkId, vars.studentProfileId, vars.input),
    onSuccess: (_result: HomeworkResult, vars) => refreshAfter(qc, vars.homeworkId),
  });
}

export function useAddResultToJournal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: Target & { expectedVersion: number | null; replaceJournalGrade?: boolean }) =>
      homeworkResultsApi.addToJournal(vars.homeworkId, vars.studentProfileId, vars),
    onSuccess: (_result, vars) => refreshAfter(qc, vars.homeworkId),
  });
}

export function useRemoveResultFromJournal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: Target & { expectedVersion: number | null }) =>
      homeworkResultsApi.removeFromJournal(vars.homeworkId, vars.studentProfileId, vars),
    onSuccess: (_result, vars) => refreshAfter(qc, vars.homeworkId),
  });
}
