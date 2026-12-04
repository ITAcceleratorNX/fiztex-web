import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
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
      title={`${draftCount} ${
        draftCount === 1
          ? 'сгенерированный вопрос ожидает проверки'
          : draftCount < 5
            ? 'сгенерированных вопроса ожидают проверки'
            : 'сгенерированных вопросов ожидают проверки'
      }`}
    >
      Проверьте формулировки, варианты и правильные ответы. Удалите некачественные вопросы при
      необходимости. После сохранения черновики станут доступны ученикам при прохождении теста.
      {children}
    </StatusNotice>
  );
}
