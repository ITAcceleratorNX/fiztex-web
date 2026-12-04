import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import {
  attemptState,
  difficultyLabel,
  fewerStudentsWarning,
  hasErrors,
  placeStudent,
  planFromPreview,
  planProblems,
  planToTests,
  startedConflictOf,
  validateComposition,
  variantErrorMessage,
  variantWarningText,
  type Plan,
} from './testVariantsModel';

describe('validateComposition', () => {
  const base = { easy: 5, medium: 3, hard: 2, open: 2, variants: 3 };

  it('корректный состав без ошибок', () => {
    expect(hasErrors(validateComposition(base))).toBe(false);
  });

  it('пустой состав и больше тридцати — ошибка суммы', () => {
    expect(validateComposition({ ...base, easy: 0, medium: 0, hard: 0, open: 0 }).total).toBeDefined();
    expect(validateComposition({ ...base, easy: 20, medium: 11 }).total).toMatch(/30/);
    expect(validateComposition({ ...base, easy: 20, medium: 8 }).total).toBeUndefined();
  });

  it('открытых не больше общего числа вопросов', () => {
    expect(validateComposition({ ...base, open: 11 }).open).toBeDefined();
    expect(validateComposition({ ...base, open: 10 }).open).toBeUndefined();
  });

  it('вариантов от одного до четырёх, дробные и отрицательные числа не проходят', () => {
    expect(validateComposition({ ...base, variants: 0 }).variants).toBeDefined();
    expect(validateComposition({ ...base, variants: 5 }).variants).toBeDefined();
    expect(validateComposition({ ...base, easy: 1.5 }).easy).toBeDefined();
    expect(validateComposition({ ...base, hard: -1 }).hard).toBeDefined();
  });
});

describe('слова', () => {
  it('уровень без значения — «Не определено», а не пусто', () => {
    expect(difficultyLabel(null)).toBe('Не определено');
    expect(difficultyLabel('HARD')).toBe('Сложный');
  });

  it('предупреждения несопоставимости склеиваются в одну строку', () => {
    expect(variantWarningText(undefined)).toBeNull();
    expect(variantWarningText(['QUESTION_COUNT_DIFFERS'])).toMatch(/разное число вопросов/);
  });
});

describe('attemptState', () => {
  it('сдача важнее начала, начало важнее назначения', () => {
    expect(attemptState({ startedAt: undefined, submissionStatus: undefined })).toBe('NOT_STARTED');
    expect(attemptState({ startedAt: '2026-12-01T09:00:00Z', submissionStatus: 'NOT_SUBMITTED' })).toBe('IN_PROGRESS');
    expect(attemptState({ startedAt: '2026-12-01T09:00:00Z', submissionStatus: 'SUBMITTED' })).toBe('FINISHED');
  });
});

describe('ошибки сервера', () => {
  it('409 о начатой попытке разбирается с деталями', () => {
    const error = new ApiError(409, 'started', 'HOMEWORK_VARIANT_ATTEMPT_STARTED', {
      startedAt: '2026-12-01T09:00:00Z', attemptCount: 2, gradeExists: true,
    });
    expect(startedConflictOf(error)).toMatchObject({ attemptCount: 2, gradeExists: true });
    expect(startedConflictOf(new ApiError(409, 'x', 'OTHER'))).toBeNull();
  });

  it('известные коды получают свои слова, остальные — текст сервера', () => {
    expect(variantErrorMessage(new ApiError(409, 'x', 'HOMEWORK_VARIANT_LAST'), 'fb')).toMatch(/Последний вариант/);
    expect(variantErrorMessage(new ApiError(400, 'Сервер сказал', 'UNKNOWN'), 'fb')).toBe('Сервер сказал');
    expect(variantErrorMessage(new Error('net'), 'fb')).toBe('fb');
  });
});

describe('раскладка учеников', () => {
  function plan(mode: Plan['mode']): Plan {
    return planFromPreview({
      tests: [
        { homeworkId: 1, title: 'A', variants: [
          { variantId: 12, position: 2, studentIds: [102] },
          { variantId: 11, position: 1, studentIds: [101] },
        ] },
        { homeworkId: 2, title: 'B', variants: [{ variantId: 21, position: 1, studentIds: mode === 'EVERY_TEST' ? [101, 102] : [] }] },
      ],
      unplacedStudentIds: [103],
    }, mode);
  }

  it('варианты сортируются по номеру, неразложенные — проблема', () => {
    const p = plan('EVERY_TEST');
    expect(p.tests[0].variants.map((v) => v.position)).toEqual([1, 2]);
    expect(planProblems(p, [101, 102, 103])).toEqual(['1 ученик не назначен']);
  });

  it('перенос ученика вручную убирает его из прежнего варианта и помечается', () => {
    const p = placeStudent(plan('EVERY_TEST'), 101, 1, 12);
    expect(p.tests[0].variants.find((v) => v.variantId === 11)?.studentIds).toEqual([]);
    expect(p.tests[0].variants.find((v) => v.variantId === 12)?.studentIds).toEqual([102, 101]);
    expect(p.manual.has('1:101')).toBe(true);
    // Во втором тесте ученик остаётся: в режиме «каждому» тесты независимы.
    expect(p.tests[1].variants[0].studentIds).toContain(101);
  });

  it('«один тест на ученика»: перенос в другой тест снимает его из первого', () => {
    const p = placeStudent(plan('ONE_TEST_PER_STUDENT'), 101, 2, 21);
    expect(p.tests[0].variants.flatMap((v) => v.studentIds)).not.toContain(101);
    expect(p.tests[1].variants[0].studentIds).toEqual([101]);
  });

  it('новый ученик в разложенном плане снимается из неразложенных', () => {
    const p = placeStudent(placeStudent(plan('EVERY_TEST'), 103, 1, 11), 103, 2, 21);
    expect(p.unplaced).toEqual([]);
    expect(planProblems(p, [101, 102, 103])).toEqual([]);
    expect(planToTests(p)[0]).toMatchObject({ homeworkId: 1 });
  });

  it('учеников меньше, чем вариантов, — только предупреждение', () => {
    expect(fewerStudentsWarning(plan('EVERY_TEST'), 1)).toMatch(/допустимо/);
    expect(fewerStudentsWarning(plan('EVERY_TEST'), 2)).toBeNull();
  });
});
