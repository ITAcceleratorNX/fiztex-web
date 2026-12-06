import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import textbookIcon from '@/assets/textbook.svg';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { EmptyBlock, ErrorBlock } from '@/components/ui/StateBlock';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { useToast } from '@/context/ToastContext';
import {
  useDeleteTextbookBinding,
  useSchoolSubjects,
  useSchoolTextbookBindings,
  useSchoolTextbookOptions,
  useTerminateTextbookBinding,
} from '@/hooks/queries';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ApiError } from '@/lib/api';
import {
  WHOLE_YEAR,
  bindingClassLabel,
  bindingPeriodLabel,
  defaultPeriodId,
  defaultYear,
  findYear,
  schoolClassOptions,
  todayIso,
  type Option,
} from '@/lib/textbookModel';
import { schoolTextbooksApi, type BindingFilters, type Textbook, type TextbookBinding } from '@/lib/textbooksApi';
import { AssignTextbookModal, type SavedBinding } from './AssignTextbookModal';
import { SchoolTextbookCatalog } from './SchoolTextbookCatalog';
import { ALL_PERIODS, numberParam, pickOption, useFilterParams } from './textbookFilters';
import { TEXTBOOK_TABLE_COLUMNS, TextbookBindingsHeader, TextbookBindingsRows } from './TextbookBindingsTable';

type Tab = 'bindings' | 'catalog';
type PendingAction = { binding: TextbookBinding; action: 'terminate' | 'remove' };

/**
 * Учебники школы — раздел администрации (школьный каталог, V179).
 *
 * Учебник загружается в школу **один раз** и назначается классам отсюда: раньше каждый
 * учитель грузил свою копию и привязывал её сам, и у параллели набиралось по копии от
 * каждого учителя. Учителю остался просмотр учебников своих классов (`/textbooks`).
 *
 * Две вкладки: «Назначения» — где учебники действуют (строка — «учебник → класс → период»,
 * её и завершают), «Каталог» — сами файлы: архив гасит назначения у всех классов,
 * удаляется только ни разу не назначенный.
 */
export function SchoolTextbooksPage() {
  useDocumentTitle('Учебники школы');
  const toast = useToast();
  const [params] = useSearchParams();
  const patch = useFilterParams();
  const tab: Tab = params.get('tab') === 'catalog' ? 'catalog' : 'bindings';

  const optionsQuery = useSchoolTextbookOptions();
  const options = optionsQuery.data;
  const subjectsQuery = useSchoolSubjects('ACTIVE');
  const subjects: Option[] = (subjectsQuery.data ?? []).map((subject) => ({
    value: String(subject.id),
    label: subject.name,
  }));

  const year = findYear(options, numberParam(params.get('year'))) ?? defaultYear(options);
  const periods = year?.periods ?? [];
  const periodParam = params.get('period');
  const periodId =
    periodParam === ALL_PERIODS
      ? undefined
      : (periods.find((period) => period.id === numberParam(periodParam))?.id ?? defaultPeriodId(year));
  const subjectId = pickOption(subjects, params.get('subject'));
  const classes = schoolClassOptions(year);
  const classId = pickOption(classes, params.get('class'));

  const filters: BindingFilters | null =
    tab === 'bindings' && year?.id != null
      ? { academicYearId: year.id, academicPeriodId: periodId, subjectId, classId }
      : null;
  const bindingsQuery = useSchoolTextbookBindings(filters);
  const rows = bindingsQuery.data ?? [];

  const [assigning, setAssigning] = useState<{ textbook: Textbook | null } | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const terminate = useTerminateTextbookBinding();
  const remove = useDeleteTextbookBinding();

  /** После сохранения таблица встаёт на то, что только что назначили. */
  function showSaved(saved: SavedBinding) {
    patch({
      tab: undefined,
      year: String(saved.yearId),
      period: saved.period === WHOLE_YEAR ? ALL_PERIODS : saved.period,
      subject: String(saved.subjectId),
      class: saved.classIds.length === 1 ? String(saved.classIds[0]) : undefined,
    });
  }

  async function confirmPending() {
    if (!pending?.binding.id) return;
    const { binding, action } = pending;
    try {
      if (action === 'terminate') {
        await terminate.mutateAsync(binding.id as number);
        toast.success('Использование завершено');
      } else {
        await remove.mutateAsync(binding.id as number);
        toast.success('Назначение отменено');
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Не удалось изменить назначение');
      void bindingsQuery.refetch();
    } finally {
      setPending(null);
    }
  }

  const loading = optionsQuery.isPending || (filters != null && bindingsQuery.isPending);
  const failed = optionsQuery.isError || bindingsQuery.isError;
  const addButton = (
    <Button icon={<Plus className="size-4" />} onClick={() => setAssigning({ textbook: null })} disabled={!options}>
      Назначить учебник
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Учебники школы</h1>
          <p className="mt-1 text-sm text-slate-500">
            Учебник загружается один раз и назначается классам. Учителя видят учебники своих классов.
          </p>
        </div>
        {addButton}
      </div>

      <Tabs value={tab} onValueChange={(next) => patch({ tab: next === 'catalog' ? 'catalog' : undefined })}>
        <TabsList>
          <TabsTrigger value="bindings">Назначения</TabsTrigger>
          <TabsTrigger value="catalog">Каталог</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'catalog' ? (
        <SchoolTextbookCatalog subjects={subjects} onAssign={(textbook) => setAssigning({ textbook })} />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Учебный год"
              className="w-44"
              value={year?.id != null ? String(year.id) : ''}
              disabled={!options}
              onChange={(value) => patch({ year: value, period: undefined, class: undefined })}
            >
              {(options?.years ?? []).map((item) => (
                <option key={item.id} value={String(item.id)}>
                  {item.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Период"
              className="w-44"
              value={periodId != null ? String(periodId) : ALL_PERIODS}
              disabled={!options}
              onChange={(value) => patch({ period: value })}
            >
              <option value={ALL_PERIODS}>Все периоды</option>
              {periods.map((period) => (
                <option key={period.id} value={String(period.id)}>
                  {period.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Предмет"
              className="w-60"
              value={subjectId != null ? String(subjectId) : ''}
              disabled={subjectsQuery.isPending}
              onChange={(value) => patch({ subject: value || undefined })}
            >
              <option value="">Все предметы</option>
              {subjects.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Класс"
              className="w-40"
              value={classId != null ? String(classId) : ''}
              disabled={!options}
              onChange={(value) => patch({ class: value || undefined })}
            >
              <option value="">Все классы</option>
              {classes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </FilterSelect>
          </div>

          <section
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft"
            role="table"
            aria-label="Назначения учебников"
          >
            {failed ? (
              <ErrorBlock
                message="Не удалось загрузить назначения"
                onRetry={() => {
                  void optionsQuery.refetch();
                  void bindingsQuery.refetch();
                }}
              />
            ) : loading ? (
              <div className="overflow-x-auto">
                <div className="min-w-textbook-table">
                  <TextbookBindingsHeader />
                  <TableSkeleton columns={TEXTBOOK_TABLE_COLUMNS} label="Загрузка назначений" />
                </div>
              </div>
            ) : rows.length === 0 ? (
              <EmptyBlock
                icon={<img src={textbookIcon} alt="" className="size-6" />}
                title="По выбранным фильтрам назначений пока нет"
                description="Назначьте учебник классам или измените фильтры"
                action={addButton}
              />
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-textbook-table">
                  <TextbookBindingsHeader />
                  <TextbookBindingsRows
                    rows={rows}
                    today={todayIso()}
                    loadFile={(binding) => schoolTextbooksApi.content(binding.textbookId as number)}
                    onTerminate={(binding) => setPending({ binding, action: 'terminate' })}
                    onRemove={(binding) => setPending({ binding, action: 'remove' })}
                  />
                </div>
              </div>
            )}
          </section>
        </>
      )}

      <AssignTextbookModal
        open={assigning != null}
        onClose={() => setAssigning(null)}
        options={options}
        subjects={subjects}
        prefill={{ yearId: year?.id, periodId, subjectId, classId }}
        initialTextbook={assigning?.textbook}
        onSaved={showSaved}
      />

      <ConfirmDialog
        open={pending != null}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmPending()}
        loading={terminate.isPending || remove.isPending}
        danger
        {...(pending?.action === 'remove'
          ? {
              title: 'Отменить назначение',
              confirmLabel: 'Отменить назначение',
              cancelLabel: 'Не отменять',
              message: <RemoveMessage binding={pending.binding} />,
            }
          : {
              title: 'Завершить использование',
              confirmLabel: 'Завершить',
              message: pending ? <TerminateMessage binding={pending.binding} /> : null,
            })}
      />
    </div>
  );
}

function TerminateMessage({ binding }: { binding: TextbookBinding }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-15 font-medium text-slate-900">
        Завершить использование учебника «{binding.textbookTitle}» для {bindingClassLabel(binding)}?
      </p>
      <p className="text-sm text-slate-500">
        Сегодняшние уроки учебник сохранят, с завтрашнего дня он пропадёт у класса. Учебник останется в
        каталоге школы.
      </p>
    </div>
  );
}

function RemoveMessage({ binding }: { binding: TextbookBinding }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-15 font-medium text-slate-900">
        Отменить назначение учебника «{binding.textbookTitle}» для {bindingClassLabel(binding)}?
      </p>
      <p className="text-sm text-slate-500">
        {bindingPeriodLabel(binding)} ещё не начался, по учебнику не было ни одного урока — назначение
        удалится целиком.
      </p>
    </div>
  );
}
