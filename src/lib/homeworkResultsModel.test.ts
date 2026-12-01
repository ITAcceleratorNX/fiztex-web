import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import {
  historyActionLabel,
  isStaleResult,
  journalStatusOf,
  periodRange,
  removeConfirmText,
  replaceConfirmText,
  slotConflictOf,
  workHref,
  workKindOf,
} from './homeworkResultsModel';

describe('homeworkResultsModel', () => {
  it('конфликт слота читается из details отказа, а не из текста', () => {
    const error = new ApiError(409, 'За это задание…', 'HOMEWORK_RESULT_JOURNAL_SLOT_TAKEN', {
      gradeId: 7,
      journalValue: '2',
      resultValue: '4',
    });
    expect(slotConflictOf(error)).toEqual({ journalValue: '2', resultValue: '4' });
    expect(slotConflictOf(new ApiError(409, 'другое', 'HOMEWORK_RESULT_CHANGED'))).toBeNull();
    expect(slotConflictOf(new Error('сеть'))).toBeNull();
  });

  it('устаревший результат и обновлённая работа перечитываются, остальные отказы — нет', () => {
    expect(isStaleResult(new ApiError(409, '', 'HOMEWORK_RESULT_CHANGED'))).toBe(true);
    expect(isStaleResult(new ApiError(409, '', 'HOMEWORK_WORK_UPDATED'))).toBe(true);
    expect(isStaleResult(new ApiError(409, '', 'PERIOD_CLOSED'))).toBe(false);
  });

  it('тексты подтверждений говорят о влиянии на успеваемость и о сохранении результата', () => {
    expect(removeConfirmText('4')).toContain('перестанет учитываться в среднем балле');
    expect(removeConfirmText('4')).toContain('результат работы и его история сохранятся');
    expect(replaceConfirmText({ journalValue: '2', resultValue: '5' })).toContain('оценка 2');
    expect(replaceConfirmText({ journalValue: '2', resultValue: '5' })).toContain('результатом 5');
  });

  it('переход к работе — в пределах прав роли', () => {
    const row = { homeworkId: 3, studentProfileId: 9, lessonId: 41 };
    expect(workHref(row, 'TEACHER')).toBe('/homework/3/students/9');
    // Учительские адреса заданий администрации закрыты — ей карточка урока…
    expect(workHref(row, 'ADMIN')).toBe('/lesson-schedule/lessons/41');
    // …а у самостоятельного задания перехода нет вовсе.
    expect(workHref({ homeworkId: 3, studentProfileId: 9 }, 'SUPER_ADMIN')).toBeNull();
  });

  it('незнакомые значения из адреса не превращаются в фильтр', () => {
    expect(journalStatusOf('IN_JOURNAL')).toBe('IN_JOURNAL');
    expect(journalStatusOf('ANY')).toBeNull();
    expect(workKindOf('TEST')).toBe('TEST');
    expect(workKindOf('QUIZ')).toBeNull();
    expect(historyActionLabel('REMOVED_FROM_JOURNAL')).toBe('Снято из основного журнала');
    expect(historyActionLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
  });

  it('период фильтра — границы четверти', () => {
    expect(periodRange({ startDate: '2026-09-01', endDate: '2026-10-25' })).toEqual({
      from: '2026-09-01',
      to: '2026-10-25',
    });
    expect(periodRange(null)).toEqual({ from: null, to: null });
  });
});
