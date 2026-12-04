import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Select, TextArea } from '@/components/ui/Field';
import { KeyValueList } from '@/components/ui/KeyValueList';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { useToast } from '@/context/ToastContext';
import { useChangeStudentVariant } from '@/hooks/testVariantQueries';
import { formatDateTime } from '@/lib/format';
import { SUBMISSION_STATUS_LABELS } from '../homeworkModel';
import {
  ATTEMPT_STATE_LABELS,
  attemptState,
  isGradeActionRequired,
  startedConflictOf,
  variantErrorMessage,
  variantLabel,
  type StartedConflict,
} from '@/lib/testVariantsModel';
import type { TestVariant, VariantAssignment } from '@/lib/testVariantsApi';

/**
 * Смена варианта ученика (ТЗ «Участники и управление попытками», стр. 46–54).
 *
 * <p>До старта — смена без сброса. После старта или сдачи — только отдельным подтверждением
 * сброса: сервер отвечает 409 `HOMEWORK_VARIANT_ATTEMPT_STARTED` с тем, что учитель теряет,
 * и окно это показывает, сохраняя выбранный вариант. Ученик мог начать тест, пока окно было
 * открыто, — тот же ответ, тот же шаг. Прежние ответы, баллы и время остаются в истории.
 * Оценку при сбросе решает действующий порядок возврата работы (`gradeAction`).
 */
export function ChangeVariantModal({
  homeworkId,
  student,
  variants,
  onClose,
}: {
  homeworkId: number;
  student: VariantAssignment;
  variants: TestVariant[];
  onClose: () => void;
}) {
  const toast = useToast();
  const change = useChangeStudentVariant(homeworkId);
  const options = variants.filter((variant) => variant.id !== student.variantId);
  const [variantId, setVariantId] = useState<number | null>(options[0]?.id ?? null);
  // Уже знаем, что ученик начал, — сразу шаг сброса, без лишнего отказа сервера.
  const [conflict, setConflict] = useState<StartedConflict | null>(
    student.startedAt ? {
      startedAt: student.startedAt,
      submissionStatus: student.submissionStatus,
      attemptCount: student.attemptCount,
    } : null,
  );
  const [reason, setReason] = useState('');
  const [gradeNeeded, setGradeNeeded] = useState(false);
  const [gradeAction, setGradeAction] = useState<'KEEP' | 'REMOVE' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const target = variants.find((variant) => variant.id === variantId);
  const reset = conflict != null;
  const name = student.fullName ?? 'Ученик';

  function submit() {
    if (variantId == null || student.studentProfileId == null) return;
    setError(null);
    change.mutate({
      studentProfileId: student.studentProfileId,
      body: {
        variantId,
        ...(reset ? { resetStarted: true, reason: reason.trim() || undefined } : {}),
        ...(gradeAction ? { gradeAction } : {}),
      },
    }, {
      onSuccess: (view) => {
        toast.success(view.reset
          ? `${name}: попытка сброшена, назначен ${variantLabel(target?.position).toLowerCase()}`
          : `${name}: назначен ${variantLabel(target?.position).toLowerCase()}`);
        onClose();
      },
      onError: (caught) => {
        const started = startedConflictOf(caught);
        if (started) {
          // Выбранный вариант не сбрасываем — учитель решает, сбрасывать ли попытку.
          setConflict(started);
          setGradeNeeded(started.gradeExists === true);
          return;
        }
        if (isGradeActionRequired(caught)) {
          setGradeNeeded(true);
          return;
        }
        setError(variantErrorMessage(caught, 'Не удалось сменить вариант'));
      },
    });
  }

  const state = conflict ? attemptState({ startedAt: conflict.startedAt, submissionStatus: conflict.submissionStatus }) : null;
  const canSubmit = variantId != null && (!reset || reason.trim().length > 0) && (!gradeNeeded || gradeAction != null);

  return (
    <Modal open onClose={onClose} size="md" title={reset ? 'Сбросить попытку и сменить вариант?' : 'Сменить вариант'}
      subtitle={name}>
      <div className="flex flex-col gap-4">
        <Field label="Новый вариант">
          <Select value={variantId != null ? String(variantId) : ''} onChange={(event) => setVariantId(Number(event.target.value))}>
            {options.map((variant) => (
              <option key={variant.id} value={String(variant.id)}>{variantLabel(variant.position)}</option>
            ))}
          </Select>
        </Field>

        {reset && (
          <>
            <StatusNotice tone="warning">
              Ученик уже начал тест. Текущая попытка будет закрыта и останется в истории вместе с ответами,
              баллами и временем; новая откроется по {variantLabel(target?.position).toLowerCase()}.
            </StatusNotice>
            <KeyValueList rows={[
              { key: 'now', label: 'Сейчас', value: variantLabel(student.variantPosition) },
              { key: 'next', label: 'Станет', value: variantLabel(target?.position) },
              { key: 'attempt', label: 'Попытка', value: state ? ATTEMPT_STATE_LABELS[state] : '—' },
              { key: 'started', label: 'Начата', value: conflict?.startedAt ? formatDateTime(conflict.startedAt) : '—' },
              { key: 'submission', label: 'Сдача', value: conflict?.submissionStatus ? SUBMISSION_STATUS_LABELS[conflict.submissionStatus] : '—' },
              { key: 'attempts', label: 'Попыток', value: String(conflict?.attemptCount ?? 0) },
            ]} />
            <Field label="Причина сброса" required>
              <TextArea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)}
                placeholder="например: ученик открыл не тот вариант" />
            </Field>
          </>
        )}

        {gradeNeeded && (
          <Field label="За тест уже стоит оценка" required>
            <div className="flex flex-col gap-2 text-13 text-ink" role="radiogroup">
              <label className="flex items-center gap-2">
                <input type="radio" name="grade-action" checked={gradeAction === 'KEEP'} onChange={() => setGradeAction('KEEP')} className="accent-brand-500" />
                Оставить оценку до новой проверки
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="grade-action" checked={gradeAction === 'REMOVE'} onChange={() => setGradeAction('REMOVE')} className="accent-brand-500" />
                Снять оценку
              </label>
            </div>
          </Field>
        )}

        {error && <p className="text-13 text-red-600" role="alert">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{reset ? 'Оставить как есть' : 'Отмена'}</Button>
          <Button onClick={submit} loading={change.isPending} disabled={!canSubmit || change.isPending} variant={reset ? 'danger' : 'primary'}>
            {reset ? 'Сбросить и назначить' : 'Сменить вариант'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
