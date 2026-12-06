import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SchoolTextbookCatalog } from './SchoolTextbookCatalog';

const archive = vi.fn();
const remove = vi.fn();
const success = vi.fn();

vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ error: vi.fn(), success }) }));
vi.mock('@/lib/textbookFile', () => ({ openTextbookFile: vi.fn(), textbookFileName: vi.fn() }));
vi.mock('@/lib/textbooksApi', () => ({ schoolTextbooksApi: { content: vi.fn() } }));
vi.mock('@/hooks/queries', () => ({
  useSchoolTextbookCatalog: () => ({
    data: {
      content: [
        { id: 1, title: 'Мякишев. Физика 10', subjectName: 'Физика', format: 'PDF', status: 'ACTIVE', activeBindingCount: 3, totalBindingCount: 5 },
        { id: 2, title: 'Новый, не назначен', subjectName: 'Физика', format: 'PDF', status: 'ACTIVE', activeBindingCount: 0, totalBindingCount: 0 },
      ],
      totalPages: 1,
      totalElements: 2,
    },
    isPending: false,
    isError: false,
  }),
  useArchiveSchoolTextbook: () => ({ mutateAsync: archive, isPending: false }),
  useRestoreSchoolTextbook: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteSchoolTextbook: () => ({ mutateAsync: remove, isPending: false }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  archive.mockResolvedValue({});
  remove.mockResolvedValue(undefined);
});

function rowOf(title: string) {
  return screen.getByRole('button', { name: title }).closest('tr') as HTMLElement;
}

describe('SchoolTextbookCatalog', () => {
  it('архив называет, у скольких классов учебник пропадёт', async () => {
    render(<SchoolTextbookCatalog subjects={[]} onAssign={vi.fn()} />);
    expect(within(rowOf('Мякишев. Физика 10')).getByText('3 класса')).toBeInTheDocument();

    await userEvent.click(within(rowOf('Мякишев. Физика 10')).getByRole('button', { name: /Действия/ }));
    expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Убрать в архив' }));

    expect(screen.getByText(/Сейчас он у 3 классов/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Убрать в архив' }));
    expect(archive).toHaveBeenCalledWith(1);
    expect(success).toHaveBeenCalledWith('Учебник убран в архив');
  });

  it('ни разу не назначенный учебник удаляется, а «Назначить классам» открывает окно на нём', async () => {
    const onAssign = vi.fn();
    render(<SchoolTextbookCatalog subjects={[]} onAssign={onAssign} />);
    const row = rowOf('Новый, не назначен');

    await userEvent.click(within(row).getByRole('button', { name: /Действия/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Назначить классам' }));
    expect(onAssign).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));

    await userEvent.click(within(row).getByRole('button', { name: /Действия/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Удалить' }));
    await userEvent.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(remove).toHaveBeenCalledWith(2);
  });
});
