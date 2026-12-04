import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, TextInput, TextArea, Select } from '@/components/ui/Field';
import { useCreateApplicant, useUpdateApplicant } from '@/hooks/queries';
import { useToast } from '@/context/ToastContext';
import type { Applicant } from '@/lib/types';
import {
  applicantGradeOptions,
  mapApplicantApiError,
  normalizeParentPhone,
  validateParentPhone,
} from './applicantFormHelpers';
import { StatusNotice } from '@/components/ui/StatusNotice';

export function ApplicantFormModal({
  open,
  onClose,
  applicant,
}: {
  open: boolean;
  onClose: () => void;
  applicant: Applicant | null;
}) {
  const isEdit = Boolean(applicant);
  const create = useCreateApplicant();
  const update = useUpdateApplicant();
  const toast = useToast();

  const [childFullName, setChildFullName] = useState('');
  const [grade, setGrade] = useState('');
  const [parentFullName, setParentFullName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [comment, setComment] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ parentPhone?: string }>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setChildFullName(applicant?.childFullName ?? '');
    setGrade(applicant?.grade ?? '');
    setParentFullName(applicant?.parentFullName ?? '');
    setParentPhone(applicant?.parentPhone ?? '');
    setComment(applicant?.comment ?? '');
    setFieldErrors({});
    setError(null);
  }, [open, applicant]);

  const pending = create.isPending || update.isPending;
  const gradeOptions = useMemo(() => applicantGradeOptions(applicant?.grade), [applicant]);

  function handlePhoneBlur() {
    const message = validateParentPhone(parentPhone);
    setFieldErrors((prev) => ({
      ...prev,
      parentPhone: message ?? undefined,
    }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!childFullName.trim()) {
      setError('Укажите ФИО поступающего');
      return;
    }
    if (!grade.trim()) {
      setError('Укажите класс поступления');
      return;
    }

    const phoneError = validateParentPhone(parentPhone);
    if (phoneError) {
      setFieldErrors({ parentPhone: phoneError });
      setError(null);
      return;
    }

    const normalizedPhone = normalizeParentPhone(parentPhone);
    const body = {
      childFullName: childFullName.trim(),
      grade: grade.trim(),
      parentFullName: parentFullName.trim() || null,
      parentPhone: normalizedPhone,
      comment: comment.trim() || null,
    };

    setFieldErrors({});
    setError(null);

    try {
      if (isEdit && applicant) {
        await update.mutateAsync({ id: applicant.id, body });
        toast.success('Данные обновлены');
      } else {
        await create.mutateAsync(body);
        toast.success('Поступающий создан. Персональный код сгенерирован.');
      }
      onClose();
    } catch (err) {
      const mapped = mapApplicantApiError(err);
      setFieldErrors(mapped.fields);
      setError(mapped.form ?? null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Редактировать поступающего' : 'Новый поступающий'}
      subtitle="Персональный код генерируется автоматически."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Отмена
          </Button>
          <Button form="applicant-form" type="submit" loading={pending}>
            {isEdit ? 'Сохранить' : 'Создать'}
          </Button>
        </>
      }
    >
      <form id="applicant-form" onSubmit={onSubmit} className="space-y-4">
        {error && (
          <StatusNotice tone="error">
            {error}
          </StatusNotice>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="ФИО поступающего" required>
            <TextInput
              autoFocus
              value={childFullName}
              onChange={(e) => setChildFullName(e.target.value)}
              placeholder="Иванов Иван"
            />
          </Field>
          <Field label="Класс поступления" required>
            <Select value={grade} onChange={(e) => setGrade(e.target.value)} required>
              <option value="">Выберите класс</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="ФИО родителя" hint="Необязательно">
            <TextInput
              value={parentFullName}
              onChange={(e) => setParentFullName(e.target.value)}
              placeholder="Иванова Мария"
            />
          </Field>
          <Field
            label="Телефон родителя"
            hint="Необязательно"
            error={fieldErrors.parentPhone}
          >
            <TextInput
              value={parentPhone}
              onChange={(e) => {
                setParentPhone(e.target.value);
                if (fieldErrors.parentPhone) {
                  setFieldErrors((prev) => ({ ...prev, parentPhone: undefined }));
                }
              }}
              onBlur={handlePhoneBlur}
              placeholder="+7 705 123 45 67"
              error={Boolean(fieldErrors.parentPhone)}
            />
          </Field>
        </div>
        <Field label="Комментарий администратора" hint="Внутреннее примечание">
          <TextArea value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
