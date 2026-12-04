import { useMemo, useState } from 'react';
import { Select } from '@/components/ui/Field';
import { SearchInput } from '@/components/ui/SearchInput';
import { StatusNotice } from '@/components/ui/StatusNotice';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/lib/format';
import {
  fewerStudentsWarning,
  isManual,
  placeStudent,
  placementsOf,
  planProblems,
  variantLabel,
  type Plan,
} from '@/lib/testVariantsModel';

export interface DistributionStudent {
  id: number;
  name: string;
  /** Начал тест — сервер его не двигает, и экран тоже. */
  started?: boolean;
}

/**
 * Предпросмотр распределения с ручной правкой (ТЗ «Назначение и распределение», стр. 31–39).
 *
 * <p>Раскладку присылает сервер (равномерно, 27 на 4 → 7/7/7/6); здесь её только
 * показывают и правят руками. Режим «Все тесты — каждому» — у ученика строка на каждый тест,
 * «Один тест на ученика» — одна строка с тестом и вариантом. Ручная правка помечена.
 */
export function DistributionEditor({
  plan,
  students,
  onChange,
}: {
  plan: Plan;
  students: DistributionStudent[];
  onChange: (next: Plan) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const single = plan.mode === 'ONE_TEST_PER_STUDENT';
  const multiTest = plan.tests.length > 1;

  // Группы для счётчиков и фильтра: «тест · вариант».
  const groups = useMemo(() => plan.tests.flatMap((test) => test.variants.map((variant) => ({
    key: `${test.homeworkId}:${variant.variantId}`,
    label: multiTest ? `${test.title} · ${variantLabel(variant.position)}` : variantLabel(variant.position),
    count: variant.studentIds.length,
  }))), [plan.tests, multiTest]);

  const problems = planProblems(plan, students.map((student) => student.id));
  const fewer = fewerStudentsWarning(plan, students.length);

  const visible = students.filter((student) => {
    if (query.trim() && !student.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (filter === 'ALL') return true;
    if (filter === 'NONE') return placementsOf(plan, student.id).length === 0;
    return placementsOf(plan, student.id).some((p) => `${p.homeworkId}:${p.variantId}` === filter);
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" aria-label="Группы распределения">
        {groups.map((group) => (
          <span key={group.key} className="rounded-full bg-neutral-bg px-3 py-1 text-13 text-muted">
            {group.label} <span className="font-semibold text-ink">{group.count}</span>
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={setQuery} placeholder="Поиск по ученику" className="min-w-56 flex-1" />
        <div className="w-60">
          <Select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Фильтр по тесту и варианту">
            <option value="ALL">Все ученики</option>
            {groups.map((group) => <option key={group.key} value={group.key}>{group.label}</option>)}
            <option value="NONE">Не назначены</option>
          </Select>
        </div>
      </div>

      {fewer && <StatusNotice tone="warning">{fewer}</StatusNotice>}

      <div className="max-h-[26rem] overflow-y-auto rounded-xl border border-line">
        <table className="w-full border-collapse text-13">
          <thead className="sticky top-0 border-b border-line bg-canvas text-left text-10 uppercase tracking-wide text-subtle">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Ученик</th>
              {(single || multiTest) && <th scope="col" className="px-4 py-2 font-medium">Тест</th>}
              <th scope="col" className="px-4 py-2 font-medium">Вариант</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={3} className="px-4 py-6 text-center text-muted">Никого не нашлось</td></tr>
            )}
            {visible.map((student) => {
              const placements = placementsOf(plan, student.id);
              const rows = single
                ? [{ homeworkId: placements[0]?.homeworkId ?? null, variantId: placements[0]?.variantId ?? null }]
                : plan.tests.map((test) => ({
                    homeworkId: test.homeworkId,
                    variantId: placements.find((p) => p.homeworkId === test.homeworkId)?.variantId ?? null,
                  }));
              return rows.map((row, rowIndex) => {
                const test = plan.tests.find((t) => t.homeworkId === row.homeworkId);
                const manual = row.homeworkId != null && isManual(plan, row.homeworkId, student.id);
                return (
                  <tr key={`${student.id}-${rowIndex}`} className={cx('border-b border-line last:border-b-0', row.variantId == null && 'bg-red-50/40')}>
                    <td className="px-4 py-2">
                      {rowIndex === 0 && (
                        <span className="flex flex-wrap items-center gap-1.5 font-medium text-ink">
                          {student.name}
                          {student.started && <Badge tone="gray" size="xs" appearance="label">начал тест</Badge>}
                        </span>
                      )}
                    </td>
                    {(single || multiTest) && (
                      <td className="px-4 py-2">
                        {single ? (
                          <Select value={row.homeworkId != null ? String(row.homeworkId) : ''} placeholder="Не назначен"
                            disabled={student.started}
                            aria-label={`Тест для ${student.name}`}
                            onChange={(event) => {
                              const target = plan.tests.find((t) => String(t.homeworkId) === event.target.value);
                              const variant = target?.variants[0];
                              if (target && variant) onChange(placeStudent(plan, student.id, target.homeworkId, variant.variantId));
                            }}>
                            {plan.tests.map((t) => <option key={t.homeworkId} value={String(t.homeworkId)}>{t.title}</option>)}
                          </Select>
                        ) : (
                          <span className="text-muted">{test?.title}</span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <div className="w-40">
                          <Select value={row.variantId != null ? String(row.variantId) : ''} placeholder="Не назначен"
                            disabled={!test || student.started || test.variants.length <= 1}
                            aria-label={`Вариант для ${student.name}${test && multiTest ? ` · ${test.title}` : ''}`}
                            onChange={(event) => test && onChange(placeStudent(plan, student.id, test.homeworkId, Number(event.target.value)))}>
                            {(test?.variants ?? []).map((v) => (
                              <option key={v.variantId} value={String(v.variantId)}>{variantLabel(v.position)}</option>
                            ))}
                          </Select>
                        </div>
                        {manual && <Badge tone="amber" size="xs" appearance="label">вручную</Badge>}
                      </div>
                    </td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>

      {problems.length > 0 && (
        <ul className="list-inside list-disc text-13 text-red-600" role="alert">
          {problems.map((problem) => <li key={problem}>{problem}</li>)}
        </ul>
      )}
    </div>
  );
}
