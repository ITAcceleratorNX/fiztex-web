import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { AiJobProgress } from '@/components/ui/AiJobProgress';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { EmptyBlock, LoadingBlock } from '@/components/ui/StateBlock';
import {
  useHomeworkAiJob,
  useHomeworkAiQuota,
  useLesson,
  useLessonMaterials,
  useStartHomeworkAiGeneration,
} from '@/hooks/queries';
import {
  MAX_GENERATED_QUESTIONS,
  MAX_VARIANTS,
  compositionTotal,
  hasErrors,
  validateComposition,
  variantLabel,
} from '@/lib/testVariantsModel';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';
import { pluralRu } from '@/lib/format';

export type GenerateKind = 'MATERIAL' | 'TEST';

/**
 * Генерация содержимого задания моделью (ТЗ HOMEWORK-BE-006 §5, §6).
 *
 * <p><b>Окно не держит задачу.</b> Она живёт строкой в базе, поэтому закрыть его можно
 * в любой момент: учитель уходит на урок, возвращается — результат уже в задании.
 * Модальность здесь про фокус, а не про то, что процесс нельзя оставить.
 *
 * <p><b>Ключ идемпотентности генерируется один раз на открытие.</b> Повторное нажатие
 * «Сгенерировать» на плохой сети не должно стать вторым платным вызовом модели.
 *
 * <p><b>Если учитель правил задание,</b> результат не заменит его работу сам: бэкенд
 * вернёт задачу с `awaitingDecision`: учитель выбирает добавление, замену или отказ.
 */
export function HomeworkAiGenerateModal({
  open,
  onClose,
  homeworkId,
  lessonId,
  kind,
  onWriteManually,
  onAwaitingDecision,
  variant,
}: {
  open: boolean;
  onClose: () => void;
  homeworkId: number;
  lessonId: number | null;
  kind: GenerateKind;
  /** «Написать самому» — всегда доступный выход, если модель не справилась. */
  onWriteManually: () => void;
  /**
   * Результат готов, но не применён: учитель правил задание. Окно уступает место
   * экрану сравнения — решение принимают, увидев оба варианта, а не вслепую.
   */
  onAwaitingDecision: () => void;
  /**
   * Генерация в один вариант многовариантного теста (TEST-GEN-002): «повторить проблемный
   * вариант». Без него — тест целиком, в 1–4 варианта с одинаковым составом.
   */
  variant?: { id: number; position: number };
}) {
  const toast = useToast();
  const quotaQuery = useHomeworkAiQuota(open);
  const materialsQuery = useLessonMaterials(open ? lessonId : null);
  const start = useStartHomeworkAiGeneration(homeworkId);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [teacherPrompt, setTeacherPrompt] = useState('');
  const lessonQuery = useLesson(open && kind === 'TEST' ? lessonId : null);
  const [topic, setTopic] = useState('');
  // Состав по сложности — на каждый вариант (ТЗ: 5/3/4 = 12 вопросов в каждом).
  const [easy, setEasy] = useState(4);
  const [medium, setMedium] = useState(4);
  const [hard, setHard] = useState(2);
  const [openQuestionCount, setOpenQuestionCount] = useState(2);
  const [variantCount, setVariantCount] = useState(1);
  const [touched, setTouched] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string>('');
  const handledJob = useRef<number | null>(null);

  const { data: job } = useHomeworkAiJob(open ? jobId : null);
  const materials = useMemo(() => materialsQuery.data ?? [], [materialsQuery.data]);
  const quota = quotaQuery.data;
  // Между «задача создана» и первым ответом опроса данных о ней ещё нет. Без этой
  // подстановки окно в эту паузу пустеет до одной кнопки «Закрыть» — учитель видит
  // не ожидание, а поломку. Состояние честное: задача действительно уже стоит в
  // очереди, просто мы ещё не спросили о ней.
  const shown = job ?? (jobId != null ? { id: jobId, homeworkId, kind, status: 'PENDING' as const } : undefined);
  const running = shown?.status === 'PENDING' || shown?.status === 'RUNNING';
  const exhausted = (quota?.remaining ?? 1) <= 0;

  // Материалы урока предлагаются все: учитель приложил их именно затем, чтобы по ним
  // и генерировали, а снятие галочки — исключение, а не норма.
  useEffect(() => {
    if (!open) return;
    setSelected(new Set(materials.map((m) => m.id).filter((id): id is number => id != null)));
  }, [open, materials]);

  useEffect(() => {
    if (!open) return;
    setTeacherPrompt('');
    setEasy(4);
    setMedium(4);
    setHard(2);
    setOpenQuestionCount(2);
    setVariantCount(1);
    setTouched(false);
    setJobId(null);
    setError(null);
    handledJob.current = null;
    idempotencyKey.current = crypto.randomUUID();
  }, [open, kind]);

  // Тема предзаполняется темой урока; учитель её уточняет, а не набирает с нуля.
  const lessonTopic = lessonQuery.data?.topic ?? '';
  useEffect(() => {
    if (open && kind === 'TEST') setTopic(lessonTopic);
  }, [open, kind, lessonTopic]);

  const composition = { easy, medium, hard, open: openQuestionCount, variants: variant ? 1 : variantCount };
  const compositionErrors = kind === 'TEST' ? validateComposition(composition) : {};
  const total = compositionTotal(composition);
  const blocked = kind === 'TEST' && hasErrors(compositionErrors);

  // Готовую задачу разбираем один раз: опрос продолжает возвращать её же.
  useEffect(() => {
    if (!job || job.id == null || handledJob.current === job.id) return;
    if (job.status !== 'DONE') return;
    handledJob.current = job.id;
    if (job.applied) {
      toast.success(job.warningMessage ? `Готово. ${job.warningMessage}` : 'Готово');
      onClose();
      return;
    }
    // Результат ждёт решения. Принимать его здесь нельзя: выбор между своим текстом и
    // машинным делается по прочитанному, а это окно показать оба варианта не может.
    if (job.awaitingDecision) onAwaitingDecision();
  }, [job, toast, onClose, onAwaitingDecision]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setTouched(true);
    if (blocked) return;
    try {
      const created = await start.mutateAsync({
        key: idempotencyKey.current,
        input: {
          kind,
          materialIds: [...selected],
          teacherPrompt: teacherPrompt.trim() || undefined,
          ...(kind === 'TEST'
            ? {
                difficultyMix: { easy, medium, hard },
                questionCount: total,
                openQuestionCount,
                topic: topic.trim() || undefined,
                ...(variant ? { variantId: variant.id } : { variantCount }),
              }
            : {}),
        },
      });
      setJobId(created.id ?? null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Не удалось запустить генерацию');
    }
  }

  const title = kind === 'TEST'
    ? variant ? `Сгенерировать вопросы: ${variantLabel(variant.position).toLowerCase()}` : 'Сгенерировать тест'
    : 'Сгенерировать текст задания';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle="По материалам урока. Результат — черновик: перечитайте его перед публикацией."
      size="lg"
    >
      {jobId != null ? (
        <div className="flex flex-col gap-4">
          <AiJobProgress
            job={shown}
            fallbackAction={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onClose();
                  onWriteManually();
                }}
              >
                Написать самому
              </Button>
            }
          />
          {!running && (
            <div className="flex justify-end">
              <Button variant="secondary" onClick={onClose}>
                Закрыть
              </Button>
            </div>
          )}
        </div>
      ) : (
        <form className="flex flex-col gap-5" onSubmit={onSubmit}>
          {lessonId == null && (
            <StatusNotice>
              Задание создано вне урока — генерация работает только для заданий из урока:
              тема и материалы берутся из него.
            </StatusNotice>
          )}

          <MaterialPicker
            loading={materialsQuery.isPending}
            materials={materials}
            selected={selected}
            onToggle={(id) =>
              setSelected((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
          />

          <Field label="Что нужно получить" hint="Необязательно">
            <TextArea
              value={teacherPrompt}
              onChange={(event) => setTeacherPrompt(event.target.value)}
              maxLength={2000}
              placeholder={
                kind === 'TEST'
                  ? 'например: побольше задач на расчёт, без теории'
                  : 'например: коротко, с формулой плотности и одним примером'
              }
            />
          </Field>

          {kind === 'TEST' && (
            <>
              <Field label="Тема" hint="Из урока — можно уточнить">
                <TextInput value={topic} maxLength={500} onChange={(event) => setTopic(event.target.value)}
                  placeholder="например: Плотность вещества" />
              </Field>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-13 font-medium text-ink">
                  Вопросов в {variant ? 'варианте' : 'каждом варианте'} по сложности
                </legend>
                <div className="grid grid-cols-3 gap-4">
                  <CountField label="Лёгких" value={easy} onChange={setEasy} error={touched ? compositionErrors.easy : undefined} />
                  <CountField label="Средних" value={medium} onChange={setMedium} error={touched ? compositionErrors.medium : undefined} />
                  <CountField label="Сложных" value={hard} onChange={setHard} error={touched ? compositionErrors.hard : undefined} />
                </div>
                <p className={compositionErrors.total ? 'text-13 text-red-600' : 'text-13 text-muted'} role={compositionErrors.total ? 'alert' : undefined}>
                  {compositionErrors.total ?? `Всего ${total} в варианте · не больше ${MAX_GENERATED_QUESTIONS}. Ноль по уровню допустим.`}
                </p>
              </fieldset>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Из них открытых" hint="Их проверяет учитель" error={compositionErrors.open}>
                  <TextInput type="number" min={0} max={total} value={openQuestionCount}
                    onChange={(event) => setOpenQuestionCount(Number(event.target.value))} />
                </Field>
                {!variant && (
                  <Field label="Вариантов" hint={`От 1 до ${MAX_VARIANTS}, с одинаковым составом`} error={compositionErrors.variants}>
                    <TextInput type="number" min={1} max={MAX_VARIANTS} value={variantCount}
                      onChange={(event) => setVariantCount(Number(event.target.value))} />
                  </Field>
                )}
              </div>
              <Field label="Баллы">
                <p className="text-13 text-muted">
                  Расставит ИИ: результат — черновик, баллы и ключи вы проверите и поправите в редакторе вопросов
                  до публикации.
                </p>
              </Field>
            </>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/*
              Остаток показываем всегда: внезапный отказ по лимиту хуже заметного счётчика.
              Считаются обращения к модели, а не генерации: разбор скана съедает их по
              одному на страницу, и «осталось 12» не значит «осталось 12 конспектов».
            */}
            <span className="text-11 text-subtle">
              {quota
                ? `Осталось ${quota.remaining} ${pluralRu(quota.remaining ?? 0, [
                    'обращение',
                    'обращения',
                    'обращений',
                  ])} к ИИ из ${quota.dailyCallQuota} на сегодня`
                : ''}
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Отмена
              </Button>
              <Button type="submit" loading={start.isPending} disabled={exhausted || lessonId == null || blocked}>
                <Sparkles className="size-4" aria-hidden />
                Сгенерировать
              </Button>
            </div>
          </div>

          {exhausted && (
            <StatusNotice tone="warning">
              Лимит обращений к ИИ на сегодня исчерпан. Задание можно написать самому — это
              всегда доступно.
            </StatusNotice>
          )}
        </form>
      )}
    </Modal>
  );
}

function CountField({ label, value, onChange, error }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  error?: string;
}) {
  return (
    <Field label={label} error={error}>
      <TextInput type="number" min={0} max={MAX_GENERATED_QUESTIONS} step={1} value={value}
        onChange={(event) => onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))} />
    </Field>
  );
}

/**
 * Результат готов, но задание правил человек. Заменять его работу молча нельзя, поэтому
 * выбор явный — и «оставить как есть» не теряет результат: применить его можно позже.
 */
function MaterialPicker({
  loading,
  materials,
  selected,
  onToggle,
}: {
  loading: boolean;
  materials: { id?: number; fileName?: string; url?: string; kind?: string }[];
  selected: Set<number>;
  onToggle: (id: number) => void;
}) {
  if (loading) return <LoadingBlock label="Загрузка материалов урока…" />;

  if (materials.length === 0) {
    return (
      <EmptyBlock
        title="У урока нет материалов"
        description="Модель составит задание по теме урока. Приложите конспект или презентацию к уроку — и результат станет точнее."
      />
    );
  }

  return (
    <Field label="Материалы урока">
      <ul className="flex flex-col gap-2">
        {materials.map((material) => (
          <li key={material.id}>
            <label className="flex cursor-pointer items-center gap-2.5 text-13 text-ink">
              <input
                type="checkbox"
                checked={material.id != null && selected.has(material.id)}
                onChange={() => material.id != null && onToggle(material.id)}
                className="size-4 rounded border-slate-300"
              />
              <span className="truncate">{material.fileName ?? material.url}</span>
            </label>
          </li>
        ))}
      </ul>
    </Field>
  );
}
