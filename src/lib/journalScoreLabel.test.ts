import { describe, expect, it } from 'vitest';
import type { GradebookColumn } from './gradebookApi';
import { columnCaption, splitJournalColumns, summativeScoreLabel } from './journalModel';

describe('summativeScoreLabel', () => {
  it('drops the maximum that the work column header already shows', () => {
    expect(summativeScoreLabel(14, 20, 20)).toBe('14');
    expect(summativeScoreLabel(0, 20, 20)).toBe('0');
    expect(summativeScoreLabel(14, 25, 20)).toBe('14/25');
    expect(summativeScoreLabel(14, 20, null)).toBe('14/20');
    expect(summativeScoreLabel(null, 20, 20)).toBeNull();
  });
});

describe('columnCaption', () => {
  it('names an ordinary lesson by its number and a work by its title and maximum', () => {
    const lesson = { key: 'LESSON:1', type: 'LESSON', sourceId: 1, date: '2026-10-15', lessonNumber: 3 } as GradebookColumn;
    expect(columnCaption(lesson).event).toBe('Урок 3');
    const work = { key: 'ASSESSMENT_WORK:7', type: 'ASSESSMENT_WORK', sourceId: 7, lessonId: 1, date: '2026-10-15',
      title: 'СОР 1', assessmentKind: 'SOR', maxScore: 20 } as GradebookColumn;
    expect(columnCaption(work).event).toBe('СОР 1 / 20');
  });
});

describe('splitJournalColumns', () => {
  const column = (key: string, date: string, work = false) => ({ key, date, work });
  const split = (columns: ReturnType<typeof column>[]) =>
    splitJournalColumns(columns, (c) => c.work, (c) => c.date);

  it('moves works after the lessons and orders them by date, keeping same-day server order', () => {
    const groups = split([
      column('L1', '2026-11-06'),
      column('SOCH', '2026-12-25', true),
      column('L2', '2026-11-12'),
      column('SOR1', '2026-11-12', true),
      column('SOR2', '2026-11-12', true),
    ]);
    expect(groups.lessons.map((c) => c.key)).toEqual(['L1', 'L2']);
    expect(groups.works.map((c) => c.key)).toEqual(['SOR1', 'SOR2', 'SOCH']);
  });

  it('adds nothing when there are no works', () => {
    expect(split([column('L1', '2026-11-06')]).works).toEqual([]);
  });
});
