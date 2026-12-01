import { pageQuery, request } from '@/lib/api';
import type { Schema } from '@/lib/apiSchemas';
import type { GradeType } from '@/lib/gradesApi';

export type HomeworkResult = Schema<'HomeworkResultView'>;
export type HomeworkResultRow = Schema<'HomeworkResultRowView'>;
export type HomeworkResultPage = Schema<'HomeworkResultPageView'>;
export type HomeworkResultHistoryEntry = Schema<'HomeworkResultHistoryView'>;

export type JournalStatus = 'IN_JOURNAL' | 'RESULTS_ONLY';
export type JournalTarget = 'JOURNAL' | 'RESULTS_ONLY';
export type WorkKind = 'HOMEWORK' | 'TEST';

export type HomeworkResultsQuery = {
  classId?: number | null;
  subjectId?: number | null;
  studentProfileId?: number | null;
  /** ISO-даты границ периода (включительно). */
  from?: string | null;
  to?: string | null;
  kind?: WorkKind | null;
  journalStatus?: JournalStatus | null;
  q?: string | null;
  sort?: 'asc' | 'desc';
  page?: number;
  size?: number;
};

/** Значение — в той же форме, что у оценки: код шкалы или балл из максимума (GRADES-003). */
export type ResultValueInput =
  | { scaleCode: string; score?: undefined; maxScore?: undefined; gradeType?: GradeType | null }
  | { scaleCode?: undefined; score: number; maxScore: number; gradeType?: GradeType | null };

export type ConfirmResultInput = ResultValueInput & {
  target: JournalTarget;
  expectedVersion: number | null;
  expectedAttemptId?: number | null;
  replaceJournalGrade?: boolean;
};

/**
 * Журнал результатов ДЗ и тестов (контракт `fiztex-back/docs/homework-results-contract.md`).
 * Подтверждённый результат — отдельно от оценки основного журнала; внести, снять и заменить
 * оценку журнала решает учитель, а что ему можно — `actions` ответа.
 */
export const homeworkResultsApi = {
  list(query: HomeworkResultsQuery, signal?: AbortSignal): Promise<HomeworkResultPage> {
    return request<HomeworkResultPage>(
      `/homework-results${pageQuery({
        classId: query.classId ?? undefined,
        subjectId: query.subjectId ?? undefined,
        studentProfileId: query.studentProfileId ?? undefined,
        from: query.from ?? undefined,
        to: query.to ?? undefined,
        kind: query.kind ?? undefined,
        journalStatus: query.journalStatus ?? undefined,
        q: query.q?.trim() || undefined,
        sort: query.sort ?? 'desc',
        page: query.page ?? 0,
        size: query.size ?? 25,
      })}`,
      { signal },
    );
  },

  forHomework(homeworkId: number, signal?: AbortSignal): Promise<HomeworkResult[]> {
    return request<HomeworkResult[]>(`/homework/${homeworkId}/results`, { signal });
  },

  confirm(homeworkId: number, studentProfileId: number, input: ConfirmResultInput): Promise<HomeworkResult> {
    return request<HomeworkResult>(`/homework/${homeworkId}/results/${studentProfileId}`, {
      method: 'PUT',
      body: {
        scaleCode: input.scaleCode,
        score: input.score,
        maxScore: input.maxScore,
        gradeType: input.gradeType ?? undefined,
        target: input.target,
        // null — «результата ещё не было»: сервер сверяет и его.
        expectedVersion: input.expectedVersion,
        expectedAttemptId: input.expectedAttemptId ?? undefined,
        replaceJournalGrade: input.replaceJournalGrade || undefined,
      },
    });
  },

  addToJournal(
    homeworkId: number,
    studentProfileId: number,
    input: { expectedVersion: number | null; replaceJournalGrade?: boolean },
  ): Promise<HomeworkResult> {
    return request<HomeworkResult>(`/homework/${homeworkId}/results/${studentProfileId}/journal`, {
      method: 'POST',
      body: { expectedVersion: input.expectedVersion, replaceJournalGrade: input.replaceJournalGrade || undefined },
    });
  },

  removeFromJournal(
    homeworkId: number,
    studentProfileId: number,
    input: { expectedVersion: number | null },
  ): Promise<HomeworkResult> {
    return request<HomeworkResult>(`/homework/${homeworkId}/results/${studentProfileId}/journal/remove`, {
      method: 'POST',
      body: { expectedVersion: input.expectedVersion },
    });
  },

  history(homeworkId: number, studentProfileId: number, signal?: AbortSignal): Promise<HomeworkResultHistoryEntry[]> {
    return request<HomeworkResultHistoryEntry[]>(
      `/homework/${homeworkId}/results/${studentProfileId}/history`,
      { signal },
    );
  },
};
