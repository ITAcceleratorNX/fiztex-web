import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssignTextbookModal } from './AssignTextbookModal';

const createBindings = vi.fn();
const upload = vi.fn();

vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }) }));
vi.mock('@/hooks/queries', () => ({
  useUploadSchoolTextbook: () => ({ mutateAsync: upload, isPending: false }),
  useCheckSchoolTextbookDuplicate: () => ({ mutateAsync: vi.fn() }),
  useCreateTextbookBindings: () => ({ mutateAsync: createBindings, isPending: false }),
  useSchoolTextbookCatalog: () => ({ data: { content: [] }, isPending: false }),
}));

const OPTIONS = {
  years: [
    {
      id: 1,
      name: '2026–2027',
      current: true,
      periods: [{ id: 11, name: '2 четверть', current: true }],
      classes: [
        { id: 51, name: '5А', grade: '5', subgroups: [] },
        { id: 52, name: '5Б', grade: '5', subgroups: [] },
        { id: 61, name: '6А', grade: '6', subgroups: [] },
      ],
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  createBindings.mockResolvedValue({ created: [{ id: 1 }, { id: 2 }], skipped: [] });
});

describe('AssignTextbookModal', () => {
  it('назначает учебник из каталога всей параллели, не загружая файл заново', async () => {
    const onSaved = vi.fn();
    render(
      <AssignTextbookModal
        open
        onClose={vi.fn()}
        options={OPTIONS}
        subjects={[]}
        prefill={{}}
        initialTextbook={{ id: 300, title: 'Мякишев. Физика', subjectId: 10, subjectName: 'Физика' }}
        onSaved={onSaved}
      />,
    );

    expect(screen.getByRole('button', { name: 'Учебник' })).toHaveTextContent('Мякишев. Физика');
    await userEvent.click(screen.getByRole('button', { name: '5 кл.' }));
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(upload).not.toHaveBeenCalled();
    expect(createBindings).toHaveBeenCalledWith({
      textbookId: 300,
      academicYearId: 1,
      academicPeriodIds: [11],
      targets: [{ classId: 51 }, { classId: 52 }],
    });
    expect(onSaved).toHaveBeenCalledWith({ yearId: 1, period: '11', subjectId: 10, classIds: [51, 52] });
  });
});
