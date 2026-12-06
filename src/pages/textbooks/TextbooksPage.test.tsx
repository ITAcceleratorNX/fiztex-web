import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TextbooksPage } from './TextbooksPage';

const openFile = vi.fn();
const bindingContent = vi.fn();

vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ error: vi.fn(), success: vi.fn() }) }));
vi.mock('@/lib/textbookFile', () => ({
  openTextbookFile: (input: unknown) => openFile(input),
  textbookFileName: (title: string) => `${title}.pdf`,
}));
vi.mock('@/lib/textbooksApi', () => ({ textbookBindingsApi: { content: (id: number) => bindingContent(id) } }));
vi.mock('@/hooks/queries', () => ({
  useTextbookBindingOptions: () => ({
    data: {
      years: [
        {
          id: 1,
          name: '2026–2027',
          current: true,
          periods: [{ id: 11, name: '2 четверть', current: true }],
          assignments: [{ subjectId: 10, subjectName: 'Физика', classId: 5, className: '9А', subgroups: [] }],
        },
      ],
    },
    isPending: false,
    isError: false,
  }),
  useTextbookBindings: () => ({
    data: [
      {
        id: 77,
        textbookId: 300,
        textbookTitle: 'Мякишев. Физика 9',
        textbookFormat: 'PDF',
        ownTextbook: false,
        subjectName: 'Физика',
        className: '9А',
        academicYearName: '2026–2027',
        academicPeriodName: '2 четверть',
        effectiveFrom: '2026-11-01',
        active: true,
      },
    ],
    isPending: false,
    isError: false,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  openFile.mockResolvedValue(undefined);
});

describe('TextbooksPage — учебники классов учителя', () => {
  it('только читает: ни назначения, ни завершения, а файл открывается через назначение', async () => {
    render(
      <MemoryRouter>
        <TextbooksPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/назначает администрация школы/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Добавить учебник|Назначить учебник/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Завершить использование' })).not.toBeInTheDocument();
    expect(screen.getByText('Действует')).toBeInTheDocument();

    // Чужой по библиотеке учебник (каталог школы) тоже открывается — через назначение класса.
    await userEvent.click(screen.getByRole('button', { name: 'Мякишев. Физика 9' }));
    await waitFor(() => expect(openFile).toHaveBeenCalledOnce());
    openFile.mock.calls[0][0].load();
    expect(bindingContent).toHaveBeenCalledWith(77);
  });
});
