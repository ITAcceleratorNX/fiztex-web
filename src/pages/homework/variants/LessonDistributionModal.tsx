import { useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field } from '@/components/ui/Field';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { RadioCardGroup } from '@/components/ui/RadioCardGroup';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useToast } from '@/context/ToastContext';
import { useLessonStudents } from '@/hooks/queries';
import {
  useConfirmLessonDistribution,
  useLessonTests,
  usePreviewLessonDistribution,
} from '@/hooks/testVariantQueries';
import { ApiError } from '@/lib/api';
import { pluralRu } from '@/lib/format';
import {
  DISTRIBUTION_MODE_LABELS,
  distributionErrorMessage,
  planFromPreview,
  planProblems,
  planToTests,
  variantWarningText,
  type Plan,
} from '@/lib/testVariantsModel';
import type { DistributionMode } from '@/lib/testVariantsApi';
import { DistributionEditor } from './DistributionEditor';

type Audience = 'CLASS' | 'STUDENTS';
type Method = 'AUTO' | 'MANUAL';

/**
 * «Назначить тесты» урока (ТЗ стр. 31–39): несколько тестов, получатели, режим и способ.
 *
 * <p>Назначаются только **черновики**: опубликованный тест управляется в своей карточке, и
 * массовое назначение его не трогает. «Все тесты — каждому» — у ученика строка на каждый
 * тест, «Один тест на ученика» — ровно один тест и его вариант. Раскладку делает сервер
 * (`preview` ничего не пишет); «Вручную» начинает с пустой раскладки. Подтверждение пишет всё
 * одной транзакцией — ошибка в любом тесте откатывает всё, а выбор на экране остаётся.
 */
export function LessonDistributionModal({ lessonId, onClose }: { lessonId: number; onClose: () => void }) {
  const toast = useToast();
  const testsQuery = useLessonTests(lessonId);
  const studentsQuery = useLessonStudents(lessonId, true);
  const preview = usePreviewLessonDistribution(lessonId);
  const confirm = useConfirmLessonDistribution(lessonId);

  const drafts = useMemo(() => (testsQuery.data?.tests ?? []).filter((test) => test.status === 'DRAFT'), [testsQuery.data?.tests]);
  const published = (testsQuery.data?.tests ?? []).filter((test) => test.status !== 'DRAFT');
  const [picked, setPicked] = useState<Set<number> | null>(null);
  const selectedTests = picked ?? new Set(drafts.map((test) => test.homeworkId!).filter(Boolean));
  const [audience, setAudience] = useState<Audience>('CLASS');
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [mode, setMode] = useState<NonNullable<DistributionMode>>('EVERY_TEST');
  const [method, setMethod] = useState<Method>('AUTO');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askRedistribute, setAskRedistribute] = useState(false);

  const allStudents = useMemo(() => (studentsQuery.data ?? [])
    .filter((student) => student.id != null)
    .map((student) => ({ id: student.id!, name: student.fullName ?? `Ученик №${student.id}` })), [studentsQuery.data]);
  const students = audience === 'CLASS' ? allStudents : allStudents.filter((student) => chosen.has(student.id));
  const settingsInvalid = selectedTests.size === 0 || students.length === 0;

  function toggle(set: Set<number>, value: number): Set<number> {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  }

  function requestPreview(keepAssigned: boolean) {
    setError(null);
    preview.mutate({
      homeworkIds: [...selectedTests],
      studentIds: audience === 'STUDENTS' ? students.map((student) => student.id) : undefined,
      mode,
      keepAssigned,
    }, {
      onSuccess: (data) => {
        const next = planFromPreview(data, mode);
        // «Вручную» — тот же каркас тестов и вариантов, но без раскладки.
        setPlan(method === 'MANUAL'
          ? { ...next, tests: next.tests.map((test) => ({ ...test, variants: test.variants.map((v) => ({ ...v, studentIds: [] })) })), unplaced: students.map((s) => s.id) }
          : next);
      },
      onError: (caught) => setError(caught instanceof ApiError ? caught.message : 'Не удалось подготовить распределение'),
    });
  }

  function onConfirm() {
    if (!plan) return;
    confirm.mutate({ mode, tests: planToTests(plan), automatic: method === 'AUTO' && plan.manual.size === 0 }, {
      onSuccess: () => {
        toast.success('Тесты назначены. Публикуйте их из карточек — после проверки сводки.');
        onClose();
      },
      onError: (caught) => setError(distributionErrorMessage(caught)),
    });
  }

  const problems = plan ? planProblems(plan, students.map((student) => student.id)) : [];
  const loading = testsQuery.isPending || studentsQuery.isPending;

  return (
    <Modal open onClose={onClose} size="xl" title="Назначить тесты"
      subtitle="Каждый тест — отдельное задание со своим сроком и результатами; варианты — наборы вопросов внутри теста.">
      <div className="flex flex-col gap-5">
        {loading ? (
          <LoadingBlock label="Загрузка тестов урока…" />
        ) : testsQuery.isError || studentsQuery.isError ? (
          <ErrorBlock message="Не удалось загрузить тесты или учеников урока"
            onRetry={() => { void testsQuery.refetch(); void studentsQuery.refetch(); }} />
        ) : drafts.length === 0 ? (
          <EmptyBlock title="Нет черновиков тестов"
            description={published.length > 0
              ? 'Опубликованные тесты управляются в своих карточках — массовое назначение их не меняет.'
              : 'Создайте тест к уроку, затем назначьте его.'} />
        ) : !plan ? (
          <>
            <Field label="Тесты">
              <ul className="flex flex-col gap-2">
                {drafts.map((test) => (
                  <li key={test.homeworkId}>
                    <label className="flex cursor-pointer items-start gap-2.5 text-13 text-ink">
                      <input type="checkbox" className="mt-0.5 size-4 accent-brand-500"
                        checked={test.homeworkId != null && selectedTests.has(test.homeworkId)}
                        onChange={() => test.homeworkId != null && setPicked(toggle(selectedTests, test.homeworkId))} />
                      <span>
                        <span className="font-medium">{test.title}</span>
                        <span className="text-muted"> · {(test.variants?.length ?? 1)} {pluralRu(test.variants?.length ?? 1, ['вариант', 'варианта', 'вариантов'])}</span>
                        {variantWarningText(test.warnings) && <span className="block text-11 text-amber-700">{variantWarningText(test.warnings)}</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {published.length > 0 && (
                <p className="mt-2 text-11 text-subtle">
                  Опубликованные ({published.map((test) => test.title).join(', ')}) управляются в своих карточках.
                </p>
              )}
            </Field>

            <Field label="Получатели">
              <SegmentedTabs ariaLabel="Получатели" value={audience} onChange={setAudience} options={[
                { value: 'CLASS', label: `Весь класс · ${allStudents.length}` },
                { value: 'STUDENTS', label: 'Отдельные ученики' },
              ]} />
              {audience === 'STUDENTS' && (
                <ul className="mt-3 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto">
                  {allStudents.map((student) => (
                    <li key={student.id}>
                      <label className="flex cursor-pointer items-center gap-2 text-13 text-ink">
                        <input type="checkbox" className="size-4 accent-brand-500" checked={chosen.has(student.id)}
                          onChange={() => setChosen(toggle(chosen, student.id))} />
                        {student.name}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </Field>

            {selectedTests.size > 1 && (
              <Field label="Как назначить">
                <RadioCardGroup ariaLabel="Режим назначения" value={mode} onChange={setMode} options={[
                  { value: 'EVERY_TEST', title: DISTRIBUTION_MODE_LABELS.EVERY_TEST.title, description: DISTRIBUTION_MODE_LABELS.EVERY_TEST.hint },
                  { value: 'ONE_TEST_PER_STUDENT', title: DISTRIBUTION_MODE_LABELS.ONE_TEST_PER_STUDENT.title, description: DISTRIBUTION_MODE_LABELS.ONE_TEST_PER_STUDENT.hint },
                ]} />
              </Field>
            )}

            <Field label="Распределение по вариантам">
              <SegmentedTabs ariaLabel="Способ распределения" value={method} onChange={setMethod} options={[
                { value: 'AUTO', label: 'Автоматически' },
                { value: 'MANUAL', label: 'Вручную' },
              ]} />
              <p className="mt-1.5 text-13 text-muted">
                {method === 'AUTO'
                  ? 'Случайно и максимально равномерно: 27 учеников на 4 варианта — 7/7/7/6. Постоянных подгрупп не создаётся.'
                  : 'Каждого ученика назначите сами.'}
              </p>
            </Field>
          </>
        ) : (
          <DistributionEditor plan={plan} students={students} onChange={setPlan} />
        )}

        {error && <p className="text-13 text-red-600" role="alert">{error}</p>}
        {plan && problems.length === 0 && mode === 'ONE_TEST_PER_STUDENT' && (
          <StatusNotice>Получатели тестов станут «отдельными учениками» по этой раскладке.</StatusNotice>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {plan ? (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setPlan(null)} disabled={confirm.isPending}>← Параметры</Button>
              {method === 'AUTO' && (
                <Button variant="secondary" icon={<Shuffle className="size-4" />} disabled={preview.isPending || confirm.isPending}
                  onClick={() => setAskRedistribute(true)}>Распределить заново</Button>
              )}
            </div>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Отмена</Button>
            {plan ? (
              <Button onClick={onConfirm} loading={confirm.isPending} disabled={problems.length > 0 || confirm.isPending}>
                Подтвердить назначение
              </Button>
            ) : (
              <Button onClick={() => requestPreview(true)} loading={preview.isPending}
                disabled={drafts.length === 0 || settingsInvalid}>
                Далее
              </Button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={askRedistribute}
        onClose={() => setAskRedistribute(false)}
        onConfirm={() => {
          setAskRedistribute(false);
          requestPreview(false);
        }}
        title="Распределить заново?"
        confirmLabel="Распределить"
        message="Новая случайная раскладка заменит текущую, в том числе ручные правки. Сохранится только после подтверждения."
      />
    </Modal>
  );
}
