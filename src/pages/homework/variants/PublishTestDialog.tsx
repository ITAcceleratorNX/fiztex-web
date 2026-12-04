import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { NoticeBar } from '@/components/ui/NoticeBar';
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useTestVariants, useVariantAssignments } from '@/hooks/testVariantQueries';
import { formatScore, variantLabel, variantWarningText } from '@/lib/testVariantsModel';
import type { Homework } from '@/lib/homeworkApi';
import { dueLabel } from '../homeworkModel';

/**
 * Сводка теста перед публикацией (ТЗ «Публикация, версии и копирование», стр. 40–45):
 * варианты, вопросы, максимум **по каждому варианту** (один общий максимум у разных
 * вариантов вводил бы в заблуждение), срок и получатели. Пустой вариант и неназначенные
 * ученики блокируют кнопку здесь же; сервер всё равно проверяет заново
 * (`HOMEWORK_VARIANTS_NOT_READY`). Несопоставимость — предупреждение, не запрет.
 */
export function PublishTestDialog({
  homework,
  busy,
  error,
  onClose,
  onPublish,
  onOpenDistribution,
  onOpenQuestions,
}: {
  homework: Homework;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onPublish: () => void;
  onOpenDistribution: () => void;
  onOpenQuestions: () => void;
}) {
  const id = homework.id ?? null;
  const variantsQuery = useTestVariants(id);
  const assignmentsQuery = useVariantAssignments(id);
  const variants = [...(variantsQuery.data?.variants ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const multi = variants.length > 1;
  const empty = variants.filter((variant) => (variant.questionCount ?? 0) === 0);
  const recipients = (assignmentsQuery.data?.students ?? []).filter((student) => student.active !== false);
  // У одновариантного теста сервер назначит вариант сам при публикации.
  const unassigned = multi ? assignmentsQuery.data?.unassignedCount ?? 0 : 0;
  const warning = variantWarningText(variantsQuery.data?.warnings);
  const blocked = empty.length > 0 || unassigned > 0 || recipients.length === 0;
  const loading = variantsQuery.isPending || assignmentsQuery.isPending;

  return (
    <Modal open onClose={onClose} size="lg" title="Опубликовать тест?" subtitle={homework.title}>
      <div className="flex flex-col gap-4">
        {loading ? (
          <LoadingBlock label="Проверяем тест…" />
        ) : variantsQuery.isError || assignmentsQuery.isError ? (
          <ErrorBlock message="Не удалось проверить тест" onRetry={() => { void variantsQuery.refetch(); void assignmentsQuery.refetch(); }} />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-canvas p-4 text-13 sm:grid-cols-4">
              <Item label="Вариантов" value={String(variants.length)} />
              <Item label="Получатели" value={String(recipients.length)} />
              <Item label="Срок" value={dueLabel(homework) ?? '—'} />
              {!multi && <Item label="Вопросов · макс." value={`${variants[0]?.questionCount ?? 0} · ${formatScore(variants[0]?.maxScore)}`} />}
            </dl>

            {multi && (
              <table className="w-full border-collapse text-13">
                <thead className="border-b border-line text-left text-10 uppercase tracking-wide text-subtle">
                  <tr>
                    <th scope="col" className="py-2 font-medium">Вариант</th>
                    <th scope="col" className="py-2 font-medium">Вопросов</th>
                    <th scope="col" className="py-2 font-medium">Макс. балл</th>
                    <th scope="col" className="py-2 font-medium">Учеников</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((variant) => (
                    <tr key={variant.id} className="border-b border-line last:border-b-0">
                      <td className="py-2 font-medium text-ink">{variantLabel(variant.position)}</td>
                      <td className={(variant.questionCount ?? 0) === 0 ? 'py-2 font-semibold text-red-600' : 'py-2'}>{variant.questionCount ?? 0}</td>
                      <td className="py-2">{formatScore(variant.maxScore)}</td>
                      <td className="py-2">{variant.assignedCount ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {warning && <NoticeBar tone="soft">{warning}</NoticeBar>}

            {empty.length > 0 && (
              <Problem text={`Нет вопросов: ${empty.map((variant) => variantLabel(variant.position).toLowerCase()).join(', ')}`}
                action="К вопросам" onAction={onOpenQuestions} />
            )}
            {unassigned > 0 && (
              <Problem text={`Не назначен вариант: ${unassigned} уч.`} action="Распределить" onAction={onOpenDistribution} />
            )}
            {recipients.length === 0 && <Problem text="Нет получателей" />}
            {error && <p className="text-13 text-red-600" role="alert">{error}</p>}
          </>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button onClick={onPublish} loading={busy} disabled={loading || blocked || busy}>Опубликовать</Button>
        </div>
      </div>
    </Modal>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-subtle">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}

function Problem({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 px-4 py-2.5 text-13 text-red-700" role="alert">
      <span>{text}</span>
      {action && onAction && <Button size="sm" variant="secondary" onClick={onAction}>{action}</Button>}
    </div>
  );
}
