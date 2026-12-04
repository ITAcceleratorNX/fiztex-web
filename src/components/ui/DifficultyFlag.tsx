import { Flag } from 'lucide-react';
import { cx } from '@/lib/format';
import {
  DIFFICULTIES,
  DIFFICULTY_TONES,
  difficultyLabel,
} from '@/lib/testVariantsModel';
import type { Difficulty } from '@/lib/testVariantsApi';

/**
 * Уровень сложности вопроса: цветной флажок **и текст** (ТЗ: «цветной флажок сопровождается
 * текстом» — цвет один не различают). `null` — «Не определено», так и подписано: старый
 * вопрос без уровня не выдаётся за лёгкий.
 */
export function DifficultyFlag({
  difficulty,
  source,
  className,
}: {
  difficulty: Difficulty | null | undefined;
  /** `AI` — уровень назвала модель; подписываем, чтобы учитель знал, что его не проверяли. */
  source?: 'MANUAL' | 'AI' | null;
  className?: string;
}) {
  const tone = DIFFICULTY_TONES[difficulty ?? 'NONE'];
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-11 font-semibold', tone.chip, className)}>
      <Flag className={cx('size-3', tone.flag)} fill="currentColor" aria-hidden />
      {difficultyLabel(difficulty)}
      {difficulty && source === 'AI' ? <span className="font-normal opacity-70">· ИИ</span> : null}
    </span>
  );
}

/**
 * Выбор уровня рядом: три флажка и «Не определено». Кнопки, а не список: уровней всего три,
 * и выбор виден без раскрытия (Figma «флажки сложности»).
 */
export function DifficultyPicker({
  value,
  onChange,
  disabled,
  label = 'Сложность',
}: {
  value: Difficulty | null;
  onChange: (next: Difficulty | null) => void;
  disabled?: boolean;
  label?: string;
}) {
  const options: Array<Difficulty | null> = [...DIFFICULTIES, null];
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const selected = option === value;
        const tone = DIFFICULTY_TONES[option ?? 'NONE'];
        return (
          <button
            key={option ?? 'NONE'}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cx(
              'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-13 transition disabled:cursor-not-allowed disabled:opacity-50',
              selected ? 'border-navy-700 bg-navy-50 font-semibold text-ink' : 'border-line bg-surface text-muted hover:text-ink',
            )}
          >
            <Flag className={cx('size-3.5', tone.flag)} fill="currentColor" aria-hidden />
            {difficultyLabel(option)}
          </button>
        );
      })}
    </div>
  );
}
