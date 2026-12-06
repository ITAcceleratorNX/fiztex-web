import { useSearchParams } from 'react-router-dom';

/** Значение фильтра периода «все периоды года» в адресе. Без параметра — текущий период. */
export const ALL_PERIODS = 'all';

export function numberParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Значение из адреса, только если оно есть среди вариантов: чужой id из старой ссылки молча отбрасывается. */
export function pickOption(options: { value: string }[], value: string | null): number | undefined {
  return value && options.some((option) => option.value === value) ? Number(value) : undefined;
}

/** Правка фильтров в адресе без новой записи в истории: пустое значение убирает параметр. */
export function useFilterParams() {
  const [, setParams] = useSearchParams();
  return (next: Record<string, string | undefined>) =>
    setParams(
      (current) => {
        const merged = new URLSearchParams(current);
        for (const [key, value] of Object.entries(next)) {
          if (value) merged.set(key, value);
          else merged.delete(key);
        }
        return merged;
      },
      { replace: true },
    );
}
