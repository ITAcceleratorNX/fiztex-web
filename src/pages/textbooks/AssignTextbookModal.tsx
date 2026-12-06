import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Select, TextInput } from '@/components/ui/Field';
import { FileDropzone } from '@/components/ui/FileDropzone';
import { FilterChip } from '@/components/ui/FilterChip';
import { Modal } from '@/components/ui/Modal';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { NoticeBar } from '@/components/ui/NoticeBar';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { useToast } from '@/context/ToastContext';
import {
  useCheckSchoolTextbookDuplicate,
  useCreateTextbookBindings,
  useSchoolTextbookCatalog,
  useUploadSchoolTextbook,
} from '@/hooks/queries';
import { ApiError } from '@/lib/api';
import {
  TEXTBOOK_ACCEPT,
  WHOLE_YEAR,
  buildBindingsRequest,
  defaultPeriodId,
  defaultYear,
  describeBatch,
  findYear,
  gradeGroups,
  schoolClassOptions,
  sha256Hex,
  textbookFileProblem,
  titleFromFileName,
  type Option,
} from '@/lib/textbookModel';
import { TEXTBOOK_ERRORS, type SchoolBindingOptions, type Textbook } from '@/lib/textbooksApi';

const TITLE_MAX = 300;

/** Учебники каталога для выбора «из каталога»: активные, одной страницей. */
const CATALOG_PICKER = { status: 'ACTIVE', page: 0, size: 200 } as const;

type Source = 'upload' | 'catalog';

/** Что назначили — таблица встаёт на эти фильтры. */
export type SavedBinding = { yearId: number; period: string; subjectId: number; classIds: number[] };

/**
 * «Назначить учебник» у администрации (школьный каталог, V179; вёрстка — Figma 2149:3200,
 * 2149:3340, 2149:3482, 2149:3630, где это окно было учительским).
 *
 * Учебник берётся либо новым файлом — он ложится в каталог школы, — либо из каталога.
 * «Сохранить» с новым файлом — два запроса подряд: файл в каталог, потом назначение. Если
 * назначение не прошло, окно переходит на «из каталога» с только что загруженным учебником —
 * повторное нажатие не отправит файл второй раз.
 *
 * Дубль ловится дважды: по SHA-256 сразу после выбора файла и ответом `409 TEXTBOOK_DUPLICATE`
 * на загрузке. Ради этого каталог и заведён, поэтому предупреждение сразу предлагает взять
 * уже загруженный учебник.
 *
 * Классы — все действующие классы года: правила «свой класс» у администрации нет. Предмет
 * назначения всегда равен предмету учебника.
 */
export function AssignTextbookModal({
  open,
  onClose,
  options,
  subjects,
  prefill,
  initialTextbook,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  options: SchoolBindingOptions | undefined;
  /** Действующие предметы школы — для нового учебника. */
  subjects: Option[];
  /** Фильтры таблицы: окно открывается там, где администратор уже стоит. */
  prefill: { yearId?: number; periodId?: number; subjectId?: number; classId?: number };
  /** «Назначить классам» из каталога — окно открывается сразу на этом учебнике. */
  initialTextbook?: Textbook | null;
  onSaved: (saved: SavedBinding) => void;
}) {
  const toast = useToast();
  const upload = useUploadSchoolTextbook();
  const checkDuplicate = useCheckSchoolTextbookDuplicate();
  const createBindings = useCreateTextbookBindings();

  const [source, setSource] = useState<Source>('upload');
  const [existing, setExisting] = useState<Textbook | null>(null);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [duplicate, setDuplicate] = useState<Textbook | null>(null);
  const [checking, setChecking] = useState(false);
  const [yearId, setYearId] = useState<number | null>(null);
  const [period, setPeriod] = useState('');
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [classIds, setClassIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /** Файл, чей хэш сейчас считается: ответ по уже заменённому файлу выбрасывается. */
  const checkingFile = useRef<File | null>(null);

  const catalog = useSchoolTextbookCatalog(CATALOG_PICKER, open && source === 'catalog');
  const catalogBooks = catalog.data?.content ?? [];

  // Каждое открытие начинается с чистой формы на фильтрах таблицы.
  useEffect(() => {
    if (!open) return;
    const year = findYear(options, prefill.yearId) ?? defaultYear(options);
    const prefillPeriod = year?.periods?.some((item) => item.id === prefill.periodId) ? prefill.periodId : undefined;
    setSource(initialTextbook ? 'catalog' : 'upload');
    setExisting(initialTextbook ?? null);
    setTitle('');
    setFile(null);
    setDuplicate(null);
    setChecking(false);
    setYearId(year?.id ?? null);
    setPeriod(String(prefillPeriod ?? defaultPeriodId(year) ?? ''));
    setSubjectId(prefill.subjectId ?? null);
    setClassIds(prefill.classId != null ? [prefill.classId] : []);
    setSubmitted(false);
    setFormError(null);
    checkingFile.current = null;
    // Сброс — только на открытие: фильтры под окном во время ввода не меняются.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const year = findYear(options, yearId);
  const classes = schoolClassOptions(year);
  const grades = gradeGroups(year);
  const fromCatalog = source === 'catalog';
  const effectiveSubjectId = fromCatalog ? (existing?.subjectId ?? null) : subjectId;

  const fileProblem = file ? textbookFileProblem(file) : null;
  const errors = {
    textbook: fromCatalog && !existing ? 'Выберите учебник' : null,
    title: !fromCatalog && !title.trim() ? 'Укажите название' : null,
    file: fromCatalog ? null : (fileProblem ?? (file ? null : 'Выберите файл')),
    subject: !fromCatalog && subjectId == null ? 'Выберите предмет' : null,
    classes: classIds.length === 0 ? 'Выберите хотя бы один класс' : null,
    year: yearId == null ? 'Выберите учебный год' : null,
    period: !period ? 'Выберите период' : null,
  };
  const shown = (error: string | null) => (submitted ? (error ?? undefined) : undefined);
  const saving = upload.isPending || createBindings.isPending;

  async function changeFile(next: File | null) {
    setFile(next);
    setDuplicate(null);
    setFormError(null);
    checkingFile.current = next;
    if (!next || textbookFileProblem(next)) {
      setChecking(false);
      return;
    }
    if (!title.trim()) setTitle(titleFromFileName(next.name));

    setChecking(true);
    try {
      const result = await checkDuplicate.mutateAsync(await sha256Hex(next));
      if (checkingFile.current === next && result.duplicate && result.textbook) setDuplicate(result.textbook);
    } catch {
      // Проверка — только подсказка: сервер повторит её на загрузке и ответит 409.
    } finally {
      if (checkingFile.current === next) setChecking(false);
    }
  }

  function changeYear(value: string) {
    const next = findYear(options, Number(value));
    setYearId(next?.id ?? null);
    setPeriod(String(defaultPeriodId(next) ?? ''));
    // Классы у каждого года свои: выбор в другом году здесь уже ничего не значит.
    const allowed = new Set(schoolClassOptions(next).map((option) => Number(option.value)));
    setClassIds((ids) => ids.filter((id) => allowed.has(id)));
  }

  function pickExisting(textbook: Textbook) {
    setSource('catalog');
    setExisting(textbook);
    setFile(null);
    setDuplicate(null);
    setChecking(false);
    checkingFile.current = null;
    setSubmitted(false);
    setFormError(null);
  }

  function toggleGrade(ids: number[]) {
    const all = ids.every((id) => classIds.includes(id));
    setClassIds((current) => (all ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])]));
  }

  async function save() {
    setSubmitted(true);
    setFormError(null);
    if (Object.values(errors).some(Boolean) || yearId == null || effectiveSubjectId == null) return;

    let textbook = fromCatalog ? existing : null;
    if (!textbook) {
      try {
        textbook = await upload.mutateAsync({
          file: file as File,
          title: title.trim(),
          subjectId: effectiveSubjectId,
          allowDuplicate: duplicate != null,
        });
      } catch (error) {
        const existingOne = duplicateFrom(error);
        if (existingOne) {
          setDuplicate(existingOne);
          return;
        }
        setFormError(messageOf(error, 'Не удалось загрузить учебник'));
        return;
      }
      pickExisting(textbook);
    }

    try {
      const batch = await createBindings.mutateAsync(
        buildBindingsRequest({ textbookId: textbook.id as number, academicYearId: yearId, period, classIds }),
      );
      const summary = describeBatch(batch);
      if (summary.tone === 'success') toast.success(summary.text);
      else toast.info(summary.text);
      onSaved({ yearId, period, subjectId: effectiveSubjectId, classIds });
      onClose();
    } catch (error) {
      const reason = messageOf(error, 'Не удалось назначить учебник');
      setFormError(fromCatalog ? reason : `Учебник загружен в каталог, но не назначен: ${reason}`);
    }
  }

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title="Назначить учебник"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Отмена
          </Button>
          <Button onClick={() => void save()} loading={saving} disabled={checking}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <SegmentedTabs<Source>
          ariaLabel="Откуда учебник"
          value={source}
          onChange={(next) => {
            setSource(next);
            setSubmitted(false);
            setFormError(null);
          }}
          options={[
            { value: 'upload', label: 'Новый файл' },
            { value: 'catalog', label: 'Из каталога школы' },
          ]}
        />

        {fromCatalog ? (
          <Field label="Учебник" required error={shown(errors.textbook)}>
            <Select
              aria-label="Учебник"
              value={existing?.id != null ? String(existing.id) : ''}
              disabled={catalog.isPending && !existing}
              onChange={(event) => {
                const picked = catalogBooks.find((book) => String(book.id) === event.target.value);
                setExisting(picked ?? null);
              }}
            >
              <option value="">{catalog.isPending ? 'Загружаем каталог…' : 'Выберите учебник'}</option>
              {/* Учебник из «Назначить классам» может не попасть в первую страницу каталога. */}
              {existing && !catalogBooks.some((book) => book.id === existing.id) && (
                <option value={String(existing.id)}>{catalogLabel(existing)}</option>
              )}
              {catalogBooks.map((book) => (
                <option key={book.id} value={String(book.id)}>
                  {catalogLabel(book)}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <>
            <Field label="Название" required error={shown(errors.title)}>
              <TextInput
                value={title}
                maxLength={TITLE_MAX}
                placeholder="Например, Spotlight 6. Student's Book"
                error={submitted && errors.title != null}
                onChange={(event) => setTitle(event.target.value)}
              />
            </Field>

            <Field
              label="Файл"
              required
              error={fileProblem ?? shown(errors.file)}
              hint={checking ? 'Проверяем, нет ли такого файла в каталоге…' : undefined}
            >
              <FileDropzone
                file={file}
                onChange={(next) => void changeFile(next)}
                accept={TEXTBOOK_ACCEPT}
                formatsLabel="PDF, DOCX · до 100 МБ"
                disabled={saving}
                error={fileProblem != null || (submitted && errors.file != null)}
              />
            </Field>

            {duplicate && (
              <NoticeBar tone="warning" icon={<AlertTriangle className="mt-px size-4 text-brand-500" />}>
                <p>Такой файл уже есть в каталоге школы: «{duplicate.title}».</p>
                <button
                  type="button"
                  onClick={() => pickExisting(duplicate)}
                  className="mt-1.5 font-medium text-navy-700 underline transition hover:text-navy-800"
                >
                  Назначить его вместо загрузки
                </button>
              </NoticeBar>
            )}

            <Field label="Предмет" required error={shown(errors.subject)}>
              <Select
                aria-label="Предмет"
                value={subjectId != null ? String(subjectId) : ''}
                onChange={(event) => setSubjectId(event.target.value ? Number(event.target.value) : null)}
              >
                <option value="">Выберите предмет</option>
                {subjects.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        )}

        <Field label="Учебный год" required error={shown(errors.year)}>
          <Select
            aria-label="Учебный год"
            value={yearId != null ? String(yearId) : ''}
            onChange={(event) => changeYear(event.target.value)}
          >
            {(options?.years ?? []).map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Период/Четверть" required error={shown(errors.period)}>
          <Select aria-label="Период/Четверть" value={period} onChange={(event) => setPeriod(event.target.value)}>
            {(year?.periods ?? []).map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
              </option>
            ))}
            {/* Пустой список периодов = все действующие периоды года (контракт §7). */}
            <option value={WHOLE_YEAR}>Весь учебный год</option>
          </Select>
        </Field>

        <Field label="Класс(ы)" required error={shown(errors.classes)}>
          <div className="flex flex-col gap-2.5">
            {grades.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Параллели">
                {grades.map((group) => (
                  <FilterChip
                    key={group.grade}
                    appearance="check"
                    label={`${group.grade} кл.`}
                    selected={group.classIds.every((id) => classIds.includes(id))}
                    onClick={() => toggleGrade(group.classIds)}
                  />
                ))}
              </div>
            )}
            <MultiSelect
              aria-label="Класс(ы)"
              options={classes}
              value={classIds.map(String)}
              onChange={(next) => setClassIds(next.map(Number))}
              placeholder="Выберите классы"
              emptyLabel="В этом году нет действующих классов"
              error={submitted && errors.classes != null}
            />
          </div>
        </Field>

        {formError && <p className="text-sm text-red-600">{formError}</p>}
      </div>
    </Modal>
  );
}

function catalogLabel(book: Textbook): string {
  return [book.title, book.subjectName].filter(Boolean).join(' · ');
}

/** Существующий учебник из ответа 409: сервер кладёт его в `details` целиком (контракт §3). */
function duplicateFrom(error: unknown): Textbook | null {
  if (!(error instanceof ApiError) || error.code !== TEXTBOOK_ERRORS.duplicate) return null;
  const details = error.details as Record<string, unknown> | undefined;
  const candidate = (details && 'textbook' in details ? details.textbook : details) as Textbook | undefined;
  return candidate && typeof candidate === 'object' && candidate.id != null ? candidate : null;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}
