import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Download } from "lucide-react";
import type {
  JournalApi,
  JournalExport,
  JournalPreferences,
  JournalRole,
  JournalState,
} from "@/lib/actionJournalApi";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { ErrorBlock, LoadingBlock } from "@/components/ui/StateBlock";
import { JournalRetention } from "./JournalRetention";
import { GROUPS, VIEWS } from "./journalModel";

export const DISPLAY_COLUMNS = [
  ["TIME", "Дата и время"],
  ["ACTOR", "Инициатор"],
  ["MODULE", "Модуль"],
  ["EVENT", "Действие"],
  ["OBJECT", "Объект и контекст"],
  ["OUTCOME", "Результат"],
] as const;

export function DisplayDialog({
  api,
  owner,
  role,
  preferences,
  state,
  onSaved,
  onPolicyChanged,
  onClose,
}: {
  api: JournalApi;
  owner: string;
  role: JournalRole;
  preferences: JournalPreferences;
  state: JournalState;
  onSaved: (p: JournalPreferences) => void;
  onPolicyChanged: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"display" | "retention">("display");
  const [draft, setDraft] = useState<JournalPreferences>({
    ...preferences,
    pageSize: state.pageSize,
    groupBy: state.groupBy ?? "OPERATION",
    columns: preferences.version
      ? preferences.columns
      : DISPLAY_COLUMNS.map(([v]) => v),
  });
  const save = useMutation({
    mutationFn: () => api.savePreferences(draft),
    onSuccess: onSaved,
  });
  // A successful server response, rather than role alone, enables the policy tab.
  const retention = useQuery({
    queryKey: ["action-journal", owner, "retention"],
    queryFn: ({ signal }) => api.archiveSettings(signal),
    enabled: role === "SUPER_ADMIN",
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  return (
    <Modal
      open
      title="Настройки журнала"
      onClose={onClose}
      size="lg"
      scrollable
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
          {tab === "display" && (
            <Button
              variant="navy"
              loading={save.isPending}
              disabled={!draft.columns?.length}
              onClick={() => save.mutate()}
            >
              Сохранить
            </Button>
          )}
        </div>
      }
    >
      <div className="mb-6 flex gap-5 border-b border-line text-sm">
        <button
          className={`pb-3 ${tab === "display" ? "border-b-2 border-navy-700 font-semibold text-navy-700" : "text-muted"}`}
          onClick={() => setTab("display")}
        >
          Отображение
        </button>
        {retention.isSuccess && (
          <button
            className={`pb-3 ${tab === "retention" ? "border-b-2 border-navy-700 font-semibold text-navy-700" : "text-muted"}`}
            onClick={() => setTab("retention")}
          >
            Политика хранения
          </button>
        )}
      </div>
      {tab === "display" ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Событий на странице">
              <Select
                value={draft.pageSize}
                onChange={(e) =>
                  setDraft((s) => ({ ...s, pageSize: Number(e.target.value) }))
                }
              >
                {[25, 50, 100, 200].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Группировка по умолчанию">
              <Select
                value={draft.groupBy}
                onChange={(e) =>
                  setDraft((s) => ({
                    ...s,
                    groupBy: e.target.value as JournalPreferences["groupBy"],
                  }))
                }
              >
                {GROUPS.filter(([v]) => !!v).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <fieldset>
            <legend className="label-base">Колонки таблицы</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {DISPLAY_COLUMNS.map(([v, label]) => (
                <label key={v} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-navy-700"
                    checked={draft.columns?.includes(v) ?? false}
                    onChange={(e) =>
                      setDraft((s) => ({
                        ...s,
                        columns: e.target.checked
                          ? [...(s.columns ?? []), v]
                          : s.columns?.filter((c) => c !== v),
                      }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-13 text-muted">
            Период, модули, вкладку и остальные условия можно сохранить через
            «Мои фильтры».
          </p>
          {save.isError && (
            <p role="alert" className="text-13 text-red-600">
              {save.error instanceof ApiError && save.error.status === 409
                ? "Настройки изменены в другом окне. Закройте настройки и обновите страницу."
                : "Не удалось сохранить настройки. Повторите попытку."}
            </p>
          )}
        </div>
      ) : retention.isSuccess && retention.data ? (
        <JournalRetention
          api={api}
          settings={retention.data}
          onSaved={onPolicyChanged}
        />
      ) : (
        <ErrorBlock
          message="Политика хранения недоступна"
          onRetry={() => void retention.refetch()}
        />
      )}
    </Modal>
  );
}

export function ExportDialog({
  open,
  api,
  owner,
  state,
  count,
  timezone,
  onClose,
  onAccessLost,
}: {
  open: boolean;
  api: JournalApi;
  owner: string;
  state: JournalState;
  count: number;
  timezone: string;
  onClose: () => void;
  onAccessLost: () => void;
}) {
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [job, setJob] = useState<JournalExport>();
  const [downloaded, setDownloaded] = useState(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = open;
    return () => {
      active.current = false;
    };
  }, [open]);
  const create = useMutation({
    mutationFn: () =>
      api.export({
        requestId,
        filter: state.filter ?? {},
        extra: state.extra,
        view: state.view,
        provenance: state.provenance ?? "OFFICIAL",
      }),
    onSuccess: (result) => setJob(result),
  });
  const status = useQuery({
    queryKey: ["action-journal", owner, "export", job?.id],
    queryFn: ({ signal }) => api.exportStatus(job!.id!, signal),
    enabled: open && !!job?.id,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
    refetchInterval: (q) =>
      open &&
      ["QUEUED", "RUNNING"].includes(q.state.data?.status ?? job?.status ?? "")
        ? 3000
        : false,
  });
  const current = status.isError ? undefined : (status.data ?? job);
  const download = useMutation({
    mutationFn: () => api.download(current!.id!),
    onSuccess: (blob) => {
      if (!active.current) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "Журнал действий.xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloaded(true);
    },
  });
  const error = create.error ?? status.error ?? download.error;
  const forbidden =
    error instanceof ApiError && [401, 403, 404].includes(error.status);
  useEffect(() => {
    if (forbidden) onAccessLost();
  }, [forbidden, onAccessLost]);
  const running = current?.status === "QUEUED" || current?.status === "RUNNING";
  const failed = current?.status === "FAILED" || current?.status === "EXPIRED";
  return (
    <Modal
      open={open}
      title="Экспорт в Excel"
      onClose={onClose}
      size="md"
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
          {!job && (
            <Button
              variant="navy"
              loading={create.isPending}
              disabled={count > 5000 || forbidden}
              icon={<Download className="size-4" aria-hidden />}
              onClick={() => create.mutate()}
            >
              Сформировать
            </Button>
          )}
          {current?.status === "READY" && !forbidden && (
            <Button
              variant="navy"
              icon={<Download className="size-4" aria-hidden />}
              loading={download.isPending}
              onClick={() => download.mutate()}
            >
              Скачать
            </Button>
          )}
          {failed && !forbidden && (
            <Button
              variant="navy"
              onClick={() => {
                setJob(undefined);
                setRequestId(crypto.randomUUID());
                create.reset();
                download.reset();
              }}
            >
              Новая выгрузка
            </Button>
          )}
        </div>
      }
    >
      {!job && (
        <div className="space-y-4 text-sm">
          <p>
            В файл попадёт вся доступная выборка с текущими фильтрами — {count}{" "}
            событий.
          </p>
          <dl className="grid grid-cols-2 gap-3">
            <dt className="text-muted">Вкладка</dt>
            <dd>{VIEWS.find(([v]) => v === state.view)?.[1]}</dd>
            <dt className="text-muted">Период</dt>
            <dd>
              {state.filter?.from ?? "Без ограничения"} —{" "}
              {state.filter?.to ?? "Без ограничения"}
            </dd>
            <dt className="text-muted">Область</dt>
            <dd>
              {state.extra?.scope === "MY_CLASS"
                ? "Мой класс"
                : "Все доступные"}
            </dd>
            <dt className="text-muted">Режим</dt>
            <dd>
              {state.extra?.history === "ALL"
                ? "Текущая история и архив"
                : state.extra?.history === "ARCHIVE"
                  ? "Архив"
                  : "Текущая история"}
            </dd>
            <dt className="text-muted">История</dt>
            <dd>
              {state.provenance === "DEMO"
                ? "DEMO"
                : state.provenance === "UNKNOWN"
                  ? "Происхождение неизвестно"
                  : "Официальная"}
            </dd>
            <dt className="text-muted">Часовой пояс</dt>
            <dd>{timezone}</dd>
          </dl>
          <p className="text-xs text-muted">
            Группы будут представлены отдельными событиями с идентификаторами
            операций. Файл доступен ограниченное время, права проверяются при
            скачивании.
          </p>
          {count > 5000 && (
            <p role="alert" className="text-13 text-amber-900">
              Максимум 5000 событий. Уточните фильтры.
            </p>
          )}
        </div>
      )}
      {running && (
        <LoadingBlock label="Формируем файл. Это окно можно закрыть после завершения." />
      )}
      {current?.status === "READY" && (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <CheckCircle2 className="size-10 text-emerald-600" aria-hidden />
          <p className="font-semibold">
            {downloaded ? "Файл передан на скачивание" : "Файл готов"}
          </p>
          <p className="text-sm text-muted">{current.rowCount ?? 0} событий</p>
        </div>
      )}
      {failed && (
        <p role="alert" className="py-6 text-center text-sm text-muted">
          {current?.status === "EXPIRED"
            ? "Срок доступности файла истёк. Сформируйте новую выгрузку."
            : "Не удалось сформировать файл. Доступ мог измениться."}
        </p>
      )}
      {error && (
        <ErrorBlock
          message={
            forbidden
              ? "Выгрузка больше недоступна"
              : "Не удалось выполнить действие"
          }
          onRetry={
            forbidden
              ? undefined
              : () => {
                  if (status.isError) void status.refetch();
                  else if (download.isError) download.mutate();
                  else create.mutate();
                }
          }
        />
      )}
    </Modal>
  );
}
