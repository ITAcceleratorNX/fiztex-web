import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/context/ToastContext';
import {
  homeworkResultKeys,
  useAddResultToJournal,
  useRemoveResultFromJournal,
} from '@/hooks/homeworkResultQueries';
import { ApiError } from '@/lib/api';
import type { JournalStatus } from '@/lib/homeworkResultsApi';
import {
  addConfirmText,
  isStaleResult,
  JOURNAL_STATUS_LABELS,
  JOURNAL_STATUS_TONES,
  journalStatusOf,
  removeConfirmText,
  replaceConfirmText,
  slotConflictOf,
  type SlotConflict,
} from '@/lib/homeworkResultsModel';

/** Что нужно контролу от результата — общее у строки журнала и у вида в окне проверки. */
export type ResultForControls = {
  homeworkId?: number;
  studentProfileId?: number;
  label?: string;
  journalStatus?: string;
  version?: number;
  actions?: {
    canAddToJournal?: boolean;
    canRemoveFromJournal?: boolean;
    blockedReason?: string;
  };
};

export function JournalStatusBadge({ status }: { status: string | undefined }) {
  const known: JournalStatus = journalStatusOf(status) ?? 'RESULTS_ONLY';
  return (
    <Badge tone={JOURNAL_STATUS_TONES[known]} dot size="xs">
      {JOURNAL_STATUS_LABELS[known]}
    </Badge>
  );
}

/**
 * «Внести в основной журнал» / «Снять из журнала» для уже подтверждённого результата.
 *
 * Оба действия меняют официальную успеваемость, поэтому идут через подтверждение с пояснением.
 * Чужая оценка в слоте журнала (409 `HOMEWORK_RESULT_JOURNAL_SLOT_TAKEN`) — отдельный вопрос
 * «заменить?», и только явное согласие отправляет `replaceJournalGrade`. Статус после команды
 * берётся из ответа сервера (кэш перечитывается), а не рисуется заранее.
 */
export function ResultJournalControls({
  result,
  compact = false,
}: {
  result: ResultForControls;
  /** Строка таблицы: действие словом, а не кнопкой (как «Открыть» в реестрах). */
  compact?: boolean;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const add = useAddResultToJournal();
  const remove = useRemoveResultFromJournal();
  const [ask, setAsk] = useState<'add' | 'remove' | null>(null);
  const [conflict, setConflict] = useState<SlotConflict | null>(null);

  const homeworkId = result.homeworkId ?? 0;
  const studentProfileId = result.studentProfileId ?? 0;
  const label = result.label ?? '—';
  const inJournal = journalStatusOf(result.journalStatus) === 'IN_JOURNAL';
  const actions = result.actions ?? {};
  const busy = add.isPending || remove.isPending;

  function fail(error: unknown) {
    setAsk(null);
    const slot = slotConflictOf(error);
    if (slot) {
      setConflict(slot);
      return;
    }
    if (isStaleResult(error)) {
      toast.error('Результат изменился, пока вы его смотрели — показываем актуальный');
      void qc.invalidateQueries({ queryKey: homeworkResultKeys.all });
      return;
    }
    toast.error(error instanceof ApiError ? error.message : 'Не удалось изменить журнал');
  }

  function doAdd(replaceJournalGrade = false) {
    add.mutate(
      { homeworkId, studentProfileId, expectedVersion: result.version ?? null, replaceJournalGrade },
      {
        onSuccess: () => {
          setAsk(null);
          setConflict(null);
          toast.success(replaceJournalGrade ? 'Оценка журнала заменена результатом' : 'Внесено в основной журнал');
        },
        onError: (error) => {
          setConflict(null);
          fail(error);
        },
      },
    );
  }

  function doRemove() {
    remove.mutate(
      { homeworkId, studentProfileId, expectedVersion: result.version ?? null },
      {
        onSuccess: () => {
          setAsk(null);
          toast.success('Оценка снята из основного журнала, результат сохранён');
        },
        onError: fail,
      },
    );
  }

  const canAct = inJournal ? actions.canRemoveFromJournal : actions.canAddToJournal;

  return (
    <>
      {canAct ? (
        <Button
          size={compact ? 'text' : 'sm'}
          variant={compact ? 'link' : 'secondary'}
          disabled={busy}
          onClick={() => setAsk(inJournal ? 'remove' : 'add')}
        >
          {inJournal ? 'Снять из журнала' : 'Внести в журнал'}
        </Button>
      ) : (
        actions.blockedReason && (
          <span className="max-w-64 text-11 text-subtle">{actions.blockedReason}</span>
        )
      )}

      <ConfirmDialog
        open={ask === 'add'}
        onClose={() => setAsk(null)}
        onConfirm={() => doAdd()}
        loading={add.isPending}
        title="Внести оценку в основной журнал?"
        confirmLabel="Внести"
        message={addConfirmText(label)}
      />
      <ConfirmDialog
        open={ask === 'remove'}
        onClose={() => setAsk(null)}
        onConfirm={doRemove}
        loading={remove.isPending}
        danger
        title="Снять оценку из основного журнала?"
        confirmLabel="Снять из журнала"
        message={removeConfirmText(label)}
      />
      <ConfirmDialog
        open={conflict != null}
        onClose={() => setConflict(null)}
        onConfirm={() => doAdd(true)}
        loading={add.isPending}
        danger
        title="В журнале уже стоит оценка за это задание"
        confirmLabel="Заменить"
        cancelLabel="Оставить как есть"
        message={conflict ? replaceConfirmText(conflict) : ''}
      />
    </>
  );
}
