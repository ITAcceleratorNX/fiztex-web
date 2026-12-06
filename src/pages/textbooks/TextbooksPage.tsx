import { useSearchParams } from 'react-router-dom';
import textbookIcon from '@/assets/textbook.svg';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { EmptyBlock, ErrorBlock } from '@/components/ui/StateBlock';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { useTextbookBindingOptions, useTextbookBindings } from '@/hooks/queries';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { classOptions, defaultPeriodId, defaultYear, findYear, subjectOptions, todayIso } from '@/lib/textbookModel';
import { textbookBindingsApi, type BindingFilters } from '@/lib/textbooksApi';
import { ALL_PERIODS, numberParam, pickOption, useFilterParams } from './textbookFilters';
import { TEXTBOOK_TABLE_COLUMNS, TextbookBindingsHeader, TextbookBindingsRows } from './TextbookBindingsTable';

/**
 * Учебники классов учителя (Figma 2149:3122) — только чтение.
 *
 * Назначает учебники администрация из школьного каталога (V179): файл попадает в школу один
 * раз, а не копией от каждого учителя параллели. Учитель видит, по какому учебнику
 * занимаются классы, где он ведёт предмет, и открывает файл. Свои рабочие файлы он держит в
 * «Рабочем пространстве → Учебники».
 *
 * Фильтры живут в адресе. Год без параметра — текущий, период — текущий в году.
 */
export function TextbooksPage() {
  useDocumentTitle('Учебники');
  const [params] = useSearchParams();
  const patch = useFilterParams();

  const optionsQuery = useTextbookBindingOptions();
  const options = optionsQuery.data;

  const year = findYear(options, numberParam(params.get('year'))) ?? defaultYear(options);
  const periods = year?.periods ?? [];
  const periodParam = params.get('period');
  const periodId =
    periodParam === ALL_PERIODS
      ? undefined
      : (periods.find((period) => period.id === numberParam(periodParam))?.id ?? defaultPeriodId(year));
  const subjects = subjectOptions(year, []);
  const subjectId = pickOption(subjects, params.get('subject'));
  const classes = classOptions(year, subjectId ?? null);
  const classId = pickOption(classes, params.get('class'));

  const filters: BindingFilters | null =
    year?.id != null ? { academicYearId: year.id, academicPeriodId: periodId, subjectId, classId } : null;
  const bindingsQuery = useTextbookBindings(filters);
  const rows = bindingsQuery.data ?? [];

  const loading = optionsQuery.isPending || (filters != null && bindingsQuery.isPending);
  const failed = optionsQuery.isError || bindingsQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-slate-900">Учебники</h1>

      <StatusNotice>
        Учебники классам назначает администрация школы. Здесь видно, по какому учебнику занимаются
        ваши классы, — название открывает файл. Свои файлы для заданий и подготовки уроков храните в
        «Рабочем пространстве → Учебники».
      </StatusNotice>

      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          label="Учебный год"
          className="w-44"
          value={year?.id != null ? String(year.id) : ''}
          disabled={!options}
          onChange={(value) => patch({ year: value, period: undefined, subject: undefined, class: undefined })}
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
          disabled={!options}
          onChange={(value) =>
            patch({
              subject: value || undefined,
              // Класс, где учитель не ведёт новый предмет, дал бы вечно пустую таблицу.
              class: pickOption(classOptions(year, value ? Number(value) : null), params.get('class'))
                ? (params.get('class') ?? undefined)
                : undefined,
            })
          }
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
        aria-label="Учебники классов"
      >
        {failed ? (
          <ErrorBlock
            message="Не удалось загрузить учебники"
            onRetry={() => {
              void optionsQuery.refetch();
              void bindingsQuery.refetch();
            }}
          />
        ) : loading ? (
          <div className="overflow-x-auto">
            <div className="min-w-textbook-table">
              <TextbookBindingsHeader readOnly />
              <TableSkeleton columns={TEXTBOOK_TABLE_COLUMNS} label="Загрузка учебников" />
            </div>
          </div>
        ) : rows.length === 0 ? (
          <EmptyBlock
            icon={<img src={textbookIcon} alt="" className="size-6" />}
            title="По выбранным фильтрам учебников пока нет"
            description="Учебник появится здесь, когда администрация назначит его вашему классу"
          />
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-textbook-table">
              <TextbookBindingsHeader readOnly />
              <TextbookBindingsRows
                rows={rows}
                today={todayIso()}
                loadFile={(binding) => textbookBindingsApi.content(binding.id as number)}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
