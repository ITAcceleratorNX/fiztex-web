import { PageHeader } from '@/components/ui/PageHeader';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Copy, Paperclip, Sparkles, Users } from 'lucide-react';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Field';
import { useTestVariants, useVariantAssignments } from '@/hooks/testVariantQueries';
import {
  ATTEMPT_STATE_LABELS,
  attemptState,
  variantErrorMessage,
  variantLabel,
} from '@/lib/testVariantsModel';
import type { VariantAssignment } from '@/lib/testVariantsApi';
import { VariantDistributionModal } from './variants/VariantDistributionModal';
import { ChangeVariantModal } from './variants/ChangeVariantModal';
import { PublishTestDialog } from './variants/PublishTestDialog';
import { CopyHomeworkToLessonModal } from '@/pages/workspace/CopyHomeworkToLessonModal';
import { Button, buttonClassName } from '@/components/ui/Button';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { HomeworkStatusChip } from '@/components/ui/HomeworkStatusChip';
import { AiGeneratedBadge } from '@/components/ui/AiGeneratedBadge';
import { RichText } from '@/components/ui/RichText';
import { NoticeBar } from '@/components/ui/NoticeBar';
import {
  HomeworkAiGenerateModal,
  type GenerateKind,
} from './HomeworkAiGenerateModal';
import { AiJobProgress } from '@/components/ui/AiJobProgress';
import {
  keys,
  useApplyHomeworkAiResult,
  useDiscardHomeworkAiResult,
  useHomeworkAiJobs,
} from '@/hooks/queries';
import type { HomeworkAiJob } from '@/lib/homeworkAiApi';
import { HomeworkAiCompareModal } from './HomeworkAiCompareModal';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useToast } from '@/context/ToastContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ApiError } from '@/lib/api';
import { homeworkCardReturnTo, withHomeworkReturnTo } from '@/lib/homeworkListNavigation';
import { ROUTES } from '@/lib/routes';
import { workspaceSectionLabel } from '@/lib/workspaceSections';
import { cx, formatDateTime } from '@/lib/format';
import { homeworkApi, type Homework, type RosterEntry } from '@/lib/homeworkApi';
import {
  ROSTER_FILTERS,
  dueLabel,
  SUBMISSION_STATUS_LABELS,
  SUBMISSION_STATUS_TONES,
  filterRoster,
  homeworkActions,
  rosterCount,
  type RosterFilter,
} from './homeworkModel';

/**
 * Карточка домашнего задания учителя (ТЗ FE-Teacher-002 §5–7, Figma 863:929…1483).
 *
 * Одна и та же карточка открывается из урока, списка и рабочего пространства — это одно
 * задание и один экран (§5), поэтому маршрут адресует Homework, а не путь, которым сюда
 * пришли. Источник сохраняется для навигационной цепочки и возврата назад.
 *
 * Получатели живут здесь же, а не на отдельной вкладке: в макете это один экран, и для
 * учителя «задание» и «кто что сдал» — один вопрос, а не два.
 */
export function HomeworkCardPage() {
  const { homeworkId } = useParams<{ homeworkId: string }>();
  const id = Number(homeworkId);
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = homeworkCardReturnTo(location.search);
  const fromWorkspace = backTo.startsWith(ROUTES.workspace);
  const sourceLabel = workspaceSectionLabel(backTo)
    ?? (backTo.startsWith('/workspace/folders/') ? 'Личная папка' : 'Результаты поиска');
  const backLabel = fromWorkspace ? `К разделу «${sourceLabel}»` : 'К списку заданий';
  const queryClient = useQueryClient();
  const toast = useToast();

  const [filter, setFilter] = useState<RosterFilter>('ALL');
  const [confirm, setConfirm] = useState<null | 'complete' | 'reopen' | 'cancel' | 'delete'>(null);
  const [generateKind, setGenerateKind] = useState<GenerateKind | null>(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState<GenerateKind | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [distributionOpen, setDistributionOpen] = useState(false);
  const [changeTarget, setChangeTarget] = useState<VariantAssignment | null>(null);
  const [search, setSearch] = useState('');
  const [variantFilter, setVariantFilter] = useState('ALL');

  const cardQuery = useQuery({
    queryKey: ['homework', 'card', id],
    queryFn: ({ signal }) => homeworkApi.card(id, signal),
    enabled: Number.isFinite(id) && id > 0,
  });
  const homework = cardQuery.data;
  const actions = homeworkActions(homework);
  const isTest = homework?.answerFormat === 'TEST';
  // Варианты и назначения (TEST-GEN-002): у одновариантного теста назначение однозначно.
  const variantsQuery = useTestVariants(homework && isTest ? id : null);
  const variants = [...(variantsQuery.data?.variants ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const multiVariant = variants.length > 1 || (homework?.variantCount ?? 1) > 1;
  const assignmentsQuery = useVariantAssignments(homework && isTest && multiVariant ? id : null);
  const assignmentByStudent = new Map(
    (assignmentsQuery.data?.students ?? []).map((student) => [student.studentProfileId, student]),
  );

  useDocumentTitle(homework?.title ?? 'Домашнее задание');

  const rosterQuery = useQuery({
    queryKey: ['homework', 'roster', id],
    queryFn: ({ signal }) => homeworkApi.roster(id, signal),
    // У черновика получателей ещё нет — запрашивать список бессмысленно (§4.2 из 005.1).
    enabled: Boolean(homework) && homework?.status !== 'DRAFT',
  });

  const materialsQuery = useQuery({
    queryKey: ['homework', 'materials', id],
    queryFn: ({ signal }) => homeworkApi.listMaterials(id, signal),
    enabled: Boolean(homework),
  });

  /**
   * Генерации задания — второй источник правды о карточке: окно закрывают и уходят,
   * а задача продолжает идти. Отсюда же берётся результат, который ждёт решения
   * учителя: без карточки он был бы недостижим — окно при следующем открытии
   * показывает форму, а не прошлый ответ, и учитель платил бы за генерацию заново.
   */
  const aiJobsQuery = useHomeworkAiJobs(homework ? id : null);
  const aiJobs = aiJobsQuery.data ?? [];
  const runningAiJob = aiJobs.find(
    (job) => job.status === 'PENDING' || job.status === 'RUNNING',
  );
  const awaitingAiJob = aiJobs.find((job) => job.awaitingDecision);
  const applyAi = useApplyHomeworkAiResult(id);
  const discardAi = useDiscardHomeworkAiResult(id);

  // Задача закончилась — в задании уже новый текст, и карточка обязана его показать.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (runningAiJob) {
      wasRunning.current = true;
      return;
    }
    if (!wasRunning.current) return;
    wasRunning.current = false;
    void queryClient.invalidateQueries({ queryKey: ['homework'] });
  }, [runningAiJob, queryClient]);

  /**
   * Любое действие обновляет карточку и ростер (§10): статус меняет и то, что можно делать,
   * и то, что видно про учеников. Обновляем инвалидацией, а не подстановкой ответа, — так
   * экран не разойдётся с сервером, если тот поменял больше, чем мы ожидали.
   */
  /** Урок, к которому привязано задание; у самостоятельного его нет и сбрасывать нечего. */
  const invalidateLessonCard = () => {
    const lessonId = homework?.lessonId ?? homework?.lesson?.id;
    if (lessonId != null) {
      void queryClient.invalidateQueries({ queryKey: keys.lesson(lessonId) });
    }
  };

  const mutate = useMutation({
    mutationFn: async (action: 'complete' | 'reopen' | 'cancel' | 'delete' | 'publish') => {
      switch (action) {
        case 'publish': return homeworkApi.publish(id);
        case 'complete': return homeworkApi.complete(id);
        case 'reopen': return homeworkApi.reopen(id);
        case 'cancel': return homeworkApi.cancel(id);
        case 'delete': return homeworkApi.remove(id);
      }
    },
    onSuccess: (_data, action) => {
      setConfirm(null);
      if (action === 'delete') {
        void queryClient.invalidateQueries({ queryKey: ['homework'] });
        invalidateLessonCard();
        toast.success('Черновик удалён');
        navigate(backTo, { replace: true });
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['homework'] });
      // Карточка урока живёт своим ключом, под `homework` он не попадает. Сбрасываем
      // её отдельно: публикация, отмена и удаление меняют состояние блока ДЗ урока
      // (и публикация вдобавок снимает отметку «ДЗ не задано»), а без сброса урок
      // до истечения staleTime показывал бы прежнее состояние.
      invalidateLessonCard();
      toast.success(
        {
          publish: 'Задание опубликовано',
          complete: 'Задание завершено',
          reopen: 'Задание открыто повторно',
          cancel: 'Задание отменено',
        }[action],
      );
    },
    onError: (error, action) => {
      setConfirm(null);
      const message = variantErrorMessage(error, 'Не удалось выполнить действие');
      // Ошибку публикации теста окно сводки показывает у себя, рядом с тем, что исправить.
      if (action === 'publish' && publishOpen) setPublishError(message);
      else toast.error(message);
    },
  });

  if (cardQuery.isPending) return <LoadingBlock label="Загрузка задания…" />;

  if (cardQuery.error instanceof ApiError && [403, 404].includes(cardQuery.error.status)) {
    // 404 на чужом задании — это «нет доступа»: знание id прав не даёт (§10, HOMEWORK-001 §6).
    return (
      <div className="card px-4 sm:px-6">
        <EmptyBlock
          title="Задание недоступно"
          description="Оно удалено или относится к урокам другого учителя."
          action={
            <Link to={backTo} className={buttonClassName({ variant: 'secondary', size: 'sm' })}>
              {backLabel}
            </Link>
          }
        />
      </div>
    );
  }
  if (cardQuery.isError || !homework) {
    return (
      <div className="card px-4 sm:px-6">
        <ErrorBlock message="Не удалось загрузить задание" onRetry={() => void cardQuery.refetch()} />
      </div>
    );
  }

  /**
   * Повторная генерация поверх готового текста — не то же самое, что первая: она
   * стоит платного вызова и заканчивается не готовым заданием, а выбором. Учитель
   * должен узнать об этом до нажатия, а не после.
   */
  function askGenerate(kind: GenerateKind) {
    const hasContent =
      kind === 'TEST'
        ? (homework?.questionCount ?? 0) > 0
        : Boolean(homework?.description?.trim());
    if (hasContent) {
      setConfirmRegenerate(kind);
      return;
    }
    setGenerateKind(kind);
  }

  const students = rosterQuery.data?.students ?? [];
  const needle = search.trim().toLowerCase();
  const visible = filterRoster(students, filter).filter((student) => {
    if (needle && !(student.fullName ?? '').toLowerCase().includes(needle)) return false;
    if (variantFilter === 'ALL') return true;
    const position = student.variantNumber ?? assignmentByStudent.get(student.studentProfileId)?.variantPosition;
    return variantFilter === 'NONE' ? position == null : String(position) === variantFilter;
  });
  const busy = mutate.isPending;

  return (
    <div className="page-stack">
      <Breadcrumbs items={fromWorkspace ? [
        { label: 'Рабочее пространство', to: ROUTES.workspace },
        { label: sourceLabel, to: backTo },
        { label: homework.title ?? 'Домашнее задание' },
      ] : [
        { label: 'Домашние задания', to: backTo },
        { label: homework.title ?? 'Домашнее задание' },
      ]} />
      <HomeworkHeader
        backTo={backTo}
        backLabel={backLabel}
        homework={homework}
        materials={materialsQuery.data ?? []}
        busy={busy}
        onPublish={() => {
          // Тест публикуется через сводку: варианты, максимум каждого, получатели.
          if (isTest) {
            setPublishError(null);
            setPublishOpen(true);
            return;
          }
          mutate.mutate('publish');
        }}
        variantCount={isTest ? variants.length : 0}
        onOpenDistribution={isTest && multiVariant && (homework.status === 'DRAFT' || homework.status === 'PUBLISHED')
          ? () => setDistributionOpen(true) : undefined}
        onEdit={() => navigate(withHomeworkReturnTo(`/homework/${id}/edit`, location.search))}
        onCopy={() => setCopyOpen(true)}
        onAsk={setConfirm}
        aiGenerated={homework.creationMode != null && homework.creationMode !== 'MANUAL'}
        onGenerate={askGenerate}
        onOpenQuestions={() => navigate(withHomeworkReturnTo(`/homework/${id}/questions`, location.search))}
      />

      <HomeworkAiStatus
        running={runningAiJob}
        awaiting={awaitingAiJob}
        onReview={() => setCompareOpen(true)}
      />

      {homework.status === 'DRAFT' ? (
        <div className="card px-4 sm:px-6">
          <EmptyBlock
            title="Задание ещё не опубликовано"
            description={multiVariant
              ? `Получатели фиксируются при публикации. Варианты назначены: ${(assignmentsQuery.data?.students?.length ?? 0) - (assignmentsQuery.data?.unassignedCount ?? 0)} из ${assignmentsQuery.data?.students?.length ?? 0}.`
              : 'Получатели фиксируются при публикации — до неё списка учеников нет.'}
            action={multiVariant ? (
              <Button size="sm" variant="secondary" icon={<Users className="size-4" />} onClick={() => setDistributionOpen(true)}>
                Получатели и варианты
              </Button>
            ) : undefined}
          />
        </div>
      ) : (
        <>
          {isTest && (
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Поиск по ученику" className="min-w-56 flex-1" />
              {multiVariant && (
                <div className="w-52">
                  <Select value={variantFilter} onChange={(event) => setVariantFilter(event.target.value)} aria-label="Фильтр по варианту">
                    <option value="ALL">Все варианты</option>
                    {variants.map((variant) => (
                      <option key={variant.id} value={String(variant.position)}>{variantLabel(variant.position)}</option>
                    ))}
                    <option value="NONE">Не назначен</option>
                  </Select>
                </div>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {ROSTER_FILTERS.map((option) => {
              const selected = option.value === filter;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilter(option.value)}
                  className={cx(
                    'rounded-full px-3.5 py-1.5 text-13 font-medium transition',
                    selected
                      ? 'bg-brand-500 text-white'
                      : 'bg-neutral-bg text-muted hover:text-ink',
                  )}
                >
                  {option.label}
                  <span className={cx('ml-1.5', selected ? 'text-white/70' : 'text-subtle')}>
                    {rosterCount(rosterQuery.data, option.value)}
                  </span>
                </button>
              );
            })}
          </div>

          <RosterTable
            students={visible}
            loading={rosterQuery.isPending}
            error={rosterQuery.isError}
            onRetry={() => void rosterQuery.refetch()}
            canOpen={actions.canReview}
            onOpen={(student) => navigate(withHomeworkReturnTo(`/homework/${id}/students/${student.studentProfileId}`, location.search))}
            variantColumns={isTest}
            assignments={assignmentByStudent}
            onChangeVariant={multiVariant && homework.status === 'PUBLISHED' && actions.canReview
              ? (student) => {
                  const assignment = assignmentByStudent.get(student.studentProfileId);
                  setChangeTarget(assignment ?? {
                    studentProfileId: student.studentProfileId,
                    fullName: student.fullName,
                    variantPosition: student.variantNumber,
                    startedAt: student.variantStartedAt,
                    submissionStatus: student.status,
                  });
                }
              : undefined}
          />
        </>
      )}

      {publishOpen && (
        <PublishTestDialog homework={homework} busy={mutate.isPending} error={publishError}
          onClose={() => setPublishOpen(false)}
          onPublish={() => mutate.mutate('publish', { onSuccess: () => setPublishOpen(false) })}
          onOpenDistribution={() => { setPublishOpen(false); setDistributionOpen(true); }}
          onOpenQuestions={() => navigate(withHomeworkReturnTo(`/homework/${id}/questions`, location.search))} />
      )}
      {distributionOpen && <VariantDistributionModal homeworkId={id} onClose={() => setDistributionOpen(false)} />}
      {changeTarget && (
        <ChangeVariantModal homeworkId={id} student={changeTarget} variants={variants}
          onClose={() => setChangeTarget(null)} />
      )}

      {copyOpen && <CopyHomeworkToLessonModal sourceId={id} onClose={() => setCopyOpen(false)}
        onCopied={(copyId) => {
          setCopyOpen(false);
          // Копию сразу открываем в обычной форме: правят её до публикации (ТЗ «Копирование ДЗ и тестов»).
          navigate(withHomeworkReturnTo(`/homework/${copyId}/edit`, location.search));
        }} />}

      <HomeworkAiGenerateModal
        open={generateKind != null}
        onClose={() => setGenerateKind(null)}
        homeworkId={id}
        lessonId={homework.lesson?.id ?? null}
        kind={generateKind ?? 'MATERIAL'}
        onWriteManually={() => navigate(withHomeworkReturnTo(`/homework/${id}/edit`, location.search))}
        onAwaitingDecision={() => {
          setGenerateKind(null);
          setCompareOpen(true);
        }}
      />

      <HomeworkAiCompareModal
        open={compareOpen && awaitingAiJob != null}
        onClose={() => setCompareOpen(false)}
        homeworkId={id}
        job={awaitingAiJob}
        currentText={homework.description}
        currentQuestionCount={homework.questionCount ?? 0}
        busy={applyAi.isPending || discardAi.isPending}
        applyingMode={applyAi.isPending ? applyAi.variables?.mode : undefined}
        onApply={(mode) => {
          if (awaitingAiJob?.id == null) return;
          applyAi.mutate({ jobId: awaitingAiJob.id, mode }, {
            onSuccess: () => {
              setCompareOpen(false);
              toast.success(mode === 'APPEND' ? 'Новые вопросы добавлены к текущему тесту' : 'Новый вариант в задании');
            },
            onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Не удалось применить результат'),
          });
        }}
        onDiscard={() => {
          if (awaitingAiJob?.id == null) return;
          discardAi.mutate(awaitingAiJob.id, {
            onSuccess: () => {
              setCompareOpen(false);
              toast.success(awaitingAiJob.kind === 'TEST' ? 'Текущий тест сохранён' : 'Оставили ваш текст');
            },
            onError: () => toast.error('Не удалось отклонить вариант'),
          });
        }}
      />

      <ConfirmDialog
        open={confirmRegenerate != null}
        onClose={() => setConfirmRegenerate(null)}
        onConfirm={() => {
          setGenerateKind(confirmRegenerate);
          setConfirmRegenerate(null);
        }}
        title={
          confirmRegenerate === 'TEST'
            ? 'Сгенерировать вопросы заново?'
            : 'Сгенерировать текст задания заново?'
        }
        confirmLabel="Сгенерировать"
        message={
          confirmRegenerate === 'TEST'
            ? 'В задании уже есть вопросы. После генерации вы сможете добавить новые вопросы к текущим, заменить весь набор или оставить текущий тест.'
            : 'В задании уже есть текст. Ваши правки не пропадут: новый вариант не заменит их сам — вы сравните варианты и решите, какой оставить.'
        }
      />

      <ConfirmDialog
        open={confirm === 'complete'}
        onClose={() => setConfirm(null)}
        onConfirm={() => mutate.mutate('complete')}
        loading={busy}
        title="Завершить задание?"
        confirmLabel="Завершить"
        message="Новые ответы приниматься не будут. Уже отправленные работы останутся доступными для проверки, а ученики без отправки получат «Не выполнено»."
      />
      <ConfirmDialog
        open={confirm === 'reopen'}
        onClose={() => setConfirm(null)}
        onConfirm={() => mutate.mutate('reopen')}
        loading={busy}
        title="Открыть задание повторно?"
        confirmLabel="Открыть"
        message="Задание вернётся в «Актуальные». Выполненные работы останутся выполненными, а ученики без ответа снова смогут отправить работу."
      />
      <ConfirmDialog
        open={confirm === 'cancel'}
        onClose={() => setConfirm(null)}
        onConfirm={() => mutate.mutate('cancel')}
        loading={busy}
        danger
        title="Отменить задание?"
        confirmLabel="Отменить задание"
        message="Отправленные ответы сохранятся, но новые приниматься не будут и проверка станет недоступна. Вернуть задание из отменённых нельзя — вместо этого создают копию."
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={() => mutate.mutate('delete')}
        loading={busy}
        danger
        title="Удалить черновик?"
        confirmLabel="Удалить"
        message="Черновик будет удалён без возможности восстановления."
      />
    </div>
  );
}

/**
 * Что сейчас происходит с генерацией — одной полосой над карточкой.
 *
 * <p>Два состояния, и оба нужны именно здесь, а не в окне генерации: окно закрывают
 * («результат сохранится и дождётся вас» — это обещание кто-то должен выполнить), а
 * задача продолжает идти. Ожидающий решения результат без этой полосы попросту
 * недостижим: окно при следующем открытии предложит платную генерацию заново.
 */
function HomeworkAiStatus({
  running,
  awaiting,
  onReview,
}: {
  running: HomeworkAiJob | undefined;
  awaiting: HomeworkAiJob | undefined;
  onReview: () => void;
}) {
  if (running) {
    return (
      <div className="card p-5">
        <AiJobProgress job={running} />
      </div>
    );
  }
  if (!awaiting) return null;

  // Одно действие, а не выбор прямо здесь: выбирают, прочитав оба варианта, и полоса
  // ведёт туда, где их видно. Два равнозначных решения в узкой строке ещё и лишают
  // главное действие всякого выделения — на цветной подложке кнопки сравниваются.
  return (
    <NoticeBar tone="soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">Модель подготовила новый вариант</p>
          <p className="text-13 text-muted">
            Он не заменил ваш текст сам — вы правили задание после прошлой генерации.
          </p>
        </div>
        <Button size="sm" onClick={onReview}>
          Сравнить варианты
        </Button>
      </div>
    </NoticeBar>
  );
}

function HomeworkHeader({
  backTo,
  backLabel,
  homework,
  materials,
  busy,
  aiGenerated,
  onPublish,
  onEdit,
  onCopy,
  onAsk,
  onGenerate,
  onOpenQuestions,
  variantCount,
  onOpenDistribution,
}: {
  backTo: string;
  backLabel: string;
  homework: Homework;
  materials: Array<{ id?: number; fileName?: string; url?: string }>;
  busy: boolean;
  /** Содержимое задания собрала модель — учитель отвечает за него перед классом. */
  aiGenerated: boolean;
  onPublish: () => void;
  onEdit: () => void;
  onCopy: () => void;
  onAsk: (action: 'complete' | 'reopen' | 'cancel' | 'delete') => void;
  onGenerate: (kind: GenerateKind) => void;
  onOpenQuestions: () => void;
  /** Вариантов теста; у нетестового задания — 0. */
  variantCount: number;
  onOpenDistribution?: () => void;
}) {
  const actions = homeworkActions(homework);
  const isTest = homework.answerFormat === 'TEST';

  return (
    <div className="card flex min-w-0 flex-col gap-5 p-4 sm:p-6">
      <PageHeader title={homework.title} back={{ to: backTo, label: backLabel }}
        meta={<><HomeworkStatusChip status={homework.status} overdue={homework.overdue} />
          {aiGenerated && <AiGeneratedBadge />}</>}
        actions={<>
          {actions.canEdit && <Button variant="secondary" size="sm" onClick={onEdit} disabled={busy}>Редактировать</Button>}
          {isTest && (actions.canEdit || (homework.questionCount ?? 0) > 0) &&
            <Button variant="secondary" size="sm" onClick={onOpenQuestions} disabled={busy}>
              {(homework.questionCount ?? 0) > 0 ? `Вопросы · ${homework.questionCount}` : 'Вопросы'}
            </Button>}
          {onOpenDistribution && <Button variant="secondary" size="sm" icon={<Users className="size-4" />} onClick={onOpenDistribution} disabled={busy}>Получатели и варианты</Button>}
          <Button variant="secondary" size="sm" icon={<Copy className="size-4" />} onClick={onCopy} disabled={busy}>Скопировать в другой урок</Button>
          {actions.canPublish && <Button size="sm" onClick={onPublish} loading={busy}>Опубликовать</Button>}
          {actions.canComplete && <Button size="sm" onClick={() => onAsk('complete')} disabled={busy}>Завершить</Button>}
          {actions.canReopen && <Button size="sm" onClick={() => onAsk('reopen')} disabled={busy}>Открыть повторно</Button>}
          {(actions.canCancel || actions.canDelete) && <ActionMenu label="Другие действия с заданием" triggerLabel="Ещё" items={[
            ...(actions.canCancel ? [{ label: 'Отменить задание', onSelect: () => onAsk('cancel'), disabled: busy, danger: true }] : []),
            ...(actions.canDelete ? [{ label: 'Удалить черновик', onSelect: () => onAsk('delete'), disabled: busy, danger: true }] : []),
          ]} />}
        </>} />
      {actions.canEdit && homework.status === 'DRAFT' && <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <span className="mr-1 text-13 font-medium text-muted">Помощь ИИ</span>
        <Button variant="secondary" size="sm" icon={<Sparkles className="size-4" />} onClick={() => onGenerate('MATERIAL')} disabled={busy}>Создать текст задания</Button>
        {isTest && <Button variant="secondary" size="sm" icon={<Sparkles className="size-4" />} onClick={() => onGenerate('TEST')} disabled={busy}>Создать вопросы теста</Button>}
      </div>}

      <dl className="flex flex-wrap items-start gap-x-6 gap-y-3 rounded-xl bg-canvas p-4 text-13">
        <Meta label="Предмет" value={homework.subjectName} />
        <Meta
          label="Класс"
          value={homework.subgroupName ? `${homework.className} · ${homework.subgroupName}` : homework.className}
        />
        <Meta label="Срок" value={dueLabel(homework)} />
        {variantCount > 1 && <Meta label="Вариантов" value={String(variantCount)} />}
        {homework.lesson?.id ? (
          <div className="flex items-center gap-1.5">
            <dt className="text-subtle">Урок:</dt>
            <dd>
              <Link
                to={`/lesson-schedule/lessons/${homework.lesson.id}`}
                className="font-medium text-link hover:underline"
              >
                {homework.lesson.lessonDate
                  ? new Date(homework.lesson.lessonDate).toLocaleDateString('ru-RU', {
                      weekday: 'short', day: 'numeric', month: 'long',
                    })
                  : 'Открыть урок'}
              </Link>
            </dd>
          </div>
        ) : null}
        <Meta
          label="Прогресс"
          value={
            homework.status === 'DRAFT'
              ? '—'
              : `${homework.progress?.submitted ?? 0} / ${homework.progress?.total ?? 0}`
          }
        />
      </dl>

      {/* Описание — поле с формулами: модель пишет в него $…$ по прямой инструкции
          промпта (HomeworkAiPrompts), да и учитель может набрать формулу руками.
          Сырым текстом ученик увидел бы \frac вместо дроби. */}
      {homework.description ? (
        <RichText text={homework.description} embeds={homework.embeds} className="text-sm leading-relaxed text-ink"
          textClassName="block break-words text-sm leading-relaxed text-ink" />
      ) : null}

      {materials.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-13 text-subtle">Материалы:</span>
          {materials.map((material) => (
            <span
              key={material.id}
              className="inline-flex items-center gap-1.5 rounded bg-neutral-bg px-2 py-1 text-11 text-neutral-fg"
            >
              <Paperclip className="size-3" aria-hidden />
              {material.fileName ?? material.url}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Meta({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-1.5">
      <dt className="text-subtle">{label}:</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}

function RosterTable({
  students,
  loading,
  error,
  onRetry,
  canOpen,
  onOpen,
  variantColumns = false,
  assignments,
  onChangeVariant,
}: {
  students: RosterEntry[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  canOpen: boolean;
  onOpen: (student: RosterEntry) => void;
  /** Тест: колонки «Вариант» и «Попытка» — статус попытки отдельно от статуса сдачи. */
  variantColumns?: boolean;
  assignments?: Map<number | undefined, VariantAssignment>;
  onChangeVariant?: (student: RosterEntry) => void;
}) {
  if (loading) return <div className="card px-4 sm:px-6"><LoadingBlock label="Загрузка учеников…" /></div>;
  if (error) {
    return (
      <div className="card px-4 sm:px-6">
        <ErrorBlock message="Не удалось загрузить список учеников" onRetry={onRetry} />
      </div>
    );
  }
  if (students.length === 0) {
    return (
      <div className="card px-4 sm:px-6">
        <EmptyBlock title="Нет учеников" description="Под выбранный фильтр не подходит ни один ученик." />
      </div>
    );
  }

  return (
    <div className="card overflow-hidden p-0">
      <table className="w-full border-collapse">
        <thead className="border-b border-line bg-canvas">
          <tr>
            <th scope="col" className="px-5 py-3 text-left text-10 font-medium uppercase tracking-wide text-subtle">Ученик</th>
            {variantColumns && <th scope="col" className="w-32 px-5 py-3 text-left text-10 font-medium uppercase tracking-wide text-subtle">Вариант</th>}
            {variantColumns && <th scope="col" className="w-32 px-5 py-3 text-left text-10 font-medium uppercase tracking-wide text-subtle">Попытка</th>}
            <th scope="col" className="w-40 px-5 py-3 text-left text-10 font-medium uppercase tracking-wide text-subtle">Сдача</th>
            <th scope="col" className="w-48 px-5 py-3 text-left text-10 font-medium uppercase tracking-wide text-subtle">Время</th>
            {onChangeVariant && <th scope="col" className="w-36 px-5 py-3"><span className="sr-only">Действия</span></th>}
          </tr>
        </thead>
        <tbody>
          {students.map((student) => {
            const status = student.status ?? 'NOT_SUBMITTED';
            // Открывается любой получатель, а не только сдавший: на карточке работы
            // теперь стоит и оценка, а её ставят в том числе за несданное.
            const clickable = canOpen;
            return (
              <tr
                key={student.studentProfileId}
                onClick={clickable ? () => onOpen(student) : undefined}
                onKeyDown={
                  clickable
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpen(student);
                        }
                      }
                    : undefined
                }
                tabIndex={clickable ? 0 : undefined}
                role={clickable ? 'button' : undefined}
                aria-label={clickable ? `Открыть работу: ${student.fullName ?? ''}` : undefined}
                className={cx(
                  'border-b border-line last:border-b-0 transition',
                  clickable
                    ? 'cursor-pointer hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400/50'
                    : 'cursor-default',
                )}
              >
                <td className="px-5 py-3 text-sm font-medium text-ink">
                  {student.fullName}
                  {/* Повторная отправка — факт, который меняет смысл «Отправлено» (§7). */}
                  {student.resubmitted && (
                    <span className="ml-2 rounded bg-neutral-bg px-1.5 py-0.5 text-10 text-neutral-fg">
                      повторно
                    </span>
                  )}
                </td>
                {variantColumns && (() => {
                  const assignment = assignments?.get(student.studentProfileId);
                  const position = student.variantNumber ?? assignment?.variantPosition;
                  const state = attemptState({
                    startedAt: student.variantStartedAt ?? assignment?.startedAt,
                    submissionStatus: status,
                  });
                  return <>
                    <td className="px-5 py-3 text-13 text-ink">
                      {position != null ? variantLabel(position) : <span className="text-subtle">Не назначен</span>}
                      {assignment?.source === 'MANUAL' && <span className="ml-1.5 text-10 text-subtle">вручную</span>}
                    </td>
                    <td className="px-5 py-3 text-13 text-muted">
                      {ATTEMPT_STATE_LABELS[state]}
                      {(assignment?.resetCount ?? 0) > 0 && <span className="ml-1.5 text-10 text-subtle">сброс ×{assignment?.resetCount}</span>}
                    </td>
                  </>;
                })()}
                <td className="px-5 py-3">
                  <span className={cx('inline-flex items-center rounded px-2 py-0.5 text-11 font-medium', SUBMISSION_STATUS_TONES[status])}>
                    {SUBMISSION_STATUS_LABELS[status]}
                  </span>
                </td>
                <td className="px-5 py-3 text-13 text-muted">
                  {student.lastSubmittedAt ? formatDateTime(student.lastSubmittedAt) : '—'}
                </td>
                {onChangeVariant && (
                  <td className="px-5 py-3 text-right">
                    {student.active !== false && (
                      <Button size="sm" variant="secondary"
                        onClick={(event) => { event.stopPropagation(); onChangeVariant(student); }}
                        onKeyDown={(event) => event.stopPropagation()}>
                        Сменить вариант
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
