import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ClipboardList, X } from 'lucide-react';
import { JournalStatusBadge, ResultJournalControls } from '@/components/homeworkResults/ResultJournalControls';
import { Badge } from '@/components/ui/Badge';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { Select } from '@/components/ui/Field';
import { GradeChip } from '@/components/ui/GradeChip';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { EmptyBlock, ErrorBlock } from '@/components/ui/StateBlock';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { useAuth } from '@/context/AuthContext';
import { useFillControlFilters } from '@/hooks/fillControlQueries';
import { useHomeworkResults } from '@/hooks/homeworkResultQueries';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ApiError } from '@/lib/api';
import { cx, formatDateTime } from '@/lib/format';
import type { HomeworkResultRow, JournalStatus } from '@/lib/homeworkResultsApi';
import {
  JOURNAL_STATUS_LABELS,
  journalStatusOf,
  periodRange,
  WORK_KIND_LABELS,
  workHref,
  workKindOf,
} from '@/lib/homeworkResultsModel';

const PAGE_SIZE = 25;
const FILTER_CONTROL =
  'w-auto min-w-40 rounded-lg border-line bg-surface px-3 py-2 text-13 font-medium text-ink';

/** Ключи в адресе — со своим префиксом: рядом живут фильтры журнала (`classId`, `subjectId`…). */
const KEYS = {
  period: 'hrPeriod',
  classId: 'hrClass',
  subject: 'hrSubject',
  student: 'hrStudent',
  studentName: 'hrStudentName',
  kind: 'hrKind',
  status: 'hrStatus',
  query: 'hrQ',
  sort: 'hrSort',
  page: 'hrPage',
} as const;

type StatusFilter = 'ALL' | JournalStatus;

function numberParam(value: string | null): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * «Результаты ДЗ и тестов» — вкладка журнала (ТЗ «Журнал результатов ДЗ и тестов»).
 *
 * Все подтверждённые результаты, внесённые и не внесённые в основной журнал. Второго места
 * выставления оценок здесь нет: оценку подтверждают в работе ученика, а тут только вносят её
 * в основной журнал или снимают оттуда — теми же командами и с теми же подтверждениями.
 *
 * Область и действия решает сервер: учитель видит свои задания и классы классного
 * руководства, администрация — школу (без DEMO, пока класс не выбран), а у строки приходят
 * `actions` с причиной, если действие недоступно. Фильтры и страница живут в адресе.
 */
export function HomeworkResultsPanel() {
  const { admin } = useAuth();
  const [params, setParams] = useSearchParams();

  const classId = numberParam(params.get(KEYS.classId));
  // Классы, предметы и четверти — тот же справочник, что у «Незаполненного»: он уже знает
  // область пользователя, чужих классов в нём нет.
  const filtersQuery = useFillControlFilters(null, classId);
  const filters = filtersQuery.data;

  const periodId = numberParam(params.get(KEYS.period));
  const period = (filters?.periods ?? []).find((option) => option.id === periodId) ?? null;
  const subjectId = numberParam(params.get(KEYS.subject));
  const studentProfileId = numberParam(params.get(KEYS.student));
  const studentName = params.get(KEYS.studentName);
  const kind = workKindOf(params.get(KEYS.kind));
  const status: StatusFilter = journalStatusOf(params.get(KEYS.status)) ?? 'ALL';
  const sort = params.get(KEYS.sort) === 'asc' ? 'asc' : 'desc';
  const page = numberParam(params.get(KEYS.page)) ?? 0;

  // Поле поиска — своё состояние, в адрес уходит с задержкой: иначе каждая буква была бы
  // запросом и записью в историю.
  const [search, setSearch] = useState(params.get(KEYS.query) ?? '');
  const debounced = useDebouncedValue(search.trim(), 300);

  function patch(next: Record<string, string | number | null>) {
    const updated = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === null || value === '') updated.delete(key);
      else updated.set(key, String(value));
    }
    setParams(updated, { replace: true });
  }

  useEffect(() => {
    if ((params.get(KEYS.query) ?? '') !== debounced) patch({ [KEYS.query]: debounced || null, [KEYS.page]: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const range = periodRange(period);
  const resultsQuery = useHomeworkResults({
    classId,
    subjectId,
    studentProfileId,
    from: range.from,
    to: range.to,
    kind,
    journalStatus: status === 'ALL' ? null : status,
    q: params.get(KEYS.query),
    sort,
    page,
    size: PAGE_SIZE,
  });
  const data = resultsQuery.data;
  const rows = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Select
          aria-label="Период"
          value={periodId != null ? String(periodId) : ''}
          disabled={!filters}
          onChange={(e) => patch({ [KEYS.period]: e.target.value || null, [KEYS.page]: null })}
          className={FILTER_CONTROL}
        >
          <option value="">Весь год</option>
          {(filters?.periods ?? []).map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Класс"
          value={classId != null ? String(classId) : ''}
          disabled={!filters}
          onChange={(e) =>
            // Ученик из другого класса в новом классе не найдётся — фильтр по нему снимаем.
            patch({
              [KEYS.classId]: e.target.value || null,
              [KEYS.student]: null,
              [KEYS.studentName]: null,
              [KEYS.page]: null,
            })
          }
          className={FILTER_CONTROL}
        >
          <option value="">Все классы</option>
          {(filters?.classes ?? []).map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Предмет"
          value={subjectId != null ? String(subjectId) : ''}
          disabled={!filters}
          onChange={(e) => patch({ [KEYS.subject]: e.target.value || null, [KEYS.page]: null })}
          className={FILTER_CONTROL}
        >
          <option value="">Все предметы</option>
          {(filters?.subjects ?? []).map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Тип работы"
          value={kind ?? ''}
          onChange={(e) => patch({ [KEYS.kind]: e.target.value || null, [KEYS.page]: null })}
          className={FILTER_CONTROL}
        >
          <option value="">ДЗ и тесты</option>
          <option value="HOMEWORK">Только ДЗ</option>
          <option value="TEST">Только тесты</option>
        </Select>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Ученик или задание"
          aria-label="Поиск по ученику и названию задания"
          className="w-64"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <SegmentedTabs<StatusFilter>
          ariaLabel="Статус внесения в основной журнал"
          appearance="outlined"
          value={status}
          options={[
            { value: 'ALL', label: 'Все результаты' },
            { value: 'IN_JOURNAL', label: JOURNAL_STATUS_LABELS.IN_JOURNAL },
            { value: 'RESULTS_ONLY', label: JOURNAL_STATUS_LABELS.RESULTS_ONLY },
          ]}
          onChange={(next) => patch({ [KEYS.status]: next === 'ALL' ? null : next, [KEYS.page]: null })}
        />
        {studentProfileId != null && (
          <button
            type="button"
            onClick={() => patch({ [KEYS.student]: null, [KEYS.studentName]: null, [KEYS.page]: null })}
            className="inline-flex items-center gap-1 rounded-full bg-info-bg px-3 py-1 text-13 font-medium text-link"
          >
            Ученик: {studentName ?? `#${studentProfileId}`}
            <X className="size-3.5" aria-label="Снять фильтр по ученику" />
          </button>
        )}
      </div>

      {resultsQuery.isPending ? (
        <TableSkeleton columns={['Подтверждено', 'Ученик', 'Класс', 'Предмет', 'Задание', 'Оценка', 'Основной журнал', 'Действия']} />
      ) : resultsQuery.isError ? (
        resultsQuery.error instanceof ApiError && resultsQuery.error.status === 403 ? (
          <EmptyBlock title="Нет доступа" description="Журнал результатов доступен учителю и администрации школы." />
        ) : (
          <ErrorBlock message="Не удалось загрузить результаты" onRetry={() => void resultsQuery.refetch()} />
        )
      ) : rows.length === 0 ? (
        <EmptyBlock
          icon={<ClipboardList className="h-7 w-7" aria-hidden="true" />}
          title="Результатов нет"
          description="Здесь появятся подтверждённые результаты ДЗ и тестов — внесённые в основной журнал и оставленные только в результатах."
        />
      ) : (
        <>
          <div className={cx('overflow-x-auto rounded-2xl border border-line bg-surface', resultsQuery.isFetching && 'opacity-70')}>
            <table className="w-full min-w-max border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <Th>
                    <button
                      type="button"
                      onClick={() => patch({ [KEYS.sort]: sort === 'desc' ? 'asc' : null, [KEYS.page]: null })}
                      className="inline-flex items-center gap-1 uppercase"
                      aria-label={sort === 'desc' ? 'Сначала старые' : 'Сначала новые'}
                    >
                      Подтверждено
                      {sort === 'desc' ? <ArrowDown className="size-3" aria-hidden /> : <ArrowUp className="size-3" aria-hidden />}
                    </button>
                  </Th>
                  <Th>Ученик</Th>
                  <Th>Класс</Th>
                  <Th>Предмет</Th>
                  <Th>Задание</Th>
                  <Th>Оценка</Th>
                  <Th>Основной журнал</Th>
                  <Th className="text-right">Действия</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <ResultRow
                    key={row.id}
                    row={row}
                    role={admin?.role}
                    onStudent={() =>
                      patch({
                        [KEYS.student]: row.studentProfileId ?? null,
                        [KEYS.studentName]: row.studentName ?? null,
                        [KEYS.page]: null,
                      })
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
            totalElements={total}
            pageSize={PAGE_SIZE}
            itemForms={['результат', 'результата', 'результатов']}
            label="Страницы результатов"
            onPageChange={(next) => patch({ [KEYS.page]: next === 0 ? null : next })}
          />
        </>
      )}
    </div>
  );
}

function ResultRow({
  row,
  role,
  onStudent,
}: {
  row: HomeworkResultRow;
  role: string | undefined;
  onStudent: () => void;
}) {
  const href = workHref(row, role);
  const kind = workKindOf(row.kind) ?? 'HOMEWORK';
  return (
    <tr className="border-b border-line align-top last:border-b-0">
      <td className="whitespace-nowrap px-6 py-3 text-13 text-ink">
        {row.confirmedAt ? formatDateTime(row.confirmedAt) : '—'}
        {row.submittedAt && (
          <p className="text-11 text-subtle">сдано {formatDateTime(row.submittedAt)}</p>
        )}
      </td>
      <td className="px-4 py-3 text-13">
        <button
          type="button"
          onClick={onStudent}
          className="text-left font-medium text-ink hover:text-link hover:underline"
          title="Показать результаты этого ученика"
        >
          {row.studentName ?? '—'}
        </button>
      </td>
      <td className="px-4 py-3 text-13 text-ink">
        <span className="inline-flex items-center gap-1.5">
          {row.className ?? '—'}
          {row.demo && <DemoBadge />}
        </span>
        {row.groupName && <p className="text-11 text-muted">{row.groupName}</p>}
      </td>
      <td className="px-4 py-3 text-13 text-ink">{row.subjectName ?? '—'}</td>
      <td className="max-w-72 px-4 py-3 text-13">
        <span className="flex items-start gap-2">
          <Badge size="xs" tone={kind === 'TEST' ? 'purple' : 'blue'}>
            {WORK_KIND_LABELS[kind]}
          </Badge>
          {href ? (
            <Link to={href} className="font-medium text-link hover:underline">
              {row.homeworkTitle ?? 'Задание'}
            </Link>
          ) : (
            <span className="font-medium text-ink">{row.homeworkTitle ?? 'Задание'}</span>
          )}
        </span>
      </td>
      <td className="px-4 py-3">
        <GradeChip value={row.label ?? ''} />
      </td>
      <td className="px-4 py-3">
        <JournalStatusBadge status={row.journalStatus} />
      </td>
      <td className="px-6 py-3 text-right">
        <div className="flex flex-col items-end gap-1">
          <ResultJournalControls result={row} compact />
        </div>
      </td>
    </tr>
  );
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={cx('px-4 py-4 text-left text-11 font-bold uppercase text-subtle first:px-6 last:px-6', className)}>
      {children}
    </th>
  );
}
