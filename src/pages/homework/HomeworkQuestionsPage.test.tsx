import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { HomeworkQuestionsPage } from './HomeworkQuestionsPage';

const useHomeworkQuestions = vi.fn();
const useVariantQuestions = vi.fn();
const useTestVariants = vi.fn();
const cardQuery = vi.fn();
const saveVariant = vi.fn();
const setDifficulty = vi.fn();
const refetchVariants = vi.fn();

vi.mock('@/context/ToastContext', () => ({
  useToast: () => ({ push: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

const idleMutation = () => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn().mockResolvedValue({ id: 1 }),
  isPending: false,
});

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[] }) => cardQuery(options),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/hooks/queries', () => ({
  useHomeworkQuestions: (...args: unknown[]) => useHomeworkQuestions(...args),
  useSaveHomeworkQuestions: () => idleMutation(),
}));

vi.mock('@/hooks/testVariantQueries', () => ({
  useTestVariants: (...args: unknown[]) => useTestVariants(...args),
  useVariantQuestions: (...args: unknown[]) => useVariantQuestions(...args),
  useSaveVariantQuestions: () => ({ ...idleMutation(), mutateAsync: saveVariant }),
  useSetQuestionDifficulty: () => ({ ...idleMutation(), mutate: setDifficulty }),
  useCreateVariant: () => idleMutation(),
  useDeleteVariant: () => idleMutation(),
  variantKeys: { variantQuestions: () => ['x'] },
}));

// Окна с собственными запросами здесь не открываются — заглушки держат тест на экране.
vi.mock('./TestTemplateActions', () => ({ TestTemplateActions: () => null }));
vi.mock('./HomeworkAiGenerateModal', () => ({ HomeworkAiGenerateModal: () => null }));

function question(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    orderIndex: 0,
    type: 'SINGLE_CHOICE',
    text: 'Что такое плотность?',
    maxScore: 1,
    aiGenerated: false,
    options: [
      { id: 11, text: 'Масса на объём', correct: true, orderIndex: 0 },
      { id: 12, text: 'Объём на массу', correct: false, orderIndex: 1 },
    ],
    ...overrides,
  };
}

function variant(id: number, position: number, overrides: Record<string, unknown> = {}) {
  return {
    id, position, revision: 3, questionCount: 1, maxScore: 1, locked: false, assignedCount: 0,
    difficulty: { easy: 0, medium: 1, hard: 0, undefined: 0 },
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter(
    [{ path: '/homework/:homeworkId/questions', element: <HomeworkQuestionsPage /> }],
    { initialEntries: ['/homework/5/questions'] },
  );
  render(<RouterProvider router={router} />);
}

function legacy(data: Record<string, unknown>) {
  cardQuery.mockReturnValue({ data: { id: 5, title: 'Тест', answerFormat: 'WRITTEN', ...data }, isPending: false });
}

function asTest(data: Record<string, unknown> = {}) {
  cardQuery.mockReturnValue({
    data: { id: 5, title: 'Тест по плотности', status: 'DRAFT', answerFormat: 'TEST', ...data },
    isPending: false,
  });
}

describe('HomeworkQuestionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    legacy({ status: 'DRAFT', hasAnswers: false });
    useHomeworkQuestions.mockReturnValue({ data: [question()], isPending: false, isError: false, refetch: vi.fn() });
    useTestVariants.mockReturnValue({ data: undefined, isPending: false, isError: false, refetch: refetchVariants });
    useVariantQuestions.mockReturnValue({ data: undefined, isPending: false, isError: false, refetch: vi.fn() });
    refetchVariants.mockResolvedValue({ data: { variants: [variant(10, 1, { revision: 4 })] } });
  });

  describe('задание без вариантов', () => {
    it('показывает вопрос с вариантами ответа и отметкой правильного', () => {
      renderPage();
      expect(screen.getByText('Вопрос 1')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Вариант 1 правильный' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Вариант 2 правильный' })).not.toBeChecked();
    });

    /** Машинный вопрос помечен, но не выделен цветом: десять из десяти превратят фон в фон. */
    it('машинный вопрос помечен', () => {
      useHomeworkQuestions.mockReturnValue({ data: [question({ aiGenerated: true })], isPending: false, isError: false });
      renderPage();
      expect(screen.getByText('Сгенерировано ИИ')).toBeInTheDocument();
    });

    /** Главное правило экрана: выключенные кнопки без объяснения читаются как поломка. */
    it('после первых ответов объясняет, почему нельзя править', () => {
      legacy({ status: 'PUBLISHED', hasAnswers: true });
      renderPage();
      expect(screen.getByText(/уже есть ответы учеников/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Удалить вопрос' })).not.toBeInTheDocument();
    });

    it('завершённое задание тоже только для чтения, но причина другая', () => {
      legacy({ status: 'COMPLETED', hasAnswers: false });
      renderPage();
      expect(screen.getByText(/не редактируется/)).toBeInTheDocument();
    });

    it('без правок кнопка сохранения выключена', () => {
      renderPage();
      expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
    });

    it('пустой список зовёт добавить вопрос', () => {
      useHomeworkQuestions.mockReturnValue({ data: [], isPending: false, isError: false });
      renderPage();
      expect(screen.getByText('Вопросов пока нет')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Добавить вопрос' })).toBeInTheDocument();
    });

    it('ошибку загрузки показывает с повтором', () => {
      useHomeworkQuestions.mockReturnValue({ data: undefined, isPending: false, isError: true, refetch: vi.fn() });
      renderPage();
      expect(screen.getByText(/Не удалось загрузить вопросы/)).toBeInTheDocument();
    });
  });

  describe('тест с вариантами (TEST-GEN-002)', () => {
    /** При одном варианте — прежний сценарий: без вкладок и обязательных шагов. */
    it('один вариант: вкладок нет, уровень «Не определено» у старого вопроса подписан словом', () => {
      asTest();
      useTestVariants.mockReturnValue({ data: { variants: [variant(10, 1)] }, isPending: false, isError: false, refetch: refetchVariants });
      useVariantQuestions.mockReturnValue({ data: [question()], isPending: false, isError: false, refetch: vi.fn() });
      renderPage();

      expect(screen.queryByRole('tablist', { name: 'Варианты теста' })).not.toBeInTheDocument();
      expect(screen.getAllByText('Не определено').length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: 'Заменить вопрос' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Добавить вариант/ }).length).toBeGreaterThan(0);
    });

    it('несколько вариантов: вкладки, сводка и предупреждение о несопоставимости', () => {
      asTest();
      useTestVariants.mockReturnValue({
        data: { variants: [variant(10, 1), variant(20, 2, { questionCount: 2, maxScore: 3 })], warnings: ['QUESTION_COUNT_DIFFERS', 'MAX_SCORE_DIFFERS'] },
        isPending: false, isError: false, refetch: refetchVariants,
      });
      useVariantQuestions.mockReturnValue({ data: [question()], isPending: false, isError: false, refetch: vi.fn() });
      renderPage();

      const tabs = screen.getByRole('tablist', { name: 'Варианты теста' });
      expect(within(tabs).getAllByRole('tab')).toHaveLength(2);
      expect(screen.getByText(/Варианты несопоставимы: в вариантах разное число вопросов, у вариантов разный максимальный балл/)).toBeInTheDocument();
      // Предупреждение не блокирует: «Сохранить» и прочее остаются доступными.
      expect(screen.getByRole('button', { name: 'Удалить вариант' })).toBeEnabled();
    });

    /** Переключение вкладок не теряет черновые правки, а «Сохранить» шлёт каждый вариант со своей ревизией. */
    it('правки держатся при переключении вкладок и сохраняются по вариантам с ревизией', async () => {
      const user = userEvent.setup();
      asTest();
      useTestVariants.mockReturnValue({
        data: { variants: [variant(10, 1, { revision: 3 }), variant(20, 2, { revision: 7 })] },
        isPending: false, isError: false, refetch: refetchVariants,
      });
      // Ответы стабильны между рендерами, как у настоящего кэша запросов.
      const first = { data: [question()], isPending: false, isError: false, refetch: vi.fn() };
      const second = { data: [question({ id: 2, text: 'Второй вариант' })], isPending: false, isError: false, refetch: vi.fn() };
      useVariantQuestions.mockImplementation((_homeworkId: number, variantId: number | null) => (variantId === 20 ? second : first));
      saveVariant.mockImplementation(async ({ variantId }: { variantId: number }) => [question({ id: variantId })]);
      renderPage();

      await user.click(screen.getByRole('radio', { name: 'Вариант 2 правильный' }));
      await user.click(screen.getByRole('tab', { name: /Вариант 2/ }));
      expect(screen.getByText('Второй вариант')).toBeInTheDocument();
      await user.click(screen.getByRole('radio', { name: 'Вариант 2 правильный' }));
      await user.click(screen.getByRole('tab', { name: /Вариант 1/ }));
      expect(screen.getByRole('radio', { name: 'Вариант 2 правильный' })).toBeChecked();

      await user.click(screen.getByRole('button', { name: 'Сохранить · 2' }));
      expect(saveVariant).toHaveBeenCalledWith(expect.objectContaining({ variantId: 10, body: expect.objectContaining({ expectedRevision: 3 }) }));
      expect(saveVariant).toHaveBeenCalledWith(expect.objectContaining({ variantId: 20, body: expect.objectContaining({ expectedRevision: 7 }) }));
    });

    it('чужая правка варианта не перезаписывается: конфликт с выбором', async () => {
      const user = userEvent.setup();
      asTest();
      useTestVariants.mockReturnValue({ data: { variants: [variant(10, 1)] }, isPending: false, isError: false, refetch: refetchVariants });
      useVariantQuestions.mockReturnValue({ data: [question()], isPending: false, isError: false, refetch: vi.fn() });
      saveVariant.mockRejectedValue(new ApiError(409, 'changed', 'HOMEWORK_VARIANT_REVISION_CHANGED', { revision: 4 }));
      renderPage();

      await user.click(screen.getByRole('radio', { name: 'Вариант 2 правильный' }));
      await user.click(screen.getByRole('button', { name: 'Сохранить' }));

      expect(await screen.findByText(/изменили в другом окне/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Показать актуальную версию' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Сохранить мои поверх' })).toBeInTheDocument();
      // Правка осталась в форме.
      expect(screen.getByRole('radio', { name: 'Вариант 2 правильный' })).toBeChecked();
    });

    /** У нового теста вариантов ещё нет: №1 сервер заводит при первой записи вопросов. */
    it('новый тест без вариантов: вопрос добавляется и сохраняется по адресу задания', async () => {
      const user = userEvent.setup();
      asTest();
      useTestVariants.mockReturnValue({ data: { variants: [] }, isPending: false, isSuccess: true, isError: false, refetch: refetchVariants });
      useHomeworkQuestions.mockReturnValue({ data: [], isPending: false, isError: false, refetch: vi.fn() });
      renderPage();

      await user.click(screen.getByRole('button', { name: 'Добавить вопрос' }));
      expect(screen.getByText('Вопрос 1')).toBeInTheDocument();
      // Вариантов нет — и адрес варианта не спрашивается.
      expect(useVariantQuestions).toHaveBeenLastCalledWith(5, null);
      expect(useHomeworkQuestions).toHaveBeenLastCalledWith(5);
    });

    /** Открытый учениками вариант заморожен, но уровень меняется отдельной командой. */
    it('у открытого варианта вопросы закрыты, а уровень меняется сразу', async () => {
      const user = userEvent.setup();
      asTest({ status: 'PUBLISHED' });
      useTestVariants.mockReturnValue({ data: { variants: [variant(10, 1, { locked: true })] }, isPending: false, isError: false, refetch: refetchVariants });
      useVariantQuestions.mockReturnValue({ data: [question()], isPending: false, isError: false, refetch: vi.fn() });
      renderPage();

      expect(screen.getByText(/уже открыли ученики/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Удалить вопрос' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('radio', { name: 'Сложный' }));
      expect(setDifficulty).toHaveBeenCalledWith({ questionId: 1, difficulty: 'HARD' }, expect.anything());
    });

    it('ручной выбор уровня — правка черновика с источником «вручную»', async () => {
      const user = userEvent.setup();
      asTest();
      useTestVariants.mockReturnValue({ data: { variants: [variant(10, 1)] }, isPending: false, isError: false, refetch: refetchVariants });
      useVariantQuestions.mockReturnValue({ data: [question()], isPending: false, isError: false, refetch: vi.fn() });
      saveVariant.mockResolvedValue([question({ difficulty: 'EASY', difficultySource: 'MANUAL' })]);
      renderPage();

      await user.click(screen.getByRole('radio', { name: 'Лёгкий' }));
      expect(setDifficulty).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Сохранить' }));
      const body = saveVariant.mock.calls[0][0].body;
      expect(body.questions[0]).toMatchObject({ difficulty: 'EASY', difficultySource: 'MANUAL', maxScore: 1 });
    });
  });
});
