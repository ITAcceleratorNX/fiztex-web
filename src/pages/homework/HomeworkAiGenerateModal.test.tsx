import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeworkAiGenerateModal } from './HomeworkAiGenerateModal';

const useHomeworkAiQuota = vi.fn();
const useLessonMaterials = vi.fn();
const useHomeworkAiJob = vi.fn();

vi.mock('@/context/ToastContext', () => ({
  useToast: () => ({ push: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

const idleMutation = () => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn().mockResolvedValue({ id: 1 }),
  isPending: false,
});

vi.mock('@/hooks/queries', () => ({
  useHomeworkAiQuota: (...args: unknown[]) => useHomeworkAiQuota(...args),
  useLessonMaterials: (...args: unknown[]) => useLessonMaterials(...args),
  useHomeworkAiJob: (...args: unknown[]) => useHomeworkAiJob(...args),
  useLesson: () => ({ data: { id: 1, topic: 'Плотность вещества' } }),
  useStartHomeworkAiGeneration: () => startMutation,
  useApplyHomeworkAiResult: () => idleMutation(),
}));

let startMutation = idleMutation();

function renderModal(props: Partial<Parameters<typeof HomeworkAiGenerateModal>[0]> = {}) {
  render(
    <HomeworkAiGenerateModal
      open
      onClose={vi.fn()}
      homeworkId={5}
      lessonId={1}
      kind="MATERIAL"
      onWriteManually={vi.fn()}
      onAwaitingDecision={vi.fn()}
      {...props}
    />,
  );
}

describe('HomeworkAiGenerateModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    startMutation = idleMutation();
    useHomeworkAiQuota.mockReturnValue({
      data: { enabled: true, dailyCallQuota: 50, callsUsed: 3, remaining: 47 },
    });
    useLessonMaterials.mockReturnValue({
      data: [{ id: 10, kind: 'FILE', fileName: 'конспект.pdf' }],
      isPending: false,
    });
    useHomeworkAiJob.mockReturnValue({ data: undefined });
  });

  /**
   * Задача создана, но опрос ещё ничего о ней не вернул. Найдено в браузере: в эту
   * паузу окно показывало пустоту и одну кнопку «Закрыть» — учитель видел не
   * ожидание, а поломку.
   */
  it('между запуском и первым ответом опроса показывает ожидание, а не пустоту', async () => {
    const user = userEvent.setup();
    useHomeworkAiJob.mockReturnValue({ data: undefined });
    renderModal();

    await user.click(screen.getByRole('button', { name: /Сгенерировать/ }));

    expect(await screen.findByText('Начинаю…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Закрыть' })).not.toBeInTheDocument();
  });

  /** Внезапный отказ по лимиту хуже заметного счётчика — остаток виден всегда. */
  it('показывает остаток квоты до запуска', () => {
    renderModal();
    expect(screen.getByText(/Осталось 47 обращений к ИИ из 50/)).toBeInTheDocument();
  });

  it('исчерпанная квота выключает кнопку и объясняет, что делать', () => {
    useHomeworkAiQuota.mockReturnValue({
      data: { enabled: true, dailyCallQuota: 50, callsUsed: 50, remaining: 0 },
    });
    renderModal();

    expect(screen.getByRole('button', { name: /Сгенерировать/ })).toBeDisabled();
    expect(screen.getByText(/Лимит обращений к ИИ на сегодня исчерпан/)).toBeInTheDocument();
  });

  /** Материалы предложены все: учитель приложил их к уроку именно ради этого. */
  it('материалы урока отмечены по умолчанию', () => {
    renderModal();
    expect(screen.getByRole('checkbox', { name: /конспект.pdf/ })).toBeChecked();
  });

  it('без материалов объясняет, что генерация всё равно возможна', () => {
    useLessonMaterials.mockReturnValue({ data: [], isPending: false });
    renderModal();
    expect(screen.getByText('У урока нет материалов')).toBeInTheDocument();
  });

  /** Задание вне урока генерировать нечем — и это сказано до нажатия, а не после отказа. */
  it('для задания вне урока предупреждает и выключает кнопку', () => {
    renderModal({ lessonId: null });
    expect(screen.getByText(/генерация работает только для заданий из урока/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Сгенерировать/ })).toBeDisabled();
  });

  it('у теста спрашивает состав по сложности, открытые и число вариантов, тема — из урока', () => {
    renderModal({ kind: 'TEST' });
    expect(screen.getByLabelText('Лёгких')).toBeInTheDocument();
    expect(screen.getByLabelText('Средних')).toBeInTheDocument();
    expect(screen.getByLabelText('Сложных')).toBeInTheDocument();
    expect(screen.getByText('Из них открытых')).toBeInTheDocument();
    expect(screen.getByLabelText('Вариантов')).toBeInTheDocument();
    expect(screen.getByLabelText('Тема')).toHaveValue('Плотность вещества');
  });

  /** Критерий ТЗ: 5/3/4 → 12 вопросов в каждом из вариантов, одним запросом. */
  it('5 лёгких, 3 средних, 4 сложных в трёх вариантах уходят одним запросом', async () => {
    const user = userEvent.setup();
    renderModal({ kind: 'TEST' });
    for (const [label, value] of [['Лёгких', '5'], ['Средних', '3'], ['Сложных', '4'], ['Вариантов', '3']] as const) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), value);
    }
    expect(screen.getByText(/Всего 12 в варианте/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Сгенерировать/ }));
    expect(startMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      input: expect.objectContaining({
        kind: 'TEST',
        difficultyMix: { easy: 5, medium: 3, hard: 4 },
        questionCount: 12,
        variantCount: 3,
        topic: 'Плотность вещества',
      }),
    }));
  });

  it('пустой состав и открытых больше общего числа не запускаются, причина под полем', async () => {
    const user = userEvent.setup();
    renderModal({ kind: 'TEST' });
    for (const label of ['Лёгких', 'Средних', 'Сложных']) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), '0');
    }
    expect(screen.getByText('Укажите хотя бы один вопрос')).toBeInTheDocument();
    expect(screen.getByText('Открытых не может быть больше, чем вопросов')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Сгенерировать/ })).toBeDisabled();
  });

  it('генерация в выбранный вариант уходит с его id, без числа вариантов', async () => {
    const user = userEvent.setup();
    renderModal({ kind: 'TEST', variant: { id: 77, position: 2 } });
    expect(screen.queryByLabelText('Вариантов')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Сгенерировать/ }));
    const input = (startMutation.mutateAsync.mock.calls[0][0] as { input: Record<string, unknown> }).input;
    expect(input.variantId).toBe(77);
    expect(input.variantCount).toBeUndefined();
  });

  /**
   * Главная ветка задачи AIHW-R: работа учителя не заменяется молча, выбор делает он.
   */
  /**
   * Раньше выбор предлагался прямо здесь — и вслепую: содержимое результата это окно
   * показать не может. Теперь оно уступает место экрану сравнения.
   */
  it('результат, ждущий решения, передаёт ход экрану сравнения', async () => {
    const onAwaitingDecision = vi.fn();
    useHomeworkAiJob.mockReturnValue({
      data: {
        id: 7,
        homeworkId: 5,
        kind: 'MATERIAL',
        status: 'DONE',
        applied: false,
        awaitingDecision: true,
      },
    });
    renderModal({ onAwaitingDecision });

    await vi.waitFor(() => expect(onAwaitingDecision).toHaveBeenCalledOnce());
    expect(screen.queryByRole('button', { name: 'Заменить мой текст' })).not.toBeInTheDocument();
  });
});
