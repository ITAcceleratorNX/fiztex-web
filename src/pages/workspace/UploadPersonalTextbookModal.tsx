import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Select, TextInput } from '@/components/ui/Field';
import { FileDropzone } from '@/components/ui/FileDropzone';
import { Modal } from '@/components/ui/Modal';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { useToast } from '@/context/ToastContext';
import { useCheckTextbookDuplicate, useTextbookBindingOptions, useUploadTextbook } from '@/hooks/queries';
import { ApiError } from '@/lib/api';
import {
  TEXTBOOK_ACCEPT,
  sha256Hex,
  teacherSubjectOptions,
  textbookFileProblem,
  titleFromFileName,
} from '@/lib/textbookModel';
import { TEXTBOOK_ERRORS, type Textbook } from '@/lib/textbooksApi';

const TITLE_MAX = 300;

/**
 * Учебник в личную библиотеку — «Рабочее пространство → Учебники».
 *
 * Классам такой учебник не назначается: это делает администрация из каталога школы (V179).
 * Личный файл нужен для заданий и подготовки уроков. Предметы — те, что учитель ведёт: по
 * другому предмету файл не прикрепить ни к заданию, ни к уроку.
 *
 * Дубль проверяется внутри своей библиотеки — по хэшу сразу после выбора файла и ответом
 * `409 TEXTBOOK_DUPLICATE` на загрузке; «Загрузить» поверх предупреждения — осознанный выбор.
 */
export function UploadPersonalTextbookModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const options = useTextbookBindingOptions(open);
  const upload = useUploadTextbook();
  const checkDuplicate = useCheckTextbookDuplicate();

  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [duplicate, setDuplicate] = useState<Textbook | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const checkingFile = useRef<File | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setFile(null);
    setSubjectId('');
    setDuplicate(null);
    setChecking(false);
    setSubmitted(false);
    setFormError(null);
    checkingFile.current = null;
  }, [open]);

  const subjects = teacherSubjectOptions(options.data);
  const fileProblem = file ? textbookFileProblem(file) : null;
  const errors = {
    title: !title.trim() ? 'Укажите название' : null,
    file: fileProblem ?? (file ? null : 'Выберите файл'),
    subject: subjectId ? null : 'Выберите предмет',
  };
  const shown = (error: string | null) => (submitted ? (error ?? undefined) : undefined);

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
      // Проверка — только подсказка: сервер повторит её на загрузке.
    } finally {
      if (checkingFile.current === next) setChecking(false);
    }
  }

  async function save() {
    setSubmitted(true);
    setFormError(null);
    if (Object.values(errors).some(Boolean) || !file) return;
    try {
      await upload.mutateAsync({
        file,
        title: title.trim(),
        subjectId: Number(subjectId),
        allowDuplicate: duplicate != null,
      });
      toast.success('Учебник добавлен в рабочее пространство');
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.code === TEXTBOOK_ERRORS.duplicate) {
        const details = error.details as Textbook | undefined;
        if (details?.id != null) {
          setDuplicate(details);
          return;
        }
      }
      setFormError(error instanceof ApiError ? error.message : 'Не удалось загрузить учебник');
    }
  }

  return (
    <Modal
      open={open}
      onClose={upload.isPending ? () => undefined : onClose}
      title="Загрузить учебник"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={upload.isPending}>
            Отмена
          </Button>
          <Button onClick={() => void save()} loading={upload.isPending} disabled={checking}>
            Загрузить
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <p className="text-sm text-slate-500">
          Файл попадёт в вашу личную библиотеку для заданий и подготовки уроков. Классам учебники
          назначает администрация школы.
        </p>
        <Field label="Название" required error={shown(errors.title)}>
          <TextInput
            value={title}
            maxLength={TITLE_MAX}
            error={submitted && errors.title != null}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Field
          label="Файл"
          required
          error={fileProblem ?? shown(errors.file)}
          hint={checking ? 'Проверяем, нет ли такого файла в библиотеке…' : undefined}
        >
          <FileDropzone
            file={file}
            onChange={(next) => void changeFile(next)}
            accept={TEXTBOOK_ACCEPT}
            formatsLabel="PDF, DOCX · до 100 МБ"
            disabled={upload.isPending}
            error={fileProblem != null || (submitted && errors.file != null)}
          />
        </Field>
        {duplicate && (
          <StatusNotice tone="warning">
            Такой файл уже есть в вашей библиотеке: «{duplicate.title}». «Загрузить» добавит вторую копию.
          </StatusNotice>
        )}
        <Field label="Предмет" required error={shown(errors.subject)}>
          <Select aria-label="Предмет" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">{options.isPending ? 'Загружаем предметы…' : 'Выберите предмет'}</option>
            {subjects.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
        {formError && <p className="text-sm text-red-600">{formError}</p>}
      </div>
    </Modal>
  );
}
