import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { AnchoredPanel } from '@/components/ui/AnchoredPanel';
import { Button } from '@/components/ui/Button';

/**
 * Подвал журнала (Figma `phyztex` Ж1–Ж3): действующая политика оценивания и текстовая кнопка
 * «Обозначения», открывающая единую легенду.
 *
 * <p>Легенда заменила прежние пояснения строкой под таблицей и статичный пример «4 — Выставленная
 * оценка»: образцы в ней без чисел (заметка к макету), иначе пример читался как чья-то оценка.
 * Четыре обозначения — те, что различает таблица: ФО за урок, балл СОР/СОЧ в рамке, сегодняшний
 * урок и неактивный столбец.
 */
export function JournalLegend({ policyCaption }: { policyCaption?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-13">
      {policyCaption && <span className="font-medium text-slate-600">{policyCaption}</span>}
      <span ref={anchorRef} className="relative inline-flex">
        <Button
          variant="link"
          size="inline"
          aria-expanded={open}
          aria-haspopup="dialog"
          icon={<Info className="size-4" aria-hidden />}
          className="font-semibold"
          onClick={() => setOpen((current) => !current)}
        >
          Обозначения
        </Button>
        {open && (
          <LegendPanel
            anchor={anchorRef}
            onClose={(returnFocus) => {
              setOpen(false);
              if (returnFocus) anchorRef.current?.querySelector('button')?.focus();
            }}
          />
        )}
      </span>
    </div>
  );
}

function LegendPanel({
  anchor,
  onClose,
}: {
  anchor: React.RefObject<HTMLSpanElement>;
  onClose: (returnFocus: boolean) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Нажатие по самой кнопке её и переключает — иначе закрытие здесь и открытие там сложились бы в ноль.
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !anchor.current?.contains(target)) onClose(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose(true);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [anchor, onClose]);

  return (
    <AnchoredPanel
      ref={panelRef}
      role="dialog"
      aria-label="Обозначения в журнале"
      className="flex w-[420px] flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-popover animate-scale-in"
    >
      <p className="text-sm font-semibold text-ink">Обозначения в журнале</p>
      <ul className="flex flex-col gap-3 text-13 text-slate-600">
        <LegendItem
          sample={
            <span className="flex h-[26px] min-w-[34px] items-center justify-center rounded-lg bg-navy-700 px-1.5 text-11 font-bold text-white">
              ФО
            </span>
          }
        >
          оценка за урок
        </LegendItem>
        <LegendItem
          sample={
            <span className="flex h-[26px] min-w-[34px] items-center justify-center rounded-lg border border-navy-700 bg-surface px-1.5 text-11 font-bold text-navy-700">
              СОР
            </span>
          }
        >
          баллы за СОР и СОЧ
        </LegendItem>
        <LegendItem sample={<span className="size-6 rounded-md border border-navy-100 bg-navy-50" />}>
          сегодняшний урок
        </LegendItem>
        <LegendItem sample={<span className="size-6 rounded-md bg-journal-hatch" />}>
          урок отменён или заменён в расписании, задание отменено: поставленные оценки сохранены, новые сюда
          не ставятся
        </LegendItem>
      </ul>
    </AnchoredPanel>
  );
}

function LegendItem({ sample, children }: { sample: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex w-[38px] shrink-0 justify-center" aria-hidden>
        {sample}
      </span>
      <span>{children}</span>
    </li>
  );
}
