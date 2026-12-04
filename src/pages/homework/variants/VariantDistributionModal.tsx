import { useEffect, useMemo, useRef, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useToast } from '@/context/ToastContext';
import {
  useConfirmVariantDistribution,
  usePreviewVariantDistribution,
  useVariantAssignments,
} from '@/hooks/testVariantQueries';
import { ApiError } from '@/lib/api';
import {
  distributionErrorMessage,
  planFromPreview,
  planProblems,
  planToTests,
  type Plan,
} from '@/lib/testVariantsModel';
import { DistributionEditor, type DistributionStudent } from './DistributionEditor';

/**
 * «Получатели и варианты» одного теста (ТЗ, стр. 31–39): предпросмотр раскладки сервера,
 * ручная правка и подтверждение. Предпросмотр ничего не пишет — пишет только
 * «Подтвердить», одной транзакцией; поэтому обновление страницы новой раскладки не
 * сгенерирует, а ошибка подтверждения не сбрасывает выбор.
 */
export function VariantDistributionModal({
  homeworkId,
  onClose,
}: {
  homeworkId: number;
  onClose: () => void;
}) {
  const toast = useToast();
  const assignments = useVariantAssignments(homeworkId);
  const preview = usePreviewVariantDistribution(homeworkId);
  const confirm = useConfirmVariantDistribution(homeworkId);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askRedistribute, setAskRedistribute] = useState(false);
  const requested = useRef(false);

  const students: DistributionStudent[] = useMemo(() => (assignments.data?.students ?? [])
    .filter((student) => student.active !== false && student.studentProfileId != null)
    .map((student) => ({
      id: student.studentProfileId!,
      name: student.fullName ?? `Ученик №${student.studentProfileId}`,
      started: student.startedAt != null,
    })), [assignments.data?.students]);

  function load(keepAssigned: boolean) {
    setError(null);
    // Промис, а не колбэки mutate(): первый запрос уходит из эффекта, а в StrictMode окно
    // перемонтируется, и колбэки первого монтирования не вызываются.
    preview.mutateAsync({ keepAssigned })
      .then((data) => setPlan(planFromPreview(data, 'EVERY_TEST')))
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : 'Не удалось подготовить распределение'));
  }

  // Назначенных оставляем на месте: открыть окно не значит перераздать класс заново.
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const variantCount = plan?.tests[0]?.variants.length ?? 0;
  const problems = plan ? planProblems(plan, students.map((student) => student.id)) : [];
  const blocked = !plan || problems.length > 0 || confirm.isPending;

  function onConfirm() {
    if (!plan) return;
    const test = planToTests(plan)[0];
    confirm.mutate({ variants: test?.variants ?? [], automatic: plan.manual.size === 0 }, {
      onSuccess: () => {
        toast.success('Распределение сохранено');
        onClose();
      },
      onError: (caught) => setError(distributionErrorMessage(caught)),
    });
  }

  return (
    <Modal open onClose={onClose} size="xl" title="Получатели и варианты"
      subtitle="Сервер раскладывает учеников по вариантам случайно и максимально равномерно. Раскладку можно поправить вручную до подтверждения.">
      <div className="flex flex-col gap-4">
        {assignments.data?.recipientsFixed && (
          <StatusNotice>
            Получатели зафиксированы — по тесту уже есть сдачи. Меняются только варианты тех, кто ещё не начал.
          </StatusNotice>
        )}
        {variantCount === 1 && (
          <StatusNotice>В тесте один вариант — он назначается всем получателям сам.</StatusNotice>
        )}
        {error && <StatusNotice tone="error">{error}</StatusNotice>}

        {assignments.isError ? (
          <ErrorBlock message="Не удалось загрузить получателей" onRetry={() => void assignments.refetch()} />
        ) : !plan || assignments.isPending ? (
          error && !plan
            ? <ErrorBlock message="Не удалось подготовить распределение" onRetry={() => load(true)} />
            : <LoadingBlock label="Готовим распределение…" />
        ) : (
          <DistributionEditor plan={plan} students={students} onChange={setPlan} />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="secondary" icon={<Shuffle className="size-4" />} disabled={preview.isPending || confirm.isPending || variantCount <= 1}
            onClick={() => setAskRedistribute(true)}>
            Распределить заново
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Отмена</Button>
            <Button onClick={onConfirm} loading={confirm.isPending} disabled={blocked}>Подтвердить распределение</Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={askRedistribute}
        onClose={() => setAskRedistribute(false)}
        onConfirm={() => {
          setAskRedistribute(false);
          load(false);
        }}
        title="Распределить заново?"
        confirmLabel="Распределить"
        message="Новая случайная раскладка заменит текущую, в том числе ручные правки. Начавших тест она не двигает. Сохранится только после «Подтвердить распределение»."
      />
    </Modal>
  );
}
