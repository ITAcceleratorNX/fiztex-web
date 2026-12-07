import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GradeChip } from '@/components/ui/GradeChip';
import { cx } from '@/lib/format';
import type { ClassFinalGradeRow, Gradebook, GradebookColumn, GradebookRow } from '@/lib/gradebookApi';
import { GRADE_TYPE_LABELS, gradeValueLabel } from '@/lib/gradesModel';
import type { GradeType } from '@/lib/gradesApi';
import { COMPONENT_SHORT, componentsByCode, formatPercent, resultStatusHint } from '@/lib/gradingModel';
import { currentResult, fullResultLabel, shortResultLabel } from '@/lib/attestationModel';
import { finalResultLabel } from '@/lib/finalGradeResult';
import {
  assessmentScoreLabel,
  assessmentTitle,
  cellsByColumn,
  columnCaption,
  columnHref,
  formatAverage,
  inactiveColumnHint,
  isAssessmentColumn,
  isInactiveColumn,
  splitJournalColumns,
  summativeScoreLabel,
} from '@/lib/journalModel';
import { NOT_TAKEN_LABEL, NOT_TAKEN_TITLE, type ResultState } from '@/lib/journalScoresModel';

/**
 * Таблица журнала (Figma 2098:468, новый вид — `phyztex` Ж1–Ж3, 3114:3451).
 *
 * <p><b>Три группы столбцов</b> за ФИО: «Оценки за уроки (ФО)», «СОР и СОЧ», «Итог четверти»,
 * над ними строка групп с линией под каждой. СОР и СОЧ — не среди уроков, а отдельным блоком
 * на тёплом фоне, по дате проведения (`splitJournalColumns`): балл работы и ФО за урок — разные
 * вещи, и рядом они читались как одно. Назначенная, но ещё не проведённая работа приходит
 * колонкой заранее — с пустыми клетками; нет назначений — нет и блока. После ФИО и между
 * группами — разделитель 2 px, внутри групп — тонкая сетка.
 *
 * <p><b>Журнал читает, кроме баллов СОР/СОЧ.</b> Для колонок работ (Figma D13–D17) клетка —
 * поле ввода, если сервер разрешил учителю править результаты этой работы (`editor`).
 * Оценку ставят на уроке — там она получает источник,
 * период и автора, — поэтому пустая клетка здесь не поле ввода, а ссылка в урок. Так же
 * ведёт себя и заголовок колонки: журнал остаётся зеркалом, а не вторым местом правки.
 *
 * <p>Колонка приходит и для неактивного события (`active: false`, контракт §3): урок
 * отменён или вытеснен переизданием, задание отменено. Оценки на ней настоящие и в
 * среднем участвуют, новых не будет. Столбец заштрихован целиком (компонент «Штриховка ·
 * неактивный урок»), дата серая, «+» в клетках нет, причина (`state`) — в подсказке над датой.
 * Неактивным считается только то, что так назвал сервер, а не любой прошедший урок.
 *
 * <p><b>Четверть по политике оценивания</b> (GRADES-003) вместо «Ср. балла» показывает
 * проценты компонентов (ФО, СОР, СОЧ) и итоговый процент с рекомендацией — числа приходят
 * в строке готовыми. Итоговый процент открывает расшифровку: из каких работ и по какой
 * формуле он получен.
 */
/** Правка баллов работ прямо в клетках: черновики живут у владельца панели «Сохранить баллы». */
export type ScoreEditor = {
  canEdit: (column: GradebookColumn) => boolean;
  /** Введённый, но не сохранённый текст; `undefined` — клетка не редактируется. */
  draft: (column: GradebookColumn, studentProfileId: number) => string | undefined;
  /** Что не так с введённым — показывается в клетке. */
  problem: (column: GradebookColumn, studentProfileId: number) => string | null;
  /** Сохранённый балл — «Было 15». */
  saved: (column: GradebookColumn, studentProfileId: number) => number | null;
  change: (column: GradebookColumn, studentProfileId: number, text: string) => void;
  blur: (column: GradebookColumn, studentProfileId: number) => void;
  /** Балл, «н/в» или пусто — три разных состояния клетки. */
  state: (column: GradebookColumn, studentProfileId: number) => ResultState;
  /** Можно ли сейчас вносить первые баллы и ставить «н/в» (проведена ли работа, открыта ли четверть). */
  canFill: (column: GradebookColumn) => boolean;
  /** Почему нельзя — словами сервера. */
  fillBlockedMessage: (column: GradebookColumn) => string | null;
  /** Явный выбор учителя «Не выполнял работу»; по пустой клетке система его не ставит. */
  markNotTaken: (column: GradebookColumn, studentProfileId: number) => void;
};

export function JournalTable({
  journal,
  finals,
  today,
  onOpenBreakdown,
  editor,
  readOnly = false,
}: {
  journal: Gradebook;
  finals: Map<number, ClassFinalGradeRow>;
  today: string;
  onOpenBreakdown?: (row: GradebookRow) => void;
  editor?: ScoreEditor;
  /** Дополнительный просмотр чужого класса (Figma `phyztex` У1): пустая клетка — точка, не «+». */
  readOnly?: boolean;
}) {
  const rows = journal.rows ?? [];
  const policy = journal.gradingPolicy ?? null;
  const policyComponents = policy?.components ?? [];
  const groups = splitJournalColumns(journal.columns ?? [], isAssessmentColumn, (column) => column.date);
  const columns = [...groups.lessons, ...groups.works];
  const finalCount = policy ? policyComponents.length + 2 : 2;
  /** Граница слева у столбца: 2 px в начале группы, иначе тонкая сетка; у первого урока её даёт ФИО. */
  const edgeOf = (column: GradebookColumn): string | false => {
    if (column === groups.lessons[0]) return false;
    if (column === groups.works[0]) return groups.lessons.length > 0 ? GROUP_EDGE : false;
    return GRID_EDGE;
  };
  /** Итоги закреплены справа, поэтому разделитель перед ними — их собственная граница. */
  const finalsEdge = columns.length > 0 ? GROUP_EDGE : false;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th
              rowSpan={2}
              scope="col"
              className={cx(HEAD_CELL, 'sticky left-0 z-20 w-72 min-w-72 max-w-72 border-r-2 border-r-slate-200 bg-white py-3 pl-6 pr-3 text-left text-11 font-bold uppercase text-slate-400')}
            >
              ФИО ученика
            </th>
            {groups.lessons.length > 0 && (
              <GroupHead span={groups.lessons.length}>Оценки за уроки (ФО)</GroupHead>
            )}
            {groups.works.length > 0 && (
              <GroupHead span={groups.works.length} className={cx('bg-brand-50', groups.lessons.length > 0 && GROUP_EDGE)}>
                СОР и СОЧ
              </GroupHead>
            )}
            <GroupHead span={finalCount} className={cx(STICKY, 'right-0', finalsEdge)}>
              Итог четверти
            </GroupHead>
          </tr>
          <tr>
            {columns.map((column) => (
              <ColumnHead key={column.key} column={column} today={today} edge={edgeOf(column)} />
            ))}
            {policy ? (
              <>
                {policyComponents.map((component, index) => (
                  <th
                    key={component.code}
                    scope="col"
                    title={`${component.title}, вес ${component.weightPercent}%`}
                    style={{ right: componentOffset(index, policyComponents.length) }}
                    className={cx(
                      HEAD_CELL,
                      STICKY,
                      COMPONENT_WIDTH,
                      'px-1 py-3 text-center text-11 font-bold uppercase text-slate-400',
                      index === 0 ? finalsEdge : GRID_EDGE,
                    )}
                  >
                    {component.code ? COMPONENT_SHORT[component.code] : '—'} %
                  </th>
                ))}
                <th
                  scope="col"
                  title={policy.name ?? undefined}
                  style={{ right: FINAL_WIDTH_PX }}
                  className={cx(HEAD_CELL, STICKY, GRID_EDGE, 'w-24 min-w-24 px-2 py-3 text-center text-11 font-bold uppercase text-slate-400')}
                >
                  Итог %
                </th>
              </>
            ) : (
              <th
                scope="col"
                style={{ right: FINAL_WIDTH_PX }}
                className={cx(HEAD_CELL, STICKY, finalsEdge, 'w-24 min-w-24 px-2 py-3 text-center text-11 font-bold uppercase text-slate-400')}
              >
                Ср. балл
              </th>
            )}
            <th
              scope="col"
              className={cx(HEAD_CELL, STICKY, GRID_EDGE, 'right-0 w-24 min-w-24 px-2 py-3 text-center text-11 font-bold uppercase text-slate-400')}
            >
              Итог. четв.
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const cells = cellsByColumn(row);
            const studentId = row.studentProfileId as number;
            return (
              <tr key={studentId} className="[&:last-child>*]:border-b-0">
                <th
                  scope="row"
                  className={cx(BODY_CELL, 'sticky left-0 z-10 w-72 min-w-72 max-w-72 border-r-2 border-r-slate-200 bg-white py-2 pl-6 pr-3 text-left font-normal text-slate-900')}
                >
                  {/* Ширина ФИО постоянная: от неё отсчитывается подпись длинной группы. */}
                  <span className="flex items-center gap-2">
                    <span className="truncate" title={row.studentName ?? undefined}>{row.studentName}</span>
                    {row.currentMember === false && (
                      <span
                        title="Ученик больше не числится в этом классе — его оценки остаются в журнале"
                        className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-10 font-semibold text-slate-500"
                      >
                        выбыл
                      </span>
                    )}
                  </span>
                </th>

                {columns.map((column) => {
                  const cell = cells.get(column.key ?? '');
                  const grades = cell?.grades ?? [];
                  const score = assessmentScoreLabel(cell?.assessmentResult);
                  const inactiveHint = inactiveColumnHint(column);
                  return (
                    <td
                      key={column.key}
                      title={inactiveHint && grades.length === 0 && !score ? inactiveHint : undefined}
                      className={cx(BODY_CELL, 'px-1 py-2 text-center align-middle', edgeOf(column), columnTone(column, today))}
                    >
                      {editor && isAssessmentColumn(column) && editor.canEdit(column) ? (
                        <ScoreCell
                          column={column}
                          studentProfileId={studentId}
                          studentName={row.studentName ?? ''}
                          editor={editor}
                        />
                      ) : cell?.assessmentResult?.notTaken ? (
                        <NotTakenChip title={NOT_TAKEN_TITLE} />
                      ) : score ? (
                        <span className="flex items-center justify-center">
                          {/* Балл работы — в рамке и без максимума: он в заголовке колонки. */}
                          <GradeChip
                            size="sm"
                            tone="outline"
                            value={summativeScoreLabel(cell?.assessmentResult?.score, cell?.assessmentResult?.maxScore, column.maxScore) ?? score}
                            title={assessmentTitle(column)}
                          />
                        </span>
                      ) : grades.length > 0 ? (
                        <span className="flex items-center justify-center gap-1">
                          {grades.map((grade) => (
                            <GradeChip
                              key={grade.id}
                              size="sm"
                              value={gradeValueLabel(grade)}
                              title={[
                                grade.gradeType ? GRADE_TYPE_LABELS[grade.gradeType as GradeType] : null,
                                column.title,
                              ]
                                .filter(Boolean)
                                .join(' · ') || undefined}
                            />
                          ))}
                        </span>
                      ) : inactiveHint ? (
                        // Неактивный столбец: штриховка вместо «+», новых оценок здесь не будет.
                        <span className="sr-only">{inactiveHint}</span>
                      ) : !readOnly && column.type === 'LESSON' && column.sourceId != null ? (
                        <Link
                          to={`/lesson-schedule/lessons/${column.sourceId}/grades`}
                          className="text-slate-300 transition hover:text-navy-700"
                          title="Открыть урок и выставить оценку"
                        >
                          +
                        </Link>
                      ) : (
                        <span className="text-slate-300">·</span>
                      )}
                    </td>
                  );
                })}

                {policy ? (
                  <ResultCells
                    row={row}
                    codes={policyComponents.map((c) => c.code ?? '')}
                    firstEdge={finalsEdge}
                    onOpen={onOpenBreakdown}
                  />
                ) : (
                  <td
                    style={{ right: FINAL_WIDTH_PX }}
                    className={cx(BODY_CELL, STICKY, finalsEdge, 'w-24 min-w-24 px-2 py-2 text-center font-semibold text-slate-900')}
                  >
                    <span title={averageHint(row.average?.count, row.average?.visibleCount)}>
                      {formatAverage(row.average?.value)}
                    </span>
                  </td>
                )}
                <td className={cx(BODY_CELL, STICKY, GRID_EDGE, 'right-0 w-24 min-w-24 px-2 py-2 text-center font-semibold text-slate-900')}>
                  <FinalColumnValue grade={finals.get(studentId)?.finalGrade} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Заголовок группы столбцов: подпись капсом и линия под ней (Ж1).
 *
 * <p>В макете подпись по центру группы — там шесть уроков. В четверти их бывает полсотни, и центр
 * такой группы оказывается за краем окна, поэтому длинная группа держит подпись у ФИО: она
 * прилипает к закреплённой колонке и остаётся видна при прокрутке.
 */
function GroupHead({ span, className, children }: { span: number; className?: string; children: ReactNode }) {
  const long = span > CENTERED_GROUP_MAX;
  return (
    <th
      scope="colgroup"
      colSpan={span}
      className={cx(
        'h-8 whitespace-nowrap border-b-1.5 border-b-slate-300 bg-white px-2 text-11 font-bold uppercase tracking-wide text-slate-500',
        long ? 'text-left' : 'text-center',
        className,
      )}
    >
      {long ? <span className="sticky left-72 px-4">{children}</span> : children}
    </th>
  );
}

/** Сколько столбцов группа вмещает в ширину окна так, чтобы подпись по центру была на виду. */
const CENTERED_GROUP_MAX = 10;

/** Фон столбца: штриховка у неактивного, тёплый у работы СОР/СОЧ, подсветка у сегодняшнего урока. */
function columnTone(column: GradebookColumn, today: string): string | false {
  if (isInactiveColumn(column)) return 'bg-journal-hatch';
  if (isAssessmentColumn(column)) return 'bg-brand-50';
  return column.date === today && 'bg-navy-50/60';
}

/**
 * Клетка балла работы: сохранённый балл — рамка, пустая — «+», нажатие открывает поле.
 * Ошибка стоит в самой клетке (красная рамка и подсказка «Не больше 20»), а не в тосте.
 */
function ScoreCell({
  column,
  studentProfileId,
  studentName,
  editor,
}: {
  column: GradebookColumn;
  studentProfileId: number;
  studentName: string;
  editor: ScoreEditor;
}) {
  const draft = editor.draft(column, studentProfileId);
  const saved = editor.saved(column, studentProfileId);
  const state = editor.state(column, studentProfileId);
  const canFill = editor.canFill(column);
  const label = `Балл ${assessmentTitle(column)}: ${studentName}`;

  // Первый балл и «н/в» — обычное заполнение: закрытая четверть и непроведённая работа его не дают.
  // Клетка остаётся видимой, а причину называет сервер.
  if (saved == null && !canFill && draft === undefined) {
    const reason = editor.fillBlockedMessage(column);
    return state === 'NOT_TAKEN' ? (
      <NotTakenChip title={NOT_TAKEN_TITLE} />
    ) : (
      <span className="text-slate-300" title={reason ?? undefined}>
        ·
      </span>
    );
  }

  if (draft === undefined) {
    return (
      <button
        type="button"
        aria-label={
          state === 'NOT_TAKEN'
            ? `${label}, не выполнял работу`
            : saved != null
              ? `${label}, сейчас ${saved}`
              : `${label}: поставить балл`
        }
        onClick={() => editor.change(column, studentProfileId, saved != null ? String(saved) : '')}
        className={cx(
          'mx-auto flex h-[26px] min-w-[34px] items-center justify-center rounded-lg px-1 text-13 transition',
          state === 'NOT_TAKEN'
            ? 'bg-slate-100 text-xs font-semibold text-slate-500 hover:bg-slate-200'
            : saved != null
              ? 'border border-navy-700 font-bold text-navy-700 hover:bg-navy-50'
              : 'border border-dashed border-slate-300 text-slate-400 hover:border-navy-700 hover:text-navy-700',
        )}
        title={state === 'NOT_TAKEN' ? NOT_TAKEN_TITLE : undefined}
      >
        {state === 'NOT_TAKEN' ? NOT_TAKEN_LABEL : saved != null ? saved : '+'}
      </button>
    );
  }

  const problem = editor.problem(column, studentProfileId);
  const changed = saved != null && draft.trim() !== '' && draft.trim() !== String(saved);
  // Подсказка при замене статуса баллом: «Было «н/в»» — как «Было 15» при правке балла.
  const replacesNotTaken = state === 'NOT_TAKEN' && draft.trim() !== '';
  return (
    <span className="relative mx-auto flex w-[44px] justify-center">
      <input
        autoFocus
        inputMode="numeric"
        aria-label={label}
        aria-invalid={problem != null}
        value={draft}
        onChange={(event) => editor.change(column, studentProfileId, event.target.value)}
        onBlur={() => editor.blur(column, studentProfileId)}
        className={cx(
          'h-[26px] w-[44px] rounded-lg border bg-white text-center text-13 font-bold outline-none',
          problem ? 'border-danger-fg text-danger-fg' : 'border-navy-700 text-navy-700',
        )}
      />
      {problem && (
        <span
          role="alert"
          className="absolute left-1/2 top-full z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-danger-fg px-2 py-1 text-10 font-semibold text-white"
        >
          {problem}
        </span>
      )}
      {!problem && changed && (
        <span className="absolute left-1/2 top-full z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-10 font-semibold text-white">
          Было {saved}
        </span>
      )}
      {!problem && replacesNotTaken && (
        <span className="absolute left-1/2 top-full z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-10 font-semibold text-white">
          Было «{NOT_TAKEN_LABEL}»
        </span>
      )}
      {/* Статус ставит только учитель и только явным выбором. mouseDown не отдаёт фокус кнопке,
          иначе поле закрылось бы раньше нажатия. */}
      {!problem && saved == null && state !== 'NOT_TAKEN' && canFill && draft.trim() === '' && (
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.markNotTaken(column, studentProfileId)}
          className="absolute left-1/2 top-full z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 py-1.5 text-11 font-semibold text-ink shadow-popover hover:bg-slate-50"
        >
          {NOT_TAKEN_TITLE}
        </button>
      )}
    </span>
  );
}

function NotTakenChip({ title }: { title: string }) {
  return (
    <span
      title={title}
      className="mx-auto flex h-[26px] min-w-[34px] items-center justify-center rounded-lg bg-slate-100 px-1 text-xs font-semibold text-slate-500"
    >
      {NOT_TAKEN_LABEL}
    </span>
  );
}

function ColumnHead({ column, today, edge }: { column: GradebookColumn; today: string; edge: string | false }) {
  const caption = columnCaption(column);
  const href = columnHref(column);
  const inactive = isInactiveColumn(column);
  const work = isAssessmentColumn(column);

  const content = (
    <span className="flex flex-col items-center gap-0.5">
      <span className={cx('text-13 font-semibold', inactive ? 'text-slate-400' : 'text-slate-900')}>
        {caption.date}
      </span>
      <span className={cx('whitespace-nowrap text-10 font-medium uppercase', work ? 'text-navy-700' : 'text-slate-400')}>
        {caption.event}
      </span>
    </span>
  );

  return (
    <th
      scope="col"
      // Причина неактивности — при наведении на дату, словами `inactiveColumnHint`.
      title={[column.title, inactiveColumnHint(column)].filter(Boolean).join(' · ') || undefined}
      className={cx(
        HEAD_CELL,
        'px-1 py-2 text-center font-normal',
        work ? 'w-20 min-w-20' : 'w-16 min-w-16',
        edge,
        columnTone(column, today),
      )}
    >
      {href ? (
        <Link to={href} className="block transition hover:text-navy-700">
          {content}
        </Link>
      ) : (
        content
      )}
    </th>
  );
}

/**
 * `count > visibleCount` — не ошибка расчёта, а перевод ученика в середине четверти
 * (контракт §5): среднее считается по всей четверти, а журнал показывает один класс.
 */
function averageHint(count: number | undefined, visibleCount: number | undefined): string {
  if (count == null || visibleCount == null || count === visibleCount) return '';
  return `В среднем учтено ${count} оценок, в этом журнале видно ${visibleCount} — остальные получены в другом классе`;
}

/**
 * Проценты строки по политике: доля каждого компонента и итог с рекомендацией. Компонент
 * без работ — прочерк, а не 0%: «не писали СОЧ» и «написали на ноль» — разные факты.
 */
function ResultCells({
  row,
  codes,
  firstEdge,
  onOpen,
}: {
  row: GradebookRow;
  codes: string[];
  /** Разделитель группы итогов — у первого закреплённого столбца. */
  firstEdge: string | false;
  onOpen?: (row: GradebookRow) => void;
}) {
  const result = row.result;
  const byCode = componentsByCode(result);
  const hint = resultStatusHint(result);

  return (
    <>
      {codes.map((code, index) => {
        const component = byCode.get(code);
        return (
          <td
            key={code}
            style={{ right: componentOffset(index, codes.length) }}
            className={cx(
              BODY_CELL,
              STICKY,
              COMPONENT_WIDTH,
              'px-1 py-2 text-center text-13 text-slate-700',
              index === 0 ? firstEdge : GRID_EDGE,
              component?.contribution == null && 'text-slate-400',
            )}
            title={
              component?.workCount
                ? `${component.scoreSum} из ${component.maxSum}, работ: ${component.workCount}`
                : 'Работ нет'
            }
          >
            {component?.workCount ? formatPercent(component.percent) : '—'}
          </td>
        );
      })}
      <td style={{ right: FINAL_WIDTH_PX }} className={cx(BODY_CELL, STICKY, GRID_EDGE, 'w-24 min-w-24 px-2 py-2 text-center')}>
        <button
          type="button"
          disabled={!onOpen}
          onClick={() => onOpen?.(row)}
          title={hint ?? 'Открыть расчёт'}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-slate-900 transition hover:bg-navy-50 hover:text-navy-700 disabled:hover:bg-transparent"
        >
          {result?.roundedPercent != null ? `${result.roundedPercent}%` : '—'}
          {result?.recommendedValue != null && (
            <span className="flex size-[22px] items-center justify-center rounded-md bg-slate-100 text-11 font-bold text-slate-600">
              {result.recommendedValue}
            </span>
          )}
        </button>
      </td>
    </>
  );
}

/**
 * Итоговые колонки закреплены справа: уроков в четверти два-три десятка, и без закрепления
 * проценты и итог оказывались за горизонтальной прокруткой — ради них журнал и открывают.
 * Ширины фиксированы, потому что от них считаются отступы закреплённых колонок.
 */
const STICKY = 'sticky z-10 bg-white';
/**
 * Границы рисуют сами клетки (`border-separate`): при `border-collapse` граница закреплённой
 * клетки принадлежит таблице и при прокрутке уезжает вместе с уроками.
 */
const HEAD_CELL = 'border-b border-b-slate-200';
const BODY_CELL = 'border-b border-b-journal-grid';
/** Разделитель групп — после ФИО и между ФО, СОР/СОЧ и итогами (Ж1). */
const GROUP_EDGE = 'border-l-2 border-l-slate-200';
/** Тонкая сетка внутри группы. */
const GRID_EDGE = 'border-l border-l-journal-grid';
const COMPONENT_WIDTH = 'w-16 min-w-16';
const COMPONENT_WIDTH_PX = 64;
/** Ширина «Итог. четв.» и «Итог %» (`w-24`). */
const FINAL_WIDTH_PX = 96;

/** Отступ справа для i-го компонента: за ним остальные компоненты, «Итог %» и «Итог. четв.». */
function componentOffset(index: number, count: number): number {
  return FINAL_WIDTH_PX * 2 + COMPONENT_WIDTH_PX * (count - 1 - index);
}

/**
 * «Итог. четв.» в журнале (макет Т8 2209:4339): число как есть, ВНА — оранжевым, НА — красным,
 * полная подпись под курсором.
 */
function FinalColumnValue({ grade }: { grade: ClassFinalGradeRow['finalGrade'] }) {
  const current = currentResult(grade);
  if (!current) return <>{finalResultLabel(grade)}</>;
  return (
    <span
      title={fullResultLabel(current)}
      className={cx(current.kind === 'TEMP_UNATTESTED' && 'text-amber-500', current.kind === 'NOT_ATTESTED' && 'text-red-600')}
    >
      {shortResultLabel(current)}
    </span>
  );
}
