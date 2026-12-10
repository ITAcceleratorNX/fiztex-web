import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, TextArea } from '@/components/ui/Field';
import { AiJobProgress } from '@/components/ui/AiJobProgress';
import { DifficultyFlag, DifficultyPicker } from '@/components/ui/DifficultyFlag';
import { MathText } from '@/components/ui/MathText';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useToast } from '@/context/ToastContext';
import {
  useApplyHomeworkAiResult,
  useDiscardHomeworkAiResult,
  useHomeworkAiJob,
  useHomeworkAiResult,
} from '@/hooks/queries';
import { useRegenerateQuestionConfirmed } from '@/hooks/testVariantQueries';
import { ApiError } from '@/lib/api';
import { stripEmbeds } from '@/lib/contentEmbeds';
import { formatScore } from '@/lib/testVariantsModel';
import type { Difficulty } from '@/lib/testVariantsApi';
import { QUESTION_TYPE_LABELS, isChoiceType, type HomeworkQuestionType, type QuestionDraft } from '../homeworkQuestionsModel';

/**
 * Перегенерация одного вопроса с подтверждением (ТЗ «Редактор вопросов и сложности»):
 * «Сейчас / Новый вопрос» рядом, и только «Заменить» меняет тест. Задача уходит с
 * `awaitConfirmation`, поэтому, пока учитель не решил, сервер вопрос не трогает: «Оставить»
 * — это `discard`, «Сгенерировать ещё» — новый запуск (прежнее предложение вытесняется), при
 * ошибке исходный вопрос остаётся. Меняется ровно одна строка: порядок, балл и соседи — нет.
 */
export function RegenerateQuestionModal({
  homeworkId,
  question,
  index,
  onClose,
  onReplaced,
}: {
  homeworkId: number;
  question: QuestionDraft;
  index: number;
  onClose: () => void;
  onReplaced: () => void;
}) {
  const toast = useToast();
  const start = useRegenerateQuestionConfirmed(homeworkId);
  const apply = useApplyHomeworkAiResult(homeworkId);
  const discard = useDiscardHomeworkAiResult(homeworkId);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(question.difficulty);
  const [prompt, setPrompt] = useState('');
  const [jobId, setJobId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Ключ — на попытку: «Сгенерировать ещё» — новое платное обращение, повтор той же — нет.
  const key = useRef(crypto.randomUUID());

  const { data: job } = useHomeworkAiJob(jobId);
  const shown = job ?? (jobId != null ? { status: 'PENDING' as const, kind: 'QUESTION' as const } : undefined);
  const ready = job?.status === 'DONE' && job.awaitingDecision === true;
  const result = useHomeworkAiResult(homeworkId, ready ? jobId : null);
  const proposed = result.data?.questions?.[0];
  const busy = apply.isPending || discard.isPending || start.isPending;

  useEffect(() => {
    if (job?.status === 'DONE' && !job.awaitingDecision && job.applied) {
      // Старый сервер без подтверждения заменил вопрос сразу — честно говорим об этом.
      onReplaced();
      toast.success('Вопрос заменён');
      onClose();
    }
  }, [job, onClose, onReplaced, toast]);

  function run() {
    if (question.id == null) return;
    setError(null);
    start.mutate({
      questionId: question.id,
      key: key.current,
      difficulty: difficulty ?? undefined,
      teacherPrompt: prompt.trim() || undefined,
    }, {
      onSuccess: (created) => setJobId(created.id ?? null),
      onError: (caught) => setError(caught instanceof ApiError ? caught.message : 'Не удалось запустить замену'),
    });
  }

  function again() {
    if (jobId == null) return;
    discard.mutate(jobId, {
      onSettled: () => {
        key.current = crypto.randomUUID();
        setJobId(null);
        run();
      },
    });
  }

  function keep() {
    if (jobId == null || !ready) {
      onClose();
      return;
    }
    discard.mutate(jobId, { onSettled: onClose });
  }

  function replace() {
    if (jobId == null) return;
    apply.mutate({ jobId }, {
      onSuccess: () => {
        onReplaced();
        toast.success(`Вопрос ${index + 1} заменён`);
        onClose();
      },
      onError: (caught) => toast.error(caught instanceof ApiError ? caught.message : 'Не удалось заменить вопрос — исходный остался'),
    });
  }

  return (
    <Modal open onClose={keep} title={`Заменить вопрос ${index + 1}`} size="lg"
      subtitle="Меняется только этот вопрос: порядок, балл, другие вопросы и варианты остаются как есть.">
      <div className="flex flex-col gap-4">
        {jobId == null ? (
          <>
            <Field label="Сложность нового вопроса" hint="Не выбрано — уровень останется прежним">
              <DifficultyPicker value={difficulty} onChange={setDifficulty} />
            </Field>
            <Field label="Что изменить" hint="Необязательно">
              <TextArea value={prompt} maxLength={2000} onChange={(event) => setPrompt(event.target.value)}
                placeholder="например: задача на расчёт вместо определения" />
            </Field>
            {error && <StatusNotice tone="error">{error}</StatusNotice>}
          </>
        ) : !ready ? (
          <AiJobProgress job={shown} />
        ) : result.isPending ? (
          <LoadingBlock label="Загрузка нового вопроса…" />
        ) : result.isError || !proposed ? (
          <ErrorBlock message="Не удалось загрузить новый вопрос" onRetry={() => void result.refetch()} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <Column title="Сейчас">
              <QuestionPreview type={question.type} text={question.text} maxScore={question.maxScore}
                difficulty={question.difficulty}
                options={isChoiceType(question.type) ? question.options.map((o) => ({ text: o.text, correct: o.correct })) : []}
                referenceAnswer={question.referenceAnswer} />
            </Column>
            <Column title="Новый вопрос" accent>
              <QuestionPreview type={proposed.type ?? 'SINGLE_CHOICE'} text={proposed.text ?? ''}
                maxScore={Number(proposed.maxScore ?? question.maxScore)}
                difficulty={difficulty ?? question.difficulty}
                options={(proposed.options ?? []).map((text) => ({ text }))} />
              <p className="mt-3 text-11 text-subtle">
                Правильные ответы и эталон предпросмотр не показывает — после замены они видны в редакторе.
              </p>
            </Column>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {jobId == null ? (
            <>
              <Button variant="secondary" onClick={onClose}>Отмена</Button>
              <Button icon={<RefreshCw className="size-4" />} onClick={run} loading={start.isPending}>Сгенерировать</Button>
            </>
          ) : shown?.status === 'FAILED' ? (
            <>
              <Button variant="secondary" onClick={onClose}>Оставить вопрос</Button>
              <Button onClick={again} loading={busy}>Повторить</Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={keep} disabled={busy}>Оставить</Button>
              <Button variant="secondary" onClick={again} disabled={!ready || busy}>Сгенерировать ещё</Button>
              <Button onClick={replace} loading={apply.isPending} disabled={!ready || !proposed || busy}>Заменить</Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Column({ title, accent, children }: { title: string; accent?: boolean; children: React.ReactNode }) {
  return (
    <div className={accent ? 'rounded-xl border border-brand-200 bg-brand-50/40 p-4' : 'rounded-xl border border-line p-4'}>
      <p className="mb-2 text-11 font-semibold uppercase tracking-wide text-subtle">{title}</p>
      {children}
    </div>
  );
}

function QuestionPreview({
  type, text, maxScore, difficulty, options, referenceAnswer,
}: {
  type: string;
  text: string;
  maxScore: number;
  difficulty: Difficulty | null | undefined;
  options: Array<{ text: string; correct?: boolean }>;
  referenceAnswer?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-11 text-muted">
        <span>{QUESTION_TYPE_LABELS[type as HomeworkQuestionType] ?? type}</span>
        <span>· {formatScore(maxScore)} б.</span>
        <DifficultyFlag difficulty={difficulty} />
      </div>
      <MathText text={stripEmbeds(text)} className="block text-sm text-ink" />
      {options.length > 0 && (
        <ul className="flex flex-col gap-1">
          {options.map((option, i) => (
            <li key={i} className="flex gap-2 text-13 text-ink">
              <span className={option.correct ? 'font-semibold text-success-fg' : 'text-subtle'}>{option.correct ? '✓' : '•'}</span>
              <MathText text={option.text} />
            </li>
          ))}
        </ul>
      )}
      {referenceAnswer?.trim() ? <p className="text-13 text-muted">Эталон: <MathText text={referenceAnswer} /></p> : null}
    </div>
  );
}
