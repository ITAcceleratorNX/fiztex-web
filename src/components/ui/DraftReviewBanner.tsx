import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { pluralRu } from '@/lib/format';
import { StatusNotice } from './StatusNotice';

export function DraftReviewBanner({
  draftCount,
  children,
}: {
  draftCount: number;
  children?: ReactNode;
}) {
  if (draftCount <= 0) return null;

  return (
    <StatusNotice
      tone="attention"
      icon={Sparkles}
      title={`${draftCount} ${pluralRu(draftCount, [
        'новый вопрос ожидает проверки',
        'новых вопроса ожидают проверки',
        'новых вопросов ожидают проверки',
      ])}`}
    >
      Проверьте формулировки, варианты и правильные ответы. Удалите некачественные вопросы при
      необходимости. После сохранения черновики попадут в тест поступающих.
      {children}
    </StatusNotice>
  );
}
