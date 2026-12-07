import { Field, Select } from '@/components/ui/Field';
import { ErrorBlock } from '@/components/ui/StateBlock';
import { useClassTextbooks } from '@/hooks/queries';
import type { ClassTextbookChoice } from '@/lib/textbookModel';

/**
 * Выбор учебника, назначенного классам учителя администрацией. Такой учебник лежит в каталоге
 * школы, а не в рабочем пространстве, поэтому выбирается здесь, а не в `WorkspaceMaterialPickerModal`.
 * Без `subjectId` список по всем предметам учителя, и предмет подписан в строке: у заготовки
 * урока предмета нет. Пустой список — нормальное состояние: классам ещё ничего не назначили.
 */
export function ClassTextbookSelect({ subjectId, value, onChange, label = 'Учебник класса' }: {
  subjectId?: number;
  value: ClassTextbookChoice | null;
  onChange: (choice: ClassTextbookChoice | null) => void;
  label?: string;
}) {
  const textbooks = useClassTextbooks(subjectId);
  if (textbooks.isError) return <ErrorBlock message="Не удалось загрузить учебники классов" onRetry={textbooks.refetch} />;
  const { choices } = textbooks;
  const empty = !textbooks.isPending && choices.length === 0;
  return (
    <Field label={label} hint={empty
      ? `Администрация ещё не назначила вашим классам учебник${subjectId != null ? ' по этому предмету' : ''}.`
      : 'Учебники, которые администрация назначила вашим классам.'}>
      <Select aria-label={label} value={value ? String(value.bindingId) : ''}
        placeholder={textbooks.isPending ? 'Загружаем…' : empty ? 'Нет назначенных учебников' : 'Выберите учебник'}
        disabled={textbooks.isPending || empty}
        onChange={(event) => onChange(choices.find((choice) => String(choice.bindingId) === event.target.value) ?? null)}>
        {choices.map((choice) => <option key={choice.bindingId} value={String(choice.bindingId)}
          data-hint={subjectId != null ? choice.classes : [choice.subjectName, choice.classes].filter(Boolean).join(' · ')}>
          {choice.title}
        </option>)}
      </Select>
    </Field>
  );
}
