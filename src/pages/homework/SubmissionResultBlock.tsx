import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Award, History } from 'lucide-react';
import { JournalStatusBadge, ResultJournalControls } from '@/components/homeworkResults/ResultJournalControls';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { GradeChip } from '@/components/ui/GradeChip';
import { GradePicker } from '@/components/ui/GradePicker';
import { PointsPicker } from '@/components/ui/PointsPicker';
import { RadioCardGroup } from '@/components/ui/RadioCardGroup';
import { useToast } from '@/context/ToastContext';
import {
  homeworkResultKeys,
  useConfirmHomeworkResult,
  useHomeworkResultHistory,
  useHomeworkResultsOf,
} from '@/hooks/homeworkResultQueries';
import { useAiRecommendation, useGradeScale, useHomeworkValueMode } from '@/hooks/queries';
import { ApiError } from '@/lib/api';
import { cx, formatDateTime } from '@/lib/format';
import type { GradeType } from '@/lib/gradesApi';
import type { HomeworkResult, JournalTarget, ResultValueInput } from '@/lib/homeworkResultsApi';
import {
  historyActionLabel,
  isStaleResult,
  journalStatusOf,
  removeConfirmText,
  replaceConfirmText,
  slotConflictOf,
  TARGET_OPTIONS,
  type SlotConflict,
} from '@/lib/homeworkResultsModel';

type Draft = { value: ResultValueInput; label: string };

/**
 * Результат работы (ТЗ «Журнал результатов ДЗ и тестов»).
 *
 * Три разных состояния, и экран их не смешивает:
 * <ul>
 *   <li><b>Предварительная оценка</b> — подсказка ИИ или балл теста. Ничего не сохраняет:
 *       «Взять» только подставляет значение в форму;</li>
 *   <li><b>Подтверждённый результат</b> — сохраняется всегда, когда учитель нажал «Подтвердить»;</li>
 *   <li><b>В основном журнале</b> — отдельный выбор при подтверждении и отдельные действия потом.
 *       Выбор саму оценку не меняет.</li>
 * </ul>
 *
 * Форма значения (шкала 2–5 или баллы по политике) — по `value-mode` сервера, как и раньше.
 * Что можно сделать с результатом, решает сервер (`actions`), а статус после команды берётся
 * из ответа.
 */
export function SubmissionResultBlock({
  homeworkId,
  studentProfileId,
  attemptId,
  disabled,
  withAiSuggestion = false,
}: {
  homeworkId: number;
  studentProfileId: number;
  /** Отправка, которую видит учитель: результат подтверждается по ней (409 при новой версии). */
  attemptId: number | null;
  disabled?: boolean;
  /** Есть сданная работа — у неё может быть рекомендация ИИ; без работы её не спрашиваем. */
  withAiSuggestion?: boolean;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const scaleQuery = useGradeScale();
  const modeQuery = useHomeworkValueMode(homeworkId);
  const resultsQuery = useHomeworkResultsOf(homeworkId);
  const confirm = useConfirmHomeworkResult();

  const result = (resultsQuery.data ?? []).find((row) => row.studentProfileId === studentProfileId) ?? null;
  const inJournal = journalStatusOf(result?.journalStatus) === 'IN_JOURNAL';
  // Результат по шкале 2–5, подтверждённый до перехода периода на баллы, правится в своей шкале (QA-06).
  const pointsMode = modeQuery.data?.valueMode === 'POINTS' && !(result && result.scaleCode);
  const defaultWorkType = (modeQuery.data?.defaultWorkType ?? 'HOMEWORK') as GradeType;

  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [target, setTarget] = useState<JournalTarget>('JOURNAL');
  const [askRemove, setAskRemove] = useState(false);
  const [conflict, setConflict] = useState<SlotConflict | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Подсказка ИИ — предварительная оценка, а не результат: в форму её кладёт только нажатие учителя.
  const recommendation = useAiRecommendation(
    withAiSuggestion ? homeworkId : null,
    withAiSuggestion ? studentProfileId : null,
  ).data ?? null;
  const suggestion = suggestionOf(recommendation, pointsMode, defaultWorkType);

  const canEdit = result ? result.actions?.canEdit === true : !disabled;
  const formOpen = !disabled && (editing || result == null);
  const busy = confirm.isPending;

  function startEdit() {
    setDraft(result ? { value: valueOf(result), label: result.label ?? '' } : null);
    setTarget(inJournal || result == null ? 'JOURNAL' : 'RESULTS_ONLY');
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setPicking(false);
    setDraft(null);
  }

  function send(replaceJournalGrade = false) {
    if (!draft) return;
    confirm.mutate(
      {
        homeworkId,
        studentProfileId,
        input: {
          ...draft.value,
          target,
          expectedVersion: result?.version ?? null,
          expectedAttemptId: attemptId,
          replaceJournalGrade,
        },
      },
      {
        onSuccess: (saved) => {
          setConflict(null);
          setAskRemove(false);
          cancelEdit();
          toast.success(journalStatusOf(saved.journalStatus) === 'IN_JOURNAL'
            ? `Результат ${saved.label} подтверждён и внесён в основной журнал`
            : `Результат ${saved.label} подтверждён, в основной журнал не внесён`);
        },
        onError: (error) => {
          setAskRemove(false);
          const slot = slotConflictOf(error);
          if (slot) {
            setConflict(slot);
            return;
          }
          setConflict(null);
          if (isStaleResult(error)) {
            toast.error('Работа или результат изменились, пока вы их смотрели — показываем актуальное');
            void qc.invalidateQueries({ queryKey: homeworkResultKeys.all });
            void qc.invalidateQueries({ queryKey: ['homework', 'submission', homeworkId, studentProfileId] });
            return;
          }
          // Отказ сервера (закрытый период, правила шкалы) — форма остаётся с выбранным.
          toast.error(error instanceof ApiError ? error.message : 'Не удалось подтвердить результат');
        },
      },
    );
  }

  function submit() {
    // Перевод внесённой оценки «только в результаты» снимает её из журнала — спрашиваем.
    if (result && inJournal && target === 'RESULTS_ONLY') {
      setAskRemove(true);
      return;
    }
    send();
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-11 font-bold uppercase text-subtle">
          <Award className="size-4 text-subtle" />
          Результат работы
        </p>
        {result && (
          <button
            type="button"
            onClick={() => setShowHistory((open) => !open)}
            aria-expanded={showHistory}
            className="inline-flex items-center gap-1 text-13 font-medium text-link hover:underline"
          >
            <History className="size-3.5" aria-hidden />
            История
          </button>
        )}
      </div>

      {resultsQuery.isPending ? (
        <p className="text-13 text-subtle">Загружаем…</p>
      ) : resultsQuery.isError ? (
        <p role="alert" className="text-13 text-danger-fg">
          Не удалось загрузить результат.{' '}
          <button type="button" className="font-medium text-link hover:underline" onClick={() => void resultsQuery.refetch()}>
            Повторить
          </button>
        </p>
      ) : result ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <GradeChip value={result.label ?? ''} />
            <div className="flex flex-col gap-1">
              <span className="text-13 font-medium text-ink">Подтверждённый результат</span>
              <JournalStatusBadge status={result.journalStatus} />
            </div>
            {result.confirmedAt && (
              <span className="text-11 text-subtle">
                {result.confirmedByName ? `${result.confirmedByName} · ` : ''}
                {formatDateTime(result.confirmedAt)}
              </span>
            )}
          </div>
          {!editing && !disabled && (
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <Button size="sm" variant="secondary" onClick={startEdit}>
                  Изменить
                </Button>
              )}
              <ResultJournalControls result={result} />
            </div>
          )}
        </div>
      ) : (
        <p className="text-13 text-subtle">Результат ещё не подтверждён</p>
      )}

      {suggestion && formOpen && draft?.label !== suggestion.label && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-bg px-3 py-2">
          <p className="text-13 text-ink">
            Предварительная оценка ИИ: <strong>{suggestion.label}</strong>
            <span className="text-11 text-muted"> — не подтверждена, результат утверждаете вы</span>
          </p>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setDraft(suggestion)}>
            Взять {suggestion.label}
          </Button>
        </div>
      )}

      {formOpen && (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-13 text-muted">Оценка:</span>
            {draft ? <GradeChip value={draft.label} /> : <span className="text-13 text-subtle">не выбрана</span>}
            <div className="relative">
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || scaleQuery.isPending || modeQuery.isPending}
                onClick={() => setPicking((open) => !open)}
              >
                {draft ? 'Другая оценка' : 'Выбрать оценку'}
              </Button>
              {picking && pointsMode && (
                <PointsPicker
                  workTypes={modeQuery.data?.workTypes ?? []}
                  value={draft && draft.value.score != null
                    ? { score: draft.value.score, maxScore: draft.value.maxScore ?? null, gradeType: draft.value.gradeType ?? defaultWorkType }
                    : null}
                  defaultType={defaultWorkType}
                  busy={busy}
                  canRemove={false}
                  onSubmit={(value) => {
                    setDraft({
                      value: { score: value.score, maxScore: value.maxScore ?? 10, gradeType: value.gradeType },
                      label: (value.maxScore ?? 10) === 10 ? String(value.score) : `${value.score}/${value.maxScore}`,
                    });
                    setPicking(false);
                  }}
                  onClose={() => setPicking(false)}
                />
              )}
              {picking && !pointsMode && (
                <GradePicker
                  scale={scaleQuery.data ?? []}
                  value={draft?.value.scaleCode ?? null}
                  gradeType={null}
                  busy={busy}
                  canRemove={false}
                  onPick={(scaleCode) => {
                    setDraft({ value: { scaleCode }, label: scaleCode });
                    setPicking(false);
                  }}
                  onTypeChange={() => {}}
                  onClose={() => setPicking(false)}
                />
              )}
            </div>
          </div>

          <RadioCardGroup<JournalTarget>
            ariaLabel="Куда идёт подтверждённая оценка"
            value={target}
            options={TARGET_OPTIONS.map((option) => ({
              value: option.value,
              title: option.label,
              description: option.value === 'JOURNAL'
                ? 'Оценка учитывается в среднем балле, рейтинге и итоговой'
                : 'Сохраняется в журнале результатов, на успеваемость не влияет',
            }))}
            onChange={setTarget}
            disabled={busy}
          />
          {result && inJournal && target === 'JOURNAL' && draft && draft.label !== result.label && (
            <p className="text-11 text-subtle">Оценка в основном журнале изменится вместе с результатом.</p>
          )}

          <div className={cx('flex flex-wrap items-center gap-2', result ? 'justify-end' : 'justify-start')}>
            {result && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={cancelEdit}>
                Отмена
              </Button>
            )}
            <Button size="sm" disabled={!draft || busy} loading={busy} onClick={submit}>
              {result ? 'Сохранить результат' : 'Подтвердить результат'}
            </Button>
          </div>
        </div>
      )}

      {showHistory && result && <ResultHistory homeworkId={homeworkId} studentProfileId={studentProfileId} />}

      <ConfirmDialog
        open={askRemove}
        onClose={() => setAskRemove(false)}
        onConfirm={() => send()}
        loading={busy}
        danger
        title="Снять оценку из основного журнала?"
        confirmLabel="Сохранить и снять"
        message={removeConfirmText(draft?.label ?? result?.label ?? '—')}
      />
      <ConfirmDialog
        open={conflict != null}
        onClose={() => setConflict(null)}
        onConfirm={() => send(true)}
        loading={busy}
        danger
        title="В журнале уже стоит оценка за это задание"
        confirmLabel="Заменить"
        cancelLabel="Оставить как есть"
        message={conflict ? replaceConfirmText(conflict) : ''}
      />
    </section>
  );
}

function ResultHistory({ homeworkId, studentProfileId }: { homeworkId: number; studentProfileId: number }) {
  const history = useHomeworkResultHistory(homeworkId, studentProfileId, true);
  if (history.isPending) return <p className="text-13 text-subtle">Загружаем историю…</p>;
  if (history.isError) return <p role="alert" className="text-13 text-danger-fg">Не удалось загрузить историю</p>;
  return (
    <ol className="flex flex-col gap-2 border-t border-line pt-3">
      {(history.data ?? []).map((entry) => (
        <li key={entry.id} className="flex flex-col gap-0.5 text-13">
          <span className="font-medium text-ink">
            {historyActionLabel(entry.action)}
            {entry.valueBefore && entry.valueBefore !== entry.valueAfter
              ? `: ${entry.valueBefore} → ${entry.valueAfter}`
              : entry.valueAfter ? ` · ${entry.valueAfter}` : ''}
          </span>
          <span className="text-11 text-subtle">
            {entry.actorName ? `${entry.actorName} · ` : ''}
            {entry.createdAt ? formatDateTime(entry.createdAt) : ''}
          </span>
        </li>
      ))}
    </ol>
  );
}

function valueOf(result: HomeworkResult): ResultValueInput {
  return result.scaleCode
    ? { scaleCode: result.scaleCode, gradeType: (result.gradeType as GradeType | undefined) ?? null }
    : {
        score: result.score ?? 0,
        maxScore: result.maxScore ?? 10,
        gradeType: (result.gradeType as GradeType | undefined) ?? null,
      };
}

function suggestionOf(
  recommendation: { scaleCode?: string; suggestedScore?: number; suggestedMaxScore?: number } | null,
  pointsMode: boolean,
  defaultWorkType: GradeType,
): Draft | null {
  if (!recommendation) return null;
  if (!pointsMode) {
    return recommendation.scaleCode
      ? { value: { scaleCode: recommendation.scaleCode }, label: recommendation.scaleCode }
      : null;
  }
  if (recommendation.suggestedScore == null) return null;
  const max = recommendation.suggestedMaxScore ?? 10;
  return {
    value: { score: recommendation.suggestedScore, maxScore: max, gradeType: defaultWorkType },
    label: max === 10 ? String(recommendation.suggestedScore) : `${recommendation.suggestedScore}/${max}`,
  };
}
