import { PageHeader } from '@/components/ui/PageHeader';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { NoticeBar } from '@/components/ui/NoticeBar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useHomeworkQuestions, useSaveHomeworkQuestions } from '@/hooks/queries';
import {
  useCreateVariant,
  useDeleteVariant,
  useSaveVariantQuestions,
  useSetQuestionDifficulty,
  useTestVariants,
  useVariantQuestions,
  variantKeys,
} from '@/hooks/testVariantQueries';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';
import { embedErrorOf } from '@/lib/contentEmbeds';
import { cx } from '@/lib/format';
import { withHomeworkReturnTo } from '@/lib/homeworkListNavigation';
import { homeworkApi } from '@/lib/homeworkApi';
import type { HomeworkQuestion } from '@/lib/homeworkAiApi';
import {
  MAX_VARIANTS,
  variantErrorMessage,
  variantLabel,
  variantSummary,
  variantWarningText,
} from '@/lib/testVariantsModel';
import type { TestVariant } from '@/lib/testVariantsApi';
import { QuestionCard } from '@/components/homework/QuestionCard';
import { TestTemplateActions } from './TestTemplateActions';
import { DifficultyAnalysisModal } from './variants/DifficultyAnalysisModal';
import { RegenerateQuestionModal } from './variants/RegenerateQuestionModal';
import { HomeworkAiGenerateModal } from './HomeworkAiGenerateModal';
import {
  emptyQuestion,
  move,
  toDraft,
  toRequest,
  validateQuestions,
  withDifficulty,
  type QuestionDraft,
} from './homeworkQuestionsModel';

/** Черновик одного варианта: правки живут здесь, пока учитель переключает вкладки. */
interface VariantDraft {
  questions: QuestionDraft[];
  dirty: boolean;
  /** Ревизия, с которой начаты правки, — уходит `expectedRevision`. */
  revision: number | null;
  /** Сервер ответил, что вариант изменили в другом окне. */
  conflict: boolean;
}

/** Ключ черновика нетестового задания: у него нет вариантов, а набор один. */
const LEGACY = 0;

/**
 * Вопросы домашнего задания (ТЗ HOMEWORK-BE-006 §6) и варианты теста (TEST-GEN-002).
 *
 * <p>Отдельная страница, а не блок в карточке: десять вопросов с вариантами и формулами —
 * это экран, а карточка задания и без того плотная.
 *
 * <p><b>Варианты — вкладки одного экрана.</b> При одном варианте экран прежний, без вкладок
 * и лишних шагов. При нескольких правки каждой вкладки держатся в форме при переключении, а
 * «Сохранить» отправляет все изменённые варианты, каждый — со своей ревизией: ответ «вариант
 * изменили в другом окне» не перезаписывает чужую правку и не теряет свою.
 *
 * <p><b>Заморозка — по варианту.</b> Открытый учениками вариант не правится, остальные —
 * да; уровень сложности меняется и у замороженного, отдельной командой: в проверке и
 * баллах он не участвует.
 */
export function HomeworkQuestionsPage() {
  const { homeworkId } = useParams<{ homeworkId: string }>();
  const id = Number(homeworkId);
  const valid = Number.isFinite(id) && id > 0;
  const navigate = useNavigate();
  const cardUrl = withHomeworkReturnTo(`/homework/${id}`, useLocation().search);
  const toast = useToast();
  const queryClient = useQueryClient();

  useDocumentTitle('Вопросы задания');

  const homeworkQuery = useQuery({
    queryKey: ['homework', 'card', id],
    queryFn: ({ signal }) => homeworkApi.card(id, signal),
    enabled: valid,
  });
  const homework = homeworkQuery.data;
  const isTest = homework?.answerFormat === 'TEST';

  const variantsQuery = useTestVariants(homework && isTest ? id : null);
  const variants = useMemo(
    () => [...(variantsQuery.data?.variants ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    [variantsQuery.data?.variants],
  );
  const [activeId, setActiveId] = useState<number | null>(null);
  useEffect(() => {
    if (variants.length === 0) return;
    if (activeId == null || !variants.some((variant) => variant.id === activeId)) setActiveId(variants[0].id ?? null);
  }, [variants, activeId]);
  const activeVariant = variants.find((variant) => variant.id === activeId);

  // У нового теста вариантов ещё нет: №1 сервер заводит при первой записи вопросов. До неё
  // экран работает по адресу задания (без варианта), после сохранения переходит на варианты.
  const firstVariantPending = isTest && variantsQuery.isSuccess && variants.length === 0;
  const byVariant = isTest && !firstVariantPending;
  const variantQuestions = useVariantQuestions(id, byVariant ? activeId : null);
  const legacyQuestions = useHomeworkQuestions(homework && !byVariant && (!isTest || firstVariantPending) ? id : null);
  const questionsQuery = byVariant ? variantQuestions : legacyQuestions;
  const currentKey = byVariant ? activeId : homework && (!isTest || firstVariantPending) ? LEGACY : null;

  const saveVariant = useSaveVariantQuestions(id);
  const saveLegacy = useSaveHomeworkQuestions(id);
  const createVariant = useCreateVariant(id);
  const deleteVariant = useDeleteVariant(id);
  const setDifficulty = useSetQuestionDifficulty(id);

  const [drafts, setDrafts] = useState<Record<number, VariantDraft>>({});
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState<TestVariant | null>(null);
  const [analysis, setAnalysis] = useState<{ variantId?: number; questionIds?: number[] } | null>(null);
  const [regenerating, setRegenerating] = useState<number | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  // Загрузка вставки в текст вопроса: пока она идёт, маркера в тексте ещё нет.
  const [uploading, setUploading] = useState(0);
  const [rejected, setRejected] = useState<{ field: string; id: string | null } | null>(null);

  // Пришедший с сервера набор становится черновиком, если поверх него ещё не правили.
  useEffect(() => {
    if (currentKey == null || !questionsQuery.data) return;
    const data = questionsQuery.data as HomeworkQuestion[];
    setDrafts((prev) => {
      if (prev[currentKey]?.dirty) return prev;
      return {
        ...prev,
        [currentKey]: {
          questions: data.map(toDraft),
          dirty: false,
          revision: activeVariant?.revision ?? null,
          conflict: false,
        },
      };
    });
    // Ревизия берётся на момент загрузки набора, а не при каждом обновлении сводки.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionsQuery.data, currentKey]);

  const draft = currentKey != null ? drafts[currentKey] : undefined;
  const questions = useMemo(() => draft?.questions ?? [], [draft?.questions]);
  const statusLocked = homework?.status === 'COMPLETED' || homework?.status === 'CANCELLED';
  const legacyFrozen = !isTest && homework?.hasAnswers === true;
  const variantLocked = isTest && activeVariant?.locked === true;
  const readOnly = statusLocked || legacyFrozen || variantLocked;
  const canManageVariants = isTest && homework?.status === 'DRAFT';

  const dirtyKeys = Object.entries(drafts).filter(([, value]) => value.dirty).map(([key]) => Number(key));
  const anyDirty = dirtyKeys.length > 0;
  const problemsByKey = useMemo(() => {
    const map = new Map<number, Map<number, string[]>>();
    for (const [key, value] of Object.entries(drafts)) map.set(Number(key), validateQuestions(value.questions));
    return map;
  }, [drafts]);
  const problems = (currentKey != null ? problemsByKey.get(currentKey) : undefined) ?? new Map<number, string[]>();
  const invalidDirty = dirtyKeys.some((key) => (problemsByKey.get(key)?.size ?? 0) > 0);
  const canSave = anyDirty && !invalidDirty && uploading === 0 && !saving;

  // Уход со страницы с несохранёнными правками любого варианта.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    anyDirty && !saving && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!anyDirty) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [anyDirty]);

  function update(next: QuestionDraft[]) {
    if (currentKey == null) return;
    setDrafts((prev) => ({
      ...prev,
      [currentKey]: { ...(prev[currentKey] ?? { revision: null, conflict: false }), questions: next, dirty: true },
    }));
    setRejected(null);
  }

  async function onSave() {
    setSaving(true);
    const saved = new Map<number, HomeworkQuestion[]>();
    for (const key of dirtyKeys) {
      const value = drafts[key];
      try {
        const body = toRequest(value.questions);
        const response = byVariant
          ? await saveVariant.mutateAsync({ variantId: key, body: { ...body, expectedRevision: value.revision ?? undefined } })
          : await saveLegacy.mutateAsync(body);
        saved.set(key, response);
      } catch (error) {
        const label = byVariant ? variantLabel(variants.find((v) => v.id === key)?.position) : 'Вопросы';
        if (error instanceof ApiError && error.code === 'HOMEWORK_VARIANT_REVISION_CHANGED') {
          setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], conflict: true } }));
        }
        if (error instanceof ApiError && error.code === 'HOMEWORK_QUESTIONS_LOCKED') void variantsQuery.refetch();
        if (key === currentKey) setRejected(embedErrorOf(error));
        toast.error(`${label}: ${variantErrorMessage(error, 'не удалось сохранить')}`);
      }
    }
    // Ревизии берём из свежей сводки: следующий «Сохранить» обязан опираться на них.
    const fresh = isTest && saved.size > 0 ? (await variantsQuery.refetch()).data?.variants ?? [] : [];
    setDrafts((prev) => {
      const next = { ...prev };
      for (const [key, response] of saved) {
        next[key] = {
          questions: response.map(toDraft),
          dirty: false,
          revision: fresh.find((variant) => variant.id === key)?.revision ?? null,
          conflict: false,
        };
      }
      return next;
    });
    setSaving(false);
    if (saved.size > 0 && saved.size === dirtyKeys.length) {
      toast.success(saved.size > 1 ? `Сохранено вариантов: ${saved.size}` : 'Вопросы сохранены');
    }
  }

  /** Конфликт: взять актуальную версию варианта, отбросив свои правки. */
  function reloadServerVersion(key: number) {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    void queryClient.invalidateQueries({ queryKey: variantKeys.variantQuestions(id, key) });
    void variantsQuery.refetch();
  }

  /** Конфликт: оставить свои правки и сохранить их поверх — осознанно, с новой ревизией. */
  async function keepMine(key: number) {
    const fresh = (await variantsQuery.refetch()).data?.variants ?? [];
    const revision = fresh.find((variant) => variant.id === key)?.revision ?? null;
    setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], revision, conflict: false } }));
  }

  const onDifficulty = useCallback((index: number, difficulty: QuestionDraft['difficulty']) => {
    const question = questions[index];
    if (!readOnly) {
      update(questions.map((q, i) => (i === index ? withDifficulty(q, difficulty) : q)));
      return;
    }
    // Вариант закрыт для правки — уровень меняется своей командой и сразу.
    if (question.id == null || currentKey == null) return;
    setDifficulty.mutate({ questionId: question.id, difficulty }, {
      onSuccess: (view) => setDrafts((prev) => ({
        ...prev,
        [currentKey]: {
          ...prev[currentKey],
          questions: prev[currentKey].questions.map((q) => (q.id === question.id
            ? { ...q, difficulty: view.difficulty ?? null, difficultySource: view.difficultySource ?? null }
            : q)),
        },
      })),
      onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Не удалось изменить уровень'),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, readOnly, currentKey]);

  function requireSaved(action: string): boolean {
    if (draft?.dirty) {
      toast.error(`Сначала сохраните правки варианта — ${action} работает с сохранённым набором`);
      return false;
    }
    return true;
  }

  function addVariant(copyFromVariantId?: number, shuffleQuestions?: boolean) {
    createVariant.mutate({ copyFromVariantId, shuffleQuestions }, {
      onSuccess: (view) => {
        const known = new Set(variants.map((variant) => variant.id));
        const created = (view.variants ?? []).find((variant) => !known.has(variant.id));
        if (created?.id != null) setActiveId(created.id);
        toast.success(`${variantLabel(created?.position)} добавлен`);
      },
      onError: (error) => toast.error(variantErrorMessage(error, 'Не удалось добавить вариант')),
    });
  }

  function confirmDelete() {
    if (deleting?.id == null) return;
    const removedId = deleting.id;
    deleteVariant.mutate(removedId, {
      onSuccess: () => {
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[removedId];
          return next;
        });
        setDeleting(null);
        setActiveId(null);
        toast.success(`${variantLabel(deleting.position)} удалён`);
      },
      onError: (error) => {
        setDeleting(null);
        toast.error(variantErrorMessage(error, 'Не удалось удалить вариант'));
      },
    });
  }

  function leave() {
    if (anyDirty) {
      setLeaving(true);
      return;
    }
    navigate(cardUrl);
  }

  const multi = variants.length > 1;
  const warning = variantWarningText(variantsQuery.data?.warnings);
  const loading = homeworkQuery.isPending || (isTest && (variantsQuery.isPending || ((activeId != null || firstVariantPending) && !draft && questionsQuery.isPending)));
  const failed = homeworkQuery.isError || (isTest && variantsQuery.isError) || (!draft && questionsQuery.isError);
  const regenerateTarget = regenerating != null ? questions[regenerating] : undefined;

  return (
    <div className="page-stack max-w-4xl">
      <PageHeader title="Вопросы задания" description={homework?.title}
        back={{ onClick: leave, label: 'К заданию', disabled: saving }}
        actions={<>
        {isTest && !anyDirty && draft && (!multi || activeId != null) &&
          <TestTemplateActions homeworkId={id} variantId={multi ? activeId : undefined}
            subjectId={homework?.subjectId} homeworkTitle={homework?.title ?? 'Тест'}
            questionCount={questions.length} canApply={!readOnly}
            onApplied={() => { void questionsQuery.refetch(); void variantsQuery.refetch(); }} />}
        {!statusLocked && (anyDirty || !readOnly) && (
          <Button onClick={() => void onSave()} disabled={!canSave} loading={saving}>
            {dirtyKeys.length > 1 ? `Сохранить · ${dirtyKeys.length}` : 'Сохранить'}
          </Button>
        )}
        </>} />

      {isTest && variants.length > 0 && (
        <VariantBar
          variants={variants}
          activeId={activeId}
          drafts={drafts}
          problemsByKey={problemsByKey}
          canManage={canManageVariants}
          busy={createVariant.isPending || deleteVariant.isPending}
          sourceDirty={draft?.dirty === true}
          onSelect={setActiveId}
          onAdd={addVariant}
          onDelete={setDeleting}
        />
      )}

      {isTest && multi && warning && <NoticeBar tone="soft">{warning}</NoticeBar>}

      {/* Выключенные кнопки без объяснения читаются как поломка. */}
      {legacyFrozen && (
        <NoticeBar tone="soft">
          По заданию уже есть ответы учеников — вопросы менять нельзя. Иначе ученик отвечал
          бы на один вопрос, а проверялся по другому.
        </NoticeBar>
      )}
      {variantLocked && !statusLocked && (
        <NoticeBar tone="soft">
          {multi ? `${variantLabel(activeVariant?.position)} уже открыли ученики` : 'Тест уже открыли ученики'} — вопросы,
          ответы и баллы не меняются: иначе ученик отвечал бы на один текст, а проверялся по другому.
          Уровень сложности менять можно.
          {multi && ' Остальные варианты правятся, пока их не открыли.'}
        </NoticeBar>
      )}
      {statusLocked && (
        <NoticeBar tone="soft">
          Завершённое и отменённое задание не редактируется.
        </NoticeBar>
      )}
      {homework?.status === 'PUBLISHED' && isTest && !variantLocked && (
        <NoticeBar tone="soft">
          Тест опубликован. Начатые и завершённые попытки сохраняют свои вопросы, ключи и баллы;
          правка дойдёт только до тех, кто ещё не открыл вариант.
        </NoticeBar>
      )}

      {draft?.conflict && currentKey != null && (
        <NoticeBar tone="soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-13 text-ink">
              {variantLabel(activeVariant?.position)} изменили в другом окне. Ваши правки в форме — сверьте их
              с актуальной версией.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => reloadServerVersion(currentKey)}>
                Показать актуальную версию
              </Button>
              <Button size="sm" onClick={() => void keepMine(currentKey)}>Сохранить мои поверх</Button>
            </div>
          </div>
        </NoticeBar>
      )}

      {byVariant && draft && questions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-13 text-muted">
            {activeVariant ? variantSummary(activeVariant) : null}
            {draft.dirty && <span className="text-subtle"> · по сохранённому</span>}
          </p>
          <Button variant="secondary" size="sm" icon={<Sparkles className="size-4" />}
            disabled={statusLocked}
            onClick={() => { if (requireSaved('анализ') && activeId != null) setAnalysis({ variantId: activeId }); }}>
            Определить сложность ИИ
          </Button>
        </div>
      )}

      {loading ? (
        <div className="card px-4 sm:px-6">
          <LoadingBlock label="Загрузка вопросов…" />
        </div>
      ) : failed ? (
        <div className="card px-4 sm:px-6">
          <ErrorBlock
            message="Не удалось загрузить вопросы"
            onRetry={() => { void homeworkQuery.refetch(); void variantsQuery.refetch(); void questionsQuery.refetch(); }}
          />
        </div>
      ) : questions.length === 0 ? (
        <div className="card px-4 sm:px-6">
          <EmptyBlock
            title={multi ? `В варианте ${activeVariant?.position ?? ''} пока нет вопросов` : 'Вопросов пока нет'}
            description={
              readOnly
                ? 'У задания нет вопросов — оно проверяется текстом и вложениями.'
                : 'Добавьте вопросы сами или вернитесь в задание и сгенерируйте тест по материалам урока.'
            }
            action={
              readOnly ? undefined : (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => update([...questions, emptyQuestion()])}>
                    Добавить вопрос
                  </Button>
                  {isTest && homework?.lesson?.id != null && (activeVariant?.id != null || firstVariantPending) && (
                    <Button size="sm" variant="secondary" icon={<Sparkles className="size-4" />} onClick={() => setGenerateOpen(true)}>
                      {multi ? 'Сгенерировать вариант ИИ' : 'Сгенерировать ИИ'}
                    </Button>
                  )}
                </div>
              )
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {questions.map((question, index) => (
            <QuestionCard
              key={question.localId}
              question={question}
              profile={homework?.formulaProfile ?? 'GENERAL'}
              index={index}
              total={questions.length}
              readOnly={readOnly}
              messages={problems.get(index) ?? []}
              onChange={(next) => update(questions.map((q, i) => (i === index ? next : q)))}
              onRemove={() => update(questions.filter((_, i) => i !== index))}
              onMove={(delta) => update(move(questions, index, delta))}
              onRegenerate={isTest && question.id != null
                ? () => { if (requireSaved('замена вопроса')) setRegenerating(index); }
                : undefined}
              onImageBusyChange={(busy) => setUploading((count) => Math.max(0, count + (busy ? 1 : -1)))}
              invalidEmbedId={rejected?.field === `questions[${index}].text` ? rejected.id : null}
              onDifficultyChange={isTest ? (difficulty) => onDifficulty(index, difficulty) : undefined}
              difficultyLocked={statusLocked || setDifficulty.isPending}
              onAnalyzeDifficulty={isTest && question.id != null
                ? () => { if (requireSaved('анализ')) setAnalysis({ questionIds: [question.id!] }); }
                : undefined}
            />
          ))}
        </div>
      )}

      {!readOnly && questions.length > 0 && (
        <div>
          <Button
            variant="secondary"
            onClick={() => update([...questions, emptyQuestion()])}
          >
            <Plus className="size-4" aria-hidden />
            Добавить вопрос
          </Button>
        </div>
      )}

      {homework && (activeVariant?.id != null || firstVariantPending) && (
        <HomeworkAiGenerateModal
          open={generateOpen}
          onClose={() => { setGenerateOpen(false); void questionsQuery.refetch(); void variantsQuery.refetch(); }}
          homeworkId={id}
          lessonId={homework.lesson?.id ?? null}
          kind="TEST"
          variant={multi && activeVariant?.id != null ? { id: activeVariant.id, position: activeVariant.position ?? 1 } : undefined}
          onWriteManually={() => setGenerateOpen(false)}
          // Решение «заменить / оставить» принимается на карточке, где виден результат целиком.
          onAwaitingDecision={() => navigate(cardUrl)}
        />
      )}

      {analysis && (
        <DifficultyAnalysisModal homeworkId={id} scope={analysis} questions={questions}
          onClose={() => setAnalysis(null)}
          onApplied={() => { void questionsQuery.refetch(); void variantsQuery.refetch(); }} />
      )}

      {regenerateTarget && regenerating != null && (
        <RegenerateQuestionModal homeworkId={id} question={regenerateTarget} index={regenerating}
          onClose={() => setRegenerating(null)}
          onReplaced={() => { void questionsQuery.refetch(); void variantsQuery.refetch(); }} />
      )}

      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteVariant.isPending}
        danger
        title={`Удалить ${variantLabel(deleting?.position).toLowerCase()}?`}
        confirmLabel="Удалить вариант"
        message={`Вопросы варианта (${deleting?.questionCount ?? 0}) будут удалены${drafts[deleting?.id ?? -1]?.dirty ? ' вместе с несохранёнными правками' : ''}. Ученики, которым он был назначен, останутся без варианта — проверьте распределение перед публикацией. Номера других вариантов не изменятся.`}
      />

      <ConfirmDialog
        open={leaving || blocker.state === 'blocked'}
        onClose={() => {
          setLeaving(false);
          if (blocker.state === 'blocked') blocker.reset();
        }}
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed();
          else navigate(cardUrl);
        }}
        title="Уйти без сохранения?"
        confirmLabel="Уйти"
        danger
        message={dirtyKeys.length > 1
          ? `Правки ${dirtyKeys.length} вариантов не сохранены и будут потеряны.`
          : 'Правки вопросов не сохранены и будут потеряны.'}
      />

    </div>
  );
}

/**
 * Вкладки вариантов и управление ими. При одном варианте вкладок нет — только кнопка
 * «Добавить вариант» у черновика: прежний сценарий без обязательных шагов.
 */
function VariantBar({
  variants,
  activeId,
  drafts,
  problemsByKey,
  canManage,
  busy,
  sourceDirty,
  onSelect,
  onAdd,
  onDelete,
}: {
  variants: TestVariant[];
  activeId: number | null;
  drafts: Record<number, VariantDraft>;
  problemsByKey: Map<number, Map<number, string[]>>;
  canManage: boolean;
  busy: boolean;
  sourceDirty: boolean;
  onSelect: (variantId: number) => void;
  onAdd: (copyFromVariantId?: number, shuffle?: boolean) => void;
  onDelete: (variant: TestVariant) => void;
}) {
  const active = variants.find((variant) => variant.id === activeId);
  const canAdd = canManage && variants.length < MAX_VARIANTS;
  const addMenu = canAdd ? (
    <ActionMenu label="Добавить вариант" triggerLabel="+ Добавить вариант" items={[
      { label: 'Пустой вариант', onSelect: () => onAdd(), disabled: busy },
      {
        label: `Копия: ${variantLabel(active?.position).toLowerCase()}`,
        description: sourceDirty ? 'Сначала сохраните правки — копируется сохранённое' : 'Те же вопросы и ключи',
        onSelect: () => onAdd(active?.id),
        disabled: busy || sourceDirty || active?.id == null,
      },
      {
        label: 'Копия с другим порядком вопросов',
        description: sourceDirty ? 'Сначала сохраните правки' : 'Те же вопросы, перемешанные',
        onSelect: () => onAdd(active?.id, true),
        disabled: busy || sourceDirty || active?.id == null,
      },
    ]} />
  ) : null;

  if (variants.length <= 1) {
    return addMenu ? <div className="flex justify-end">{addMenu}</div> : null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Варианты теста" className="flex flex-wrap gap-1 rounded-xl bg-neutral-bg p-1">
          {variants.map((variant) => {
            const selected = variant.id === activeId;
            const draft = variant.id != null ? drafts[variant.id] : undefined;
            const invalid = variant.id != null && (problemsByKey.get(variant.id)?.size ?? 0) > 0 && draft?.dirty;
            return (
              <button key={variant.id} type="button" role="tab" aria-selected={selected}
                onClick={() => variant.id != null && onSelect(variant.id)}
                className={cx(
                  'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-13 font-medium transition',
                  selected ? 'bg-surface text-ink shadow-popover' : 'text-muted hover:text-ink',
                )}>
                {variantLabel(variant.position)}
                <span className="text-subtle">· {variant.questionCount ?? 0}</span>
                {draft?.dirty && (
                  <span className={cx('size-1.5 rounded-full', invalid ? 'bg-red-500' : 'bg-brand-500')}
                    aria-label={invalid ? 'есть ошибки' : 'есть несохранённые правки'} />
                )}
              </button>
            );
          })}
        </div>
        {addMenu}
        {canManage && active && (
          <Button variant="secondary" size="sm" icon={<Trash2 className="size-4" />}
            disabled={busy || active.locked === true} onClick={() => onDelete(active)}>
            Удалить вариант
          </Button>
        )}
      </div>
      <VariantSummaryTable variants={variants} />
    </div>
  );
}

/** Сводка вариантов рядом: число вопросов, состав по сложности и максимум каждого. */
function VariantSummaryTable({ variants }: { variants: TestVariant[] }) {
  const hasUndefined = variants.some((variant) => (variant.difficulty?.undefined ?? 0) > 0);
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full border-collapse text-13">
        <thead className="border-b border-line bg-canvas text-left text-10 uppercase tracking-wide text-subtle">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Вариант</th>
            <th scope="col" className="px-4 py-2 font-medium">Вопросов</th>
            <th scope="col" className="px-4 py-2 font-medium">Лёгких</th>
            <th scope="col" className="px-4 py-2 font-medium">Средних</th>
            <th scope="col" className="px-4 py-2 font-medium">Сложных</th>
            {hasUndefined && <th scope="col" className="px-4 py-2 font-medium">Не определено</th>}
            <th scope="col" className="px-4 py-2 font-medium">Макс. балл</th>
            <th scope="col" className="px-4 py-2 font-medium">Ученики</th>
          </tr>
        </thead>
        <tbody>
          {variants.map((variant) => (
            <tr key={variant.id} className="border-b border-line last:border-b-0">
              <td className="px-4 py-2 font-medium text-ink">
                {variant.position}
                {variant.locked && <span className="ml-1.5 text-11 text-subtle">открыт</span>}
              </td>
              <td className="px-4 py-2">{variant.questionCount ?? 0}</td>
              <td className="px-4 py-2">{variant.difficulty?.easy ?? 0}</td>
              <td className="px-4 py-2">{variant.difficulty?.medium ?? 0}</td>
              <td className="px-4 py-2">{variant.difficulty?.hard ?? 0}</td>
              {hasUndefined && <td className="px-4 py-2">{variant.difficulty?.undefined ?? 0}</td>}
              <td className="px-4 py-2">{variant.maxScore ?? 0}</td>
              <td className="px-4 py-2 text-muted">{variant.assignedCount ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
