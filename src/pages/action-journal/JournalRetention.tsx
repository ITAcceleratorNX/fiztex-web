import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Info } from "lucide-react";
import type {
  JournalApi,
  JournalArchivePreview,
  JournalArchiveSettings,
} from "@/lib/actionJournalApi";
import { ApiError } from "@/lib/api";
import { pluralRu } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { ErrorBlock } from "@/components/ui/StateBlock";
import { dateTime } from "./journalModel";

export function retentionAmount(amount: number, unit?: string): string {
  if (!amount) return "Не архивировать";
  const forms: [string, string, string] =
    unit === "MONTHS"
      ? ["месяц", "месяца", "месяцев"]
      : unit === "SCHOOL_YEARS"
        ? ["учебный год", "учебных года", "учебных лет"]
        : ["год", "года", "лет"];
  return `${amount} ${pluralRu(amount, forms)}`;
}
function valuesOf(settings: JournalArchiveSettings) {
  return Object.fromEntries(
    (settings.rules ?? [])
      .filter((r) => !!r.key)
      .map((r) => [r.key!, r.amount ?? 0]),
  );
}
export function JournalRetention({
  api,
  settings,
  onSaved,
}: {
  api: Pick<
    JournalApi,
    "previewArchive" | "confirmArchive" | "archiveSettings"
  >;
  settings: JournalArchiveSettings;
  onSaved: () => void;
}) {
  const [base, setBase] = useState(settings);
  const [draft, setDraft] = useState(() => valuesOf(settings));
  const [preview, setPreview] = useState<JournalArchivePreview>();
  const [expired, setExpired] = useState(false);
  const [reloadError, setReloadError] = useState(false);
  const [reloading, setReloading] = useState(false);
  const propose = useMutation({
    mutationFn: () =>
      api.previewArchive({ revision: base.revision ?? 0, rules: { ...draft } }),
    onSuccess: (p) => {
      setPreview(p);
      setExpired(false);
    },
  });
  const confirm = useMutation({
    mutationFn: () => api.confirmArchive(preview!.id!),
    onSuccess: onSaved,
  });
  const pending = propose.isPending || confirm.isPending || reloading;
  const unchanged =
    base.state === "ACTIVE" &&
    JSON.stringify(draft) === JSON.stringify(valuesOf(base));
  const error = propose.error ?? confirm.error;
  const forbidden =
    error instanceof ApiError && [401, 403].includes(error.status);
  const stale = error instanceof ApiError && error.status === 409;
  useEffect(() => {
    if (!preview?.expiresAt) return;
    const delay = Date.parse(preview.expiresAt) - Date.now();
    if (delay <= 0) {
      setExpired(true);
      return;
    }
    const timer = window.setTimeout(
      () => setExpired(true),
      Math.min(delay, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [preview]);
  async function reload() {
    setReloading(true);
    setReloadError(false);
    try {
      const latest = await api.archiveSettings();
      setBase(latest);
      setDraft(valuesOf(latest));
      setPreview(undefined);
      propose.reset();
      confirm.reset();
    } catch {
      setReloadError(true);
    } finally {
      setReloading(false);
    }
  }
  if (forbidden)
    return (
      <ErrorBlock
        message="Доступ к настройкам хранения отозван"
        onRetry={() => void reload()}
      />
    );
  return (
    <section className="space-y-4 text-sm">
      <p className="flex items-start gap-2 rounded-lg bg-info-bg p-4 text-13 text-ink">
        <Info className="size-4 shrink-0" aria-hidden />
        После указанного срока события доступны в архиве. Исходная история
        сохраняется полностью. Физическое удаление выключено.
      </p>
      <p className="text-xs text-muted">
        {base.state === "ACTIVE"
          ? `Политика действует с ${dateTime(base.activatedAt, base.timezone ?? "UTC")}`
          : "Сроки ещё не утверждены. Сейчас все записи остаются в текущей истории."}
      </p>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-left text-13">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">Категория</th>
              <th className="p-3">Срок до архива</th>
              <th className="p-3">Записей</th>
            </tr>
          </thead>
          <tbody>
            {base.rules?.map((rule) => (
              <tr key={rule.key} className="border-t border-line">
                <td className="p-3">
                  <p>{rule.label}</p>
                  <p className="mt-1 text-xs text-muted">
                    Допустимо: {retentionAmount(rule.minimum ?? 0, rule.unit)} —{" "}
                    {retentionAmount(rule.maximum ?? 0, rule.unit)}
                  </p>
                </td>
                <td className="min-w-44 p-3">
                  <Select
                    aria-label={`Срок: ${rule.label}`}
                    disabled={pending || forbidden}
                    value={draft[rule.key!] ?? 0}
                    onChange={(e) => {
                      setDraft((d) => ({
                        ...d,
                        [rule.key!]: Number(e.target.value),
                      }));
                      setPreview(undefined);
                      setExpired(false);
                      propose.reset();
                      confirm.reset();
                    }}
                  >
                    <option value={0}>Не архивировать</option>
                    {Array.from(
                      {
                        length: Math.min(
                          200,
                          Math.max(
                            0,
                            (rule.maximum ?? 0) - (rule.minimum ?? 0) + 1,
                          ),
                        ),
                      },
                      (_, i) => (rule.minimum ?? 0) + i,
                    ).map((v) => (
                      <option key={v} value={v}>
                        {retentionAmount(v, rule.unit)}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className="p-3 text-xs text-muted">
                  <p>Всего: {rule.total ?? 0}</p>
                  <p>В архиве: {rule.archived ?? 0}</p>
                  {!!rule.held && <p>Под защитой: {rule.held}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!base.unconfiguredCount && (
        <p className="text-xs text-muted">
          Ещё {base.unconfiguredCount} событий без согласованной категории
          хранения остаются в текущей истории.
        </p>
      )}
      <p className="text-xs text-muted">
        Счётчики приведены по всей истории школы, включая демонстрационные
        записи, без фильтров списка.
      </p>
      <p className="text-xs text-muted">
        Для телеметрии используется окончание учебного года из календаря. Записи
        без учебного года и записи под защитой не переходят в архив
        автоматически. Продление срока возвращает подходящие записи в текущую
        историю.
      </p>
      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-13 text-red-700"
        >
          {forbidden
            ? "Нет права изменять сроки хранения."
            : stale
              ? "Расчёт устарел: политика, состав записей или защита истории изменились. Обновите расчёт или загрузите актуальные сроки."
              : "Не удалось выполнить действие. Повторите попытку."}
        </div>
      )}
      {reloadError && (
        <p role="alert" className="text-13 text-red-600">
          Не удалось загрузить актуальную политику.
        </p>
      )}
      {preview && !stale && (
        <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h3 className="font-semibold">Подтвердите изменение сроков</h3>
          <ul className="space-y-1 text-13">
            {base.rules
              ?.filter((r) => (r.amount ?? 0) !== (draft[r.key!] ?? 0))
              .map((r) => (
                <li key={r.key}>
                  {r.label}: {retentionAmount(r.amount ?? 0, r.unit)} →{" "}
                  {retentionAmount(draft[r.key!] ?? 0, r.unit)}
                </li>
              ))}
          </ul>
          <p>
            В архив перейдёт: <strong>{preview.toArchive ?? 0}</strong>
          </p>
          <p>
            В текущую историю вернётся:{" "}
            <strong>{preview.toRestore ?? 0}</strong>
          </p>
          <p className="text-xs text-muted">
            Расчёт на {dateTime(preview.createdAt, base.timezone ?? "UTC")}.
            Сроки начнут действовать после подтверждения. События не удаляются.
          </p>
          {expired ? (
            <p role="alert" className="text-13 text-amber-900">
              Срок действия расчёта истёк. Выполните расчёт ещё раз.
            </p>
          ) : (
            <Button
              variant="navy"
              loading={confirm.isPending}
              disabled={pending || forbidden}
              onClick={() => confirm.mutate()}
            >
              Подтвердить сроки
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          loading={reloading}
          disabled={pending}
          onClick={() => void reload()}
        >
          Сбросить правки и загрузить актуальные сроки
        </Button>
        <Button
          variant="navy"
          loading={propose.isPending}
          disabled={pending || unchanged || forbidden}
          onClick={() => {
            confirm.reset();
            propose.mutate();
          }}
        >
          {preview ? "Обновить расчёт" : "Рассчитать изменения"}
        </Button>
      </div>
    </section>
  );
}
