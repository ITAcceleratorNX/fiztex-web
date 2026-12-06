import { useState } from 'react';
import textbookIcon from '@/assets/textbook.svg';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, TableCell, TableHead } from '@/components/ui/DataTable';
import { FileTypeBadge } from '@/components/ui/FileTypeBadge';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock';
import { useToast } from '@/context/ToastContext';
import {
  useArchiveSchoolTextbook,
  useDeleteSchoolTextbook,
  useRestoreSchoolTextbook,
  useSchoolTextbookCatalog,
} from '@/hooks/queries';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ApiError } from '@/lib/api';
import { pluralRu } from '@/lib/format';
import { openTextbookFile, textbookFileName } from '@/lib/textbookFile';
import { TEXTBOOK_STATUS_LABEL, catalogActions, type Option } from '@/lib/textbookModel';
import { schoolTextbooksApi, type Textbook, type TextbookStatus } from '@/lib/textbooksApi';

const PAGE_SIZE = 25;

const STATUS_TONE: Record<string, BadgeTone> = { ACTIVE: 'green', ARCHIVED: 'gray', BLOCKED: 'red' };

type Pending = { textbook: Textbook; action: 'archive' | 'remove' };

/**
 * Каталог учебников школы — сами файлы, а не где они действуют.
 *
 * Строка говорит, скольким классам учебник назначен сегодня (`activeBindingCount` считает
 * сервер). Архив гасит назначения у всех классов сегодняшним днём — поэтому он спрашивает,
 * назвав число классов. Удалить можно только ни разу не назначенный учебник: у назначенного
 * есть история уроков, его убирают в архив.
 */
export function SchoolTextbookCatalog({
  subjects,
  onAssign,
}: {
  subjects: Option[];
  onAssign: (textbook: Textbook) => void;
}) {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300);
  const [subjectId, setSubjectId] = useState('');
  const [status, setStatus] = useState<TextbookStatus | ''>('ACTIVE');
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);

  const catalog = useSchoolTextbookCatalog({
    query: debouncedQuery,
    subjectId: subjectId ? Number(subjectId) : undefined,
    status: status || undefined,
    page,
    size: PAGE_SIZE,
  });
  const archive = useArchiveSchoolTextbook();
  const restore = useRestoreSchoolTextbook();
  const remove = useDeleteSchoolTextbook();
  const books = catalog.data?.content ?? [];

  async function run(action: () => Promise<unknown>, success: string, failure: string) {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : failure);
    }
  }

  async function confirm() {
    if (!pending?.textbook.id) return;
    const id = pending.textbook.id;
    if (pending.action === 'archive') {
      await run(() => archive.mutateAsync(id), 'Учебник убран в архив', 'Не удалось убрать учебник в архив');
    } else {
      await run(() => remove.mutateAsync(id), 'Учебник удалён', 'Не удалось удалить учебник');
    }
    setPending(null);
  }

  async function open(book: Textbook) {
    try {
      await openTextbookFile({
        load: () => schoolTextbooksApi.content(book.id as number),
        format: book.format,
        fileName: textbookFileName(book.title, book.format),
      });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Не удалось открыть учебник');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchInput
          className="w-72"
          value={query}
          aria-label="Поиск по названию"
          placeholder="Название учебника"
          onChange={(value) => {
            setQuery(value);
            setPage(0);
          }}
        />
        <FilterSelect
          label="Предмет"
          className="w-60"
          value={subjectId}
          onChange={(value) => {
            setSubjectId(value);
            setPage(0);
          }}
        >
          <option value="">Все предметы</option>
          {subjects.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label="Состояние"
          className="w-44"
          value={status}
          onChange={(value) => {
            setStatus(value as TextbookStatus | '');
            setPage(0);
          }}
        >
          <option value="ACTIVE">Используются</option>
          <option value="ARCHIVED">В архиве</option>
          <option value="">Все</option>
        </FilterSelect>
      </div>

      {catalog.isError ? (
        <ErrorBlock message="Не удалось загрузить каталог" onRetry={() => void catalog.refetch()} />
      ) : catalog.isPending ? (
        <LoadingBlock label="Загружаем каталог…" />
      ) : books.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line">
          <EmptyBlock
            icon={<img src={textbookIcon} alt="" className="size-6" />}
            title="В каталоге пока нет таких учебников"
            description="Учебник попадает в каталог, когда его загружают через «Назначить учебник»"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <DataTable label="Каталог учебников" appearance="registry">
            <thead>
              <tr>
                <TableHead>Тип</TableHead>
                <TableHead>Название</TableHead>
                <TableHead>Предмет</TableHead>
                <TableHead>Классы сейчас</TableHead>
                <TableHead>Состояние</TableHead>
                <TableHead>
                  <span className="sr-only">Действия</span>
                </TableHead>
              </tr>
            </thead>
            <tbody>
              {books.map((book) => {
                const actions = catalogActions(book);
                const active = book.activeBindingCount ?? 0;
                return (
                  <tr key={book.id}>
                    <TableCell>
                      <FileTypeBadge format={book.format} />
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => void open(book)}
                        className="text-left font-medium text-slate-900 transition hover:text-navy-700 hover:underline"
                      >
                        {book.title}
                      </button>
                      {book.ownerName && (
                        <p className="text-xs text-slate-400">Загружал учитель {book.ownerName}</p>
                      )}
                    </TableCell>
                    <TableCell>{book.subjectName}</TableCell>
                    <TableCell>
                      {active > 0 ? `${active} ${pluralRu(active, ['класс', 'класса', 'классов'])}` : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge tone={STATUS_TONE[book.status ?? ''] ?? 'gray'}>
                        {TEXTBOOK_STATUS_LABEL[book.status ?? ''] ?? book.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <ActionMenu
                        label={`Действия с учебником «${book.title}»`}
                        placement="viewport"
                        items={[
                          ...(book.status === 'ACTIVE'
                            ? [{ label: 'Назначить классам', onSelect: () => onAssign(book) }]
                            : []),
                          ...(actions.restore
                            ? [
                                {
                                  label: 'Вернуть из архива',
                                  onSelect: () =>
                                    void run(
                                      () => restore.mutateAsync(book.id as number),
                                      'Учебник снова в каталоге',
                                      'Не удалось вернуть учебник',
                                    ),
                                },
                              ]
                            : []),
                          ...(actions.archive
                            ? [{ label: 'Убрать в архив', onSelect: () => setPending({ textbook: book, action: 'archive' }) }]
                            : []),
                          ...(actions.remove
                            ? [
                                {
                                  label: 'Удалить',
                                  danger: true,
                                  onSelect: () => setPending({ textbook: book, action: 'remove' }),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </TableCell>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
          <Pagination
            page={page}
            totalPages={catalog.data?.totalPages ?? 1}
            totalElements={catalog.data?.totalElements ?? books.length}
            pageSize={PAGE_SIZE}
            itemForms={['учебника', 'учебников', 'учебников']}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        open={pending != null}
        onClose={() => setPending(null)}
        onConfirm={() => void confirm()}
        loading={archive.isPending || remove.isPending}
        danger
        {...(pending?.action === 'remove'
          ? {
              title: 'Удалить учебник',
              confirmLabel: 'Удалить',
              message: `Учебник «${pending.textbook.title}» ни разу не назначали классам — он удалится из каталога.`,
            }
          : {
              title: 'Убрать в архив',
              confirmLabel: 'Убрать в архив',
              message: pending ? archiveMessage(pending.textbook) : null,
            })}
      />
    </div>
  );
}

function archiveMessage(book: Textbook): string {
  const active = book.activeBindingCount ?? 0;
  const head = `Учебник «${book.title}» перестанет назначаться классам.`;
  if (active === 0) return head;
  return `${head} Сейчас он у ${active} ${pluralRu(active, ['класса', 'классов', 'классов'])}: сегодняшние уроки его сохранят, с завтрашнего дня он пропадёт. Прошедшие уроки остаются с учебником.`;
}
