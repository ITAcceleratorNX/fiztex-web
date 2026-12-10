import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestAiJob } from '@/lib/testTemplateApi';
import { ApiError } from '@/lib/api';
import { GenerateWorkspaceTestModal } from './GenerateWorkspaceTestModal';

const state = vi.hoisted(() => ({ overview: vi.fn(), source: vi.fn(), start: vi.fn(), classTextbooks: vi.fn() }));
vi.mock('@/hooks/queries', () => ({
  useTestAiOverview: () => state.overview(),
  usePreparationAiSource: (...args: unknown[]) => state.source(...args),
  useClassTextbooks: (...args: unknown[]) => state.classTextbooks(...args),
  useStartTestAiGeneration: () => ({ mutateAsync: state.start, isPending: false }),
}));
vi.mock('@/components/workspace/WorkspaceMaterialPickerModal', () => ({
  WorkspaceMaterialPickerModal: ({ onConfirm, onClose }: { onConfirm: (items: unknown[]) => void; onClose: () => void }) =>
    <button onClick={() => { onConfirm([{ id: 12, title: 'Механика', type: 'TEXTBOOK' }]); onClose(); }}>Выбрать учебник</button>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.overview.mockReturnValue({ data: { aiEnabled: true, remainingCalls: 10 }, refetch: vi.fn() });
  state.source.mockReturnValue({ data: undefined, isPending: false });
  state.classTextbooks.mockReturnValue({ choices: [{ bindingId: 77, textbookId: 9, title: 'Физика 7 (каталог)',
    subjectName: 'Физика', format: 'PDF', classes: '7А, 7Б' }], isPending: false, isError: false, refetch: vi.fn() });
  state.start.mockResolvedValue({ id: 5, status: 'PENDING' });
});

function renderModal(initialTopic = 'Механика') {
  const onUse = vi.fn();
  const onClose = vi.fn();
  render(<GenerateWorkspaceTestModal initialTopic={initialTopic} subjectId={1} onUse={onUse} onClose={onClose} />);
  return { onUse, onClose };
}

const resultJob: TestAiJob = {
  id: 5, status: 'DONE', subjectId: 1, request: { topic: 'Механика', questionCount: 1, openQuestionCount: 1 },
  result: { questions: [{ type: 'OPEN_TEXT', text: 'Что такое инерция?', referenceAnswer: 'Сохранение скорости.', maxScore: 1, aiGenerated: true }] },
};

describe('GenerateWorkspaceTestModal', () => {
  it('отделяет исходный текст от пожеланий учителя и передаёт предмет', async () => {
    const user = userEvent.setup();
    renderModal('Реакции');
    await user.click(screen.getByRole('radio', { name: 'По тексту' }));
    expect(screen.getByRole('button', { name: 'Сгенерировать' })).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: /Исходный текст/ }), 'Водород реагирует с кислородом.');
    await user.type(screen.getByRole('textbox', { name: 'Пожелания к вопросам' }), 'Проверь знание коэффициентов');
    await user.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledWith({ body: expect.objectContaining({
      subjectId: 1, sourceText: 'Водород реагирует с кислородом.', teacherPrompt: 'Проверь знание коэффициентов',
    }), key: expect.any(String) }));
  });

  it('отправляет тему и параметры без урока и ДЗ, не применяя результат автоматически', async () => {
    const user = userEvent.setup();
    const { onUse } = renderModal();
    await user.type(screen.getByRole('textbox', { name: 'Для кого' }), '7 класс');
    await user.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledWith({ body: {
      topic: 'Механика', audience: '7 класс', language: 'ru', teacherPrompt: '', questionCount: 10, openQuestionCount: 2, subjectId:1,
    }, key: expect.any(String) }));
    expect(onUse).not.toHaveBeenCalled();
  });

  it('проверяет количество и пустую тему до запроса', async () => {
    const user = userEvent.setup();
    renderModal('');
    expect(screen.getByRole('button', { name: 'Сгенерировать' })).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Тема теста' }), 'Механика');
    const count = screen.getByRole('spinbutton', { name: 'Всего вопросов' });
    await user.clear(count);
    await user.type(count, '31');
    expect(screen.getByText('Укажите от 1 до 30 вопросов.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сгенерировать' })).toBeDisabled();
    expect(state.start).not.toHaveBeenCalled();
  });

  it('передаёт выбранный источник и диапазон PDF без привязки к уроку', async () => {
    const user = userEvent.setup();
    state.source.mockReturnValue({ data: { pageNavigation: true, pageCount: 100, maxPages: 30 } });
    renderModal();
    await user.click(screen.getByRole('radio', { name: 'По учебнику' }));
    await user.click(screen.getByRole('button', { name: 'Свой учебник из рабочего пространства' }));
    await user.click(screen.getByRole('button', { name: 'Выбрать учебник' }));
    expect(screen.getByRole('button', { name: 'Сгенерировать' })).toBeDisabled();
    await user.type(screen.getByRole('spinbutton', { name: 'Со страницы' }), '5');
    await user.type(screen.getByRole('spinbutton', { name: 'По страницу' }), '10');
    await user.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledWith({ body: expect.objectContaining({
      sourceType: 'TEXTBOOK', workspaceItemId: 12, pageFrom: 5, pageTo: 10,
    }), key: expect.any(String) }));
  });

  it('учебник класса из каталога школы уходит по назначению вместе со страницами', async () => {
    const user = userEvent.setup();
    state.source.mockImplementation((_type: unknown, ref: unknown) => ({
      data: ref ? { pageNavigation: true, pageCount: 120, maxPages: 30 } : undefined, isPending: false }));
    renderModal();
    await user.click(screen.getByRole('radio', { name: 'По учебнику' }));
    expect(state.classTextbooks).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole('button', { name: 'Учебник класса' }));
    await user.click(screen.getByRole('option', { name: /Физика 7 \(каталог\)/ }));
    expect(state.source).toHaveBeenLastCalledWith('TEXTBOOK', { bindingId: 77 });
    await user.type(screen.getByRole('spinbutton', { name: 'Со страницы' }), '40');
    await user.type(screen.getByRole('spinbutton', { name: 'По страницу' }), '44');
    await user.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    await waitFor(() => expect(state.start).toHaveBeenCalled());
    const body = state.start.mock.calls[0][0].body;
    expect(body).toMatchObject({ sourceType: 'TEXTBOOK', bindingId: 77, pageFrom: 40, pageTo: 44 });
    expect(body).not.toHaveProperty('workspaceItemId');
  });

  it('восстанавливает готовый результат и переносит его только по кнопке', async () => {
    state.overview.mockReturnValue({ data: { aiEnabled: true, remainingCalls: 9, latestJob: resultJob } });
    const user = userEvent.setup();
    const { onUse, onClose } = renderModal();
    expect(screen.getByText('Что такое инерция?')).toBeInTheDocument();
    expect(onUse).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Использовать вопросы' }));
    expect(onUse).toHaveBeenCalledWith(resultJob);
    expect(onClose).toHaveBeenCalled();
  });

  it('разрешает закрыть окно работающей генерации и блокирует повторный запуск', async () => {
    state.overview.mockReturnValue({ data: { aiEnabled: true, remainingCalls: 9, latestJob: { status: 'RUNNING', phase: 'CALLING_MODEL' } } });
    const user = userEvent.setup();
    const { onClose } = renderModal();
    expect(screen.getByText('Окно можно закрыть — результат сохранится и дождётся вас.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сгенерировать' })).toBeDisabled();
    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Закрыть' }).at(-1)!);
    expect(onClose).toHaveBeenCalled();
  });

  it('повторяет неясный сетевой ответ с тем же ключом и не теряет введённую тему', async () => {
    state.start.mockRejectedValue(new ApiError(503, 'Сервис недоступен'));
    const user = userEvent.setup();
    renderModal();
    await user.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервис недоступен');
    await user.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledTimes(2));
    expect(state.start.mock.calls[0][0].key).toBe(state.start.mock.calls[1][0].key);
    expect(screen.getByRole('textbox', { name: 'Тема теста' })).toHaveValue('Механика');
  });

  it('при исчерпанном лимите позволяет взять уже готовые вопросы', () => {
    state.overview.mockReturnValue({ data: { aiEnabled: true, remainingCalls: 0, latestJob: resultJob } });
    renderModal();
    expect(screen.getByRole('button', { name: 'Сгенерировать заново' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Использовать вопросы' })).toBeEnabled();
  });
});
