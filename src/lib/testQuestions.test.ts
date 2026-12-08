import { describe, expect, it } from 'vitest';
import {
  buildEnableGenerationRequest,
  questionFromOtherTest,
  questionFromVariant,
  questionToRequest,
} from './testQuestions';
import type { QuestionRequest, QuestionResponse, Test } from './types';

const source: QuestionResponse = {
  id: 42,
  topic: 'Алгебра',
  difficulty: 'MEDIUM',
  type: 'SINGLE_CHOICE',
  text: 'Вычислите 16³ · (2²)⁻³ : 32',
  maxScore: 2,
  allowPhoto: false,
  referenceAnswer: null,
  gradingCriteria: null,
  orderIndex: 3,
  isDraft: true,
  sourceQuestionId: null,
  imageUrl: null,
  options: [
    { id: 1, text: '1/4', isCorrect: true, orderIndex: 0 },
    { id: 2, text: '4', isCorrect: false, orderIndex: 1 },
  ],
};

describe('questionFromOtherTest', () => {
  it('копирует поля и запоминает вопрос-источник', () => {
    const copy = questionFromOtherTest(source, 'Экзамен 8 класс');

    expect(copy.text).toBe(source.text);
    expect(copy.topic).toBe('Алгебра');
    expect(copy.difficulty).toBe('MEDIUM');
    expect(copy.maxScore).toBe(2);
    expect(copy.options.map((o) => [o.text, o.isCorrect])).toEqual([
      ['1/4', true],
      ['4', false],
    ]);
    expect(copy.sourceQuestionId).toBe(42);
    expect(copy.sourceTestTitle).toBe('Экзамен 8 класс');
  });

  /** Копия — самостоятельный вопрос: черновиковость исходника к ней не относится. */
  it('не наследует статус черновика', () => {
    expect(questionFromOtherTest(source, 'Экзамен').isDraft).toBe(false);
  });

  /** Без этого связь терялась бы на первом сохранении, и вопрос можно было бы добавить дважды. */
  it('отдаёт вопрос-источник обратно на сервер', () => {
    const request = questionToRequest(questionFromOtherTest(source, 'Экзамен'), 0);

    expect(request.sourceQuestionId).toBe(42);
    expect(request.orderIndex).toBe(0);
  });
});

describe('questionFromVariant', () => {
  const variant: QuestionRequest = {
    topic: 'Алгебра',
    difficulty: 'MEDIUM',
    type: 'SINGLE_CHOICE',
    text: 'Вычислите 8³ · (2²)⁻³ : 16',
    maxScore: 2,
    allowPhoto: false,
    referenceAnswer: null,
    gradingCriteria: null,
    options: [
      { text: '1/2', isCorrect: true, orderIndex: 0 },
      { text: '2', isCorrect: false, orderIndex: 1 },
    ],
  };

  it('раскладывает вариант в черновик редактора', () => {
    const draft = questionFromVariant(variant);

    expect(draft.text).toBe('Вычислите 8³ · (2²)⁻³ : 16');
    expect(draft.isAiVariant).toBe(true);
    expect(draft.options.map((o) => o.isCorrect)).toEqual([true, false]);
  });

  /** Вариант — не копия чужого вопроса, иначе он бы засчитался как «уже добавлен». */
  it('не ссылается на вопрос-источник', () => {
    expect(questionFromVariant(variant).sourceQuestionId).toBeNull();
  });
});

describe('buildEnableGenerationRequest', () => {
  const test = {
    id: 7,
    title: 'Физика, 8 класс',
    subjectId: 3,
    grade: '8',
    durationMinutes: 60,
    minScore: 10,
    rules: null,
    status: 'ACTIVE',
    allowBackNavigation: true,
    maxAttempts: 1,
    shuffleQuestions: false,
    shuffleOptions: true,
    useAiGeneration: false,
    assignmentCount: 0,
  } as unknown as Test;

  it('включает генерацию и не трогает вопросы', () => {
    const body = buildEnableGenerationRequest(test);

    expect(body.useAiGeneration).toBe(true);
    expect(body.questions).toBeUndefined();
    expect(body.versionStrategy).toBeUndefined();
    expect(body).toMatchObject({ title: 'Физика, 8 класс', subjectId: 3, status: 'ACTIVE' });
  });

  it('при назначениях оставляет текущую версию — иначе сервер потребует выбора', () => {
    const body = buildEnableGenerationRequest({ ...test, assignmentCount: 2 });

    expect(body.versionStrategy).toBe('KEEP_CURRENT');
  });
});
