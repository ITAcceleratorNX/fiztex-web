import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AiJobProgress } from '@/components/ui/AiJobProgress';
import { DifficultyFlag } from '@/components/ui/DifficultyFlag';
import { MathText } from '@/components/ui/MathText';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { EmptyBlock } from '@/components/ui/StateBlock';
import { useToast } from '@/context/ToastContext';
import { useApplyDifficulty, useDifficultyAnalysis, useStartDifficultyAnalysis } from '@/hooks/testVariantQueries';
import { ApiError } from '@/lib/api';
import { stripEmbeds } from '@/lib/contentEmbeds';
import { SKIP_REASON_LABELS } from '@/lib/testVariantsModel';
import type { DifficultyProposal } from '@/lib/testVariantsApi';
import type { QuestionDraft } from '../homeworkQuestionsModel';

/**
 * AI-определение сложности одного вопроса или всего варианта (ТЗ «Редактор вопросов и
 * сложности»). Анализ — задача общей очереди: окно её запускает, опрашивает и показывает
 * предложения рядом с текущими уровнями. **Применяется только отмеченное** — `apply` получает
 * список, а ручной уровень перезаписывается, только если учитель отметил его явно
 * (`overrideQuestionIds`): иначе сервер его пропустит с причиной `MANUAL_LEVEL`.
 */
export function DifficultyAnalysisModal({
  homeworkId,
  scope,
  questions,
  onClose,
  onApplied,
}: {
  homeworkId: number;
  /** Весь вариант или выбранные вопросы — то, что уходит в `POST …/difficulty-analyses`. */
  scope: { variantId?: number; questionIds?: number[] };
  /** Сохранённые вопросы варианта — для текста в строке предложения. */
  questions: QuestionDraft[];
  onClose: () => void;
  onApplied: () => void;
}) {
  const toast = useToast();
  const start = useStartDifficultyAnalysis(homeworkId);
  const apply = useApplyDifficulty(homeworkId);
  const [jobId, setJobId] = useState<number | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<string[] | null>(null);
  const key = useRef(crypto.randomUUID());
  const started = useRef(false);
  const initialised = useRef(false);

  const analysis = useDifficultyAnalysis(homeworkId, jobId);
  const job = analysis.data?.job ?? (jobId != null ? { status: 'PENDING' as const, kind: 'DIFFICULTY' as const } : undefined);
  const proposals = useMemo(() => analysis.data?.proposals ?? [], [analysis.data?.proposals]);
  const done = job?.status === 'DONE';

  // Запуск один раз на открытие, с одним ключом: повтор из-за плохой сети не тратит квоту.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Промис, а не колбэки mutate(): в StrictMode окно перемонтируется, и колбэки первого
    // монтирования не вызываются — запуск ушёл бы, а окно ждало бы его вечно.
    start.mutateAsync({ key: key.current, body: scope })
      .then((created) => setJobId(created.id ?? null))
      .catch((error: unknown) => setStartError(error instanceof ApiError ? error.message : 'Не удалось запустить анализ'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // По умолчанию отмечено то, что меняет уровень и не трогает ручной выбор учителя.
  useEffect(() => {
    if (!done || initialised.current) return;
    initialised.current = true;
    setSelected(new Set(proposals.filter(isDefaultPick).map((p) => p.questionId!).filter(Boolean)));
  }, [done, proposals]);

  const byId = useMemo(() => new Map(questions.filter((q) => q.id != null).map((q) => [q.id!, q])), [questions]);

  function toggle(questionId: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  function onApply() {
    if (jobId == null) return;
    const ids = [...selected];
    const override = proposals
      .filter((p) => p.questionId != null && selected.has(p.questionId) && p.currentSource === 'MANUAL')
      .map((p) => p.questionId!);
    apply.mutate({ jobId, body: { questionIds: ids, overrideQuestionIds: override } }, {
      onSuccess: (view) => {
        const applied = view.appliedQuestionIds?.length ?? 0;
        const skipped = (view.skipped ?? []).map((item) => {
          const position = questions.findIndex((q) => q.id === item.questionId);
          return `Вопрос ${position >= 0 ? position + 1 : '—'}: ${item.reason ? SKIP_REASON_LABELS[item.reason] : 'пропущен'}`;
        });
        onApplied();
        if (skipped.length === 0) {
          toast.success(applied > 0 ? `Уровень изменён у ${applied} из ${ids.length}` : 'Уровни не изменились');
          onClose();
          return;
        }
        setResult(skipped);
      },
      onError: (error) => toast.error(
        error instanceof ApiError && error.code === 'HOMEWORK_AI_RESULT_SUPERSEDED'
          ? 'Анализ устарел — вопросы изменились. Запустите его заново'
          : error instanceof ApiError ? error.message : 'Не удалось применить уровни',
      ),
    });
  }

  return (
    <Modal open onClose={onClose} title="Определение сложности ИИ" size="lg"
      subtitle="ИИ предлагает уровни — применяются только отмеченные. Баллы и содержание вопросов не меняются.">
      <div className="flex flex-col gap-4">
        {startError ? (
          <StatusNotice tone="error">{startError}</StatusNotice>
        ) : !done ? (
          <AiJobProgress job={job} />
        ) : result ? (
          <>
            <StatusNotice tone="warning">Часть предложений не применена:</StatusNotice>
            <ul className="list-inside list-disc text-13 text-muted">
              {result.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </>
        ) : proposals.length === 0 ? (
          <EmptyBlock title="Предложений нет" description="ИИ не нашёл, что изменить. Уровни можно выбрать вручную." />
        ) : (
          <ul className="flex max-h-[28rem] flex-col divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {proposals.map((proposal) => {
              const question = proposal.questionId != null ? byId.get(proposal.questionId) : undefined;
              const index = question ? questions.indexOf(question) : -1;
              const disabled = !proposal.proposed || proposal.changedSinceAnalysis === true;
              return (
                <li key={proposal.questionId} className="flex items-start gap-3 px-4 py-3">
                  <input type="checkbox" className="mt-1 size-4 shrink-0 accent-brand-500"
                    aria-label={`Применить к вопросу ${index + 1}`}
                    checked={proposal.questionId != null && selected.has(proposal.questionId)}
                    disabled={disabled}
                    onChange={() => proposal.questionId != null && toggle(proposal.questionId)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-13 font-semibold text-ink">
                      Вопрос {index >= 0 ? index + 1 : '—'}
                      {proposal.variantPosition ? <span className="font-normal text-subtle"> · вариант {proposal.variantPosition}</span> : null}
                    </p>
                    {question && <MathText text={stripEmbeds(question.text)} className="line-clamp-2 block text-13 text-muted" />}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <DifficultyFlag difficulty={proposal.current} source={proposal.currentSource} />
                      <ArrowRight className="size-3.5 text-subtle" aria-label="станет" />
                      {proposal.proposed
                        ? <DifficultyFlag difficulty={proposal.proposed} source="AI" />
                        : <span className="text-11 text-subtle">ИИ не хватило данных — выберите вручную</span>}
                    </div>
                    {proposal.reason && <p className="mt-1 text-11 text-muted">{proposal.reason}</p>}
                    {proposal.currentSource === 'MANUAL' && proposal.proposed && proposal.proposed !== proposal.current && (
                      <p className="mt-1 text-11 text-amber-700">Уровень задан вручную — заменится, только если отметить.</p>
                    )}
                    {proposal.changedSinceAnalysis && (
                      <p className="mt-1 text-11 text-amber-700">Вопрос изменили после анализа — предложение не применяется.</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{result ? 'Закрыть' : 'Отмена'}</Button>
          {done && !result && proposals.length > 0 && (
            <Button onClick={onApply} loading={apply.isPending} disabled={selected.size === 0}>
              Применить отмеченные · {selected.size}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function isDefaultPick(proposal: DifficultyProposal): boolean {
  return proposal.questionId != null
    && proposal.proposed != null
    && proposal.proposed !== proposal.current
    && proposal.currentSource !== 'MANUAL'
    && proposal.changedSinceAnalysis !== true;
}
