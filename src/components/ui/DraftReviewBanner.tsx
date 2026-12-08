import type { ReactNode } from 'react';
import { pluralRu } from '@/lib/format';

export function DraftReviewBanner({
  draftCount,
  children,
}: {
  draftCount: number;
  children?: ReactNode;
}) {
  if (draftCount <= 0) return null;

  return (
    <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">
      <p className="font-semibold">
        {draftCount}{' '}
        {pluralRu(draftCount, [
          'новый вопрос ожидает проверки',
          'новых вопроса ожидают проверки',
          'новых вопросов ожидают проверки',
        ])}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-amber-800">
        Проверьте формулировки, варианты и правильные ответы. Удалите некачественные вопросы при
        необходимости. После сохранения черновики попадут в тест поступающих.
      </p>
      {children}
    </div>
  );
}
