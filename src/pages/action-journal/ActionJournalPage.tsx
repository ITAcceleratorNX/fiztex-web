import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  History,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  actionJournalApi,
  type JournalPreferences,
  type JournalRole,
  type JournalState,
} from "@/lib/actionJournalApi";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import {
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
} from "@/components/ui/StateBlock";
import { AdvancedFilters, SavedFilters } from "./JournalFilters";
import { DISPLAY_COLUMNS, DisplayDialog, ExportDialog } from "./JournalDialogs";
import { EventDrawer, EventRow, GroupRows } from "./JournalEvents";
import {
  GROUPS,
  initialJournalState,
  MODULE_LABELS,
  PERIODS,
  resolvePeriod,
  screenQuery,
  VIEWS,
} from "./journalModel";
import "./journal.css";
import { StatusNotice } from '@/components/ui/StatusNotice';

export function ActionJournalPage() {
  const { admin } = useAuth();
  if (!admin || !["ADMIN", "SUPER_ADMIN", "TEACHER"].includes(admin.role ?? ""))
    return (
      <ErrorBlock message="Журнал действий доступен учителям и администрации школы" />
    );
  return (
    <JournalScreen
      key={`${admin.email}:${admin.role}`}
      role={admin.role as JournalRole}
      owner={`${admin.email}:${admin.role}`}
    />
  );
}

function JournalScreen({ role, owner }: { role: JournalRole; owner: string }) {
  const api = useMemo(() => actionJournalApi(role), [role]);
  const client = useQueryClient();
  const [state, setState] = useState(initialJournalState);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim());
  const [modal, setModal] = useState<"filters" | "saved" | "settings" | null>(
    null,
  );
  const [selected, setSelected] = useState<string>();
  const [blocked, setBlocked] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportState, setExportState] = useState<JournalState>();
  const [notice, setNotice] = useState("");
  const root = ["action-journal", owner];
  // School timezone comes from the journal itself; no browser-local date assumptions.
  const bootstrap = useQuery({
    queryKey: [...root, "bootstrap"],
    queryFn: ({ signal }) => api.summary(signal),
    enabled: !blocked,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const preferences = useQuery({
    queryKey: [...root, "preferences"],
    queryFn: ({ signal }) => api.preferences(signal),
    enabled: bootstrap.isSuccess && !blocked,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const catalog = useQuery({
    queryKey: [...root, "catalog"],
    queryFn: ({ signal }) => api.catalog(signal),
    enabled: bootstrap.isSuccess && !blocked,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const today = new Date().toISOString().slice(0, 10);
  const timezone = bootstrap.data?.timezone ?? "UTC";
  const needsCalendar =
    state.period === "QUARTER" || state.period === "ACADEMIC_YEAR";
  const calendar = useQuery({
    queryKey: [...root, "calendar", state.filter?.academicYearId, today],
    queryFn: ({ signal }) => api.calendar(state.filter?.academicYearId, signal),
    enabled: needsCalendar && bootstrap.isSuccess && !blocked,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const period = resolvePeriod(state, timezone, calendar.data);
  const query = screenQuery(state, { from: period.from, to: period.to }, page);
  const ready =
    initialized &&
    bootstrap.isSuccess &&
    catalog.isSuccess &&
    !blocked &&
    !period.error &&
    (!needsCalendar || calendar.isSuccess);
  const events = useQuery({
    queryKey: [...root, "events", query],
    queryFn: ({ signal }) => api.events(query, signal),
    enabled: ready && !state.groupBy,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const groups = useQuery({
    queryKey: [...root, "groups", query],
    queryFn: ({ signal }) => api.groups(query, signal),
    enabled: ready && !!state.groupBy,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const archiveQuery = {
    ...query,
    page: undefined,
    size: undefined,
    cursor: undefined,
    groupBy: undefined,
    history: undefined,
  };
  const archiveOverview = useQuery({
    queryKey: [...root, "archive-summary", archiveQuery],
    queryFn: ({ signal }) => api.archiveSummary(archiveQuery, signal),
    enabled: ready,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const archived = state.extra?.history === "ARCHIVE";
  const allHistory = state.extra?.history === "ALL";
  const result = state.groupBy ? groups : events;
  const counts = ready ? result.data?.counts : undefined;
  const pagination = ready ? result.data?.pagination : undefined;
  const accessLost = useCallback(() => {
    setSelected(undefined);
    setModal(null);
    setExportOpen(false);
    setExportState(undefined);
    setBlocked(true);
  }, []);
  useEffect(() => {
    if (blocked) {
      void client.cancelQueries({ queryKey: ["action-journal", owner] });
      client.removeQueries({ queryKey: ["action-journal", owner] });
    }
  }, [blocked, client, owner]);
  const mainError =
    bootstrap.error ??
    preferences.error ??
    catalog.error ??
    result.error ??
    archiveOverview.error;
  useEffect(() => {
    if (mainError instanceof ApiError && [401, 403].includes(mainError.status))
      accessLost();
  }, [mainError, accessLost]);
  useEffect(() => {
    if (preferences.data && !initialized) {
      const p = preferences.data;
      setState((s) => ({
        ...s,
        ...(p.version
          ? { pageSize: p.pageSize ?? 25, groupBy: p.groupBy }
          : {}),
      }));
      setInitialized(true);
    }
  }, [preferences.data, initialized]);
  useEffect(() => {
    setState((s) =>
      s.filter?.search === (debouncedSearch || undefined)
        ? s
        : {
            ...s,
            filter: { ...s.filter, search: debouncedSearch || undefined },
          },
    );
    setPage(0);
    setSelected(undefined);
  }, [debouncedSearch]);
  const lastSelection = useRef("");
  const selectionKey = JSON.stringify({ ...query, page: undefined });
  useEffect(() => {
    if (lastSelection.current && lastSelection.current !== selectionKey) {
      setSelected(undefined);
      void client.cancelQueries({
        predicate: (q) =>
          q.queryKey[0] === "action-journal" &&
          q.queryKey[1] === owner &&
          ["timeline", "detail"].includes(String(q.queryKey[2])),
      });
      client.removeQueries({
        predicate: (q) =>
          q.queryKey[0] === "action-journal" &&
          q.queryKey[1] === owner &&
          ["timeline", "detail"].includes(String(q.queryKey[2])),
      });
    }
    lastSelection.current = selectionKey;
  }, [selectionKey, client, owner]);
  function apply(next: JournalState) {
    setState(next);
    setSearch(next.filter?.search ?? "");
    setPage(0);
    setSelected(undefined);
    setModal(null);
  }
  function reset() {
    apply({
      ...initialJournalState(),
      period: archived ? "ALL" : "WEEK",
      extra: { history: archived ? "ARCHIVE" : "CURRENT" },
    });
    setNotice("Фильтры сброшены");
  }
  function savedPreferences(value: JournalPreferences) {
    client.setQueryData([...root, "preferences"], value);
    apply({ ...state, pageSize: value.pageSize, groupBy: value.groupBy });
    setNotice("Настройки сохранены");
  }
  const modules = [
    ...new Set(
      catalog.data?.map((c) => c.module).filter((v): v is string => !!v) ?? [],
    ),
  ].sort();
  const advancedCount =
    Object.entries(state.filter ?? {}).filter(
      ([k, v]) =>
        !["search", "module", "outcome", "from", "to"].includes(k) &&
        v != null &&
        v !== "",
    ).length +
    Object.entries(state.extra ?? {}).filter(
      ([k, v]) =>
        k !== "outcomes" &&
        k !== "scope" &&
        v != null &&
        (!Array.isArray(v) || v.length),
    ).length +
    (state.provenance !== "OFFICIAL" ? 1 : 0);
  const columns = preferences.data?.version
    ? (preferences.data.columns ?? [])
    : DISPLAY_COLUMNS.map(([v]) => v);
  const hidden = DISPLAY_COLUMNS.filter(([v]) => !columns.includes(v))
    .map(([v]) => v)
    .join(" ");
  const retry = () => {
    setBlocked(false);
    void client.invalidateQueries({ queryKey: root });
  };
  if (blocked)
    return (
      <ErrorBlock
        message="Доступ к журналу изменился. Недоступные данные скрыты. Обновите список, чтобы проверить текущие права."
        onRetry={retry}
      />
    );

  return (
    <div className="action-journal space-y-5 text-ink">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-28 font-semibold tracking-tight">
            Журнал действий
          </h1>
          <p className="mt-1 text-sm text-muted">
            {role === "TEACHER"
              ? "Ваши действия и события ваших классов, предметов и учеников"
              : "События школы по всем модулям, доступным вашей роли"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="md"
            icon={<Settings2 className="size-4" aria-hidden />}
            disabled={!preferences.isSuccess}
            onClick={() => setModal("settings")}
          >
            Настройки
          </Button>
          <Button
            variant="secondary"
            size="md"
            icon={<Archive className="size-4" aria-hidden />}
            disabled={!ready || !archiveOverview.isSuccess}
            onClick={() =>
              apply({
                ...state,
                extra: {
                  ...state.extra,
                  history: archived ? "CURRENT" : "ARCHIVE",
                },
              })
            }
          >
            {archived
              ? "Текущая история"
              : `Архив${archiveOverview.data?.archived ? ` · ${archiveOverview.data.archived}` : ""}`}
          </Button>
          <Button
            variant="secondary"
            size="md"
            icon={<Download className="size-4" aria-hidden />}
            disabled={
              !ready ||
              !result.isSuccess ||
              search.trim() !== (state.filter?.search ?? "")
            }
            onClick={() => {
              setExportState({
                ...state,
                filter: { ...state.filter, from: period.from, to: period.to },
              });
              setExportOpen(true);
            }}
          >
            Экспорт в Excel
          </Button>
        </div>
      </header>
      {role === "TEACHER" && (
        <div
          className="inline-flex rounded-lg border border-line bg-surface p-1 text-13"
          aria-label="Область событий"
        >
          {[
            ["ALL_AVAILABLE", "Все доступные"],
            ["MY_CLASS", "Мой класс"],
          ].map(([v, label]) => (
            <button
              key={v}
              aria-pressed={(state.extra?.scope ?? "ALL_AVAILABLE") === v}
              className={`rounded-md px-3 py-2 transition ${(state.extra?.scope ?? "ALL_AVAILABLE") === v ? "bg-navy-700 text-white" : "text-muted hover:bg-slate-50"}`}
              onClick={() =>
                apply({
                  ...state,
                  extra: {
                    ...state.extra,
                    scope: v as "MY_CLASS" | "ALL_AVAILABLE",
                  },
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        role="tablist"
        aria-label="Виды событий"
        className="flex gap-6 overflow-x-auto border-b border-line"
      >
        {VIEWS.map(([v, label, counter]) => (
          <button
            key={v}
            role="tab"
            aria-selected={state.view === v}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-13 transition ${state.view === v ? "border-navy-700 font-semibold text-navy-700" : "border-transparent text-muted hover:text-ink"}`}
            onClick={() => apply({ ...state, view: v })}
          >
            {label}
            {counts && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs tabular-nums">
                {counts[counter] ?? 0}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400"
            aria-hidden
          />
          <TextInput
            aria-label="ФИО или ID события"
            className="h-10 pl-9 text-13"
            value={search}
            maxLength={128}
            placeholder="ФИО или ID события"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          aria-label="Период событий"
          className="h-10 w-auto min-w-36 text-13"
          value={state.period}
          onChange={(e) => apply({ ...state, period: e.target.value })}
        >
          {PERIODS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Модуль"
          className="h-10 w-auto min-w-36 text-13"
          value={
            state.extra?.modules?.length
              ? "multiple"
              : (state.filter?.module ?? "")
          }
          onChange={(e) =>
            apply({
              ...state,
              filter: {
                ...state.filter,
                module: e.target.value || undefined,
                eventType: undefined,
                objectType: undefined,
                objectId: undefined,
              },
              extra: { ...state.extra, modules: undefined },
            })
          }
        >
          <option value="">Все модули</option>
          {state.extra?.modules?.length && (
            <option value="multiple">
              Модулей: {state.extra.modules.length}
            </option>
          )}
          {modules.map((m) => (
            <option key={m} value={m}>
              {MODULE_LABELS[m] ?? m}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Результат"
          className="h-10 w-auto min-w-32 text-13"
          value={
            state.extra?.outcomes?.join(",") ?? state.filter?.outcome ?? ""
          }
          onChange={(e) =>
            apply({
              ...state,
              filter: { ...state.filter, outcome: undefined },
              extra: {
                ...state.extra,
                outcomes: e.target.value
                  ? e.target.value.split(",")
                  : undefined,
              },
            })
          }
        >
          <option value="">Все результаты</option>
          <option value="SUCCESS">Успешно</option>
          <option value="FAILED">Ошибка</option>
          <option value="DENIED">Отказ</option>
          <option value="FAILED,DENIED">Ошибка и отказ</option>
        </Select>
        <Button
          variant="secondary"
          size="sm"
          icon={<Filter className="size-4" aria-hidden />}
          disabled={
            !bootstrap.isSuccess || !catalog.isSuccess || !!period.error
          }
          onClick={() => setModal("filters")}
        >
          Ещё фильтры{advancedCount > 0 ? ` · ${advancedCount}` : ""}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Bookmark className="size-4" aria-hidden />}
          disabled={!!period.error}
          onClick={() => setModal("saved")}
        >
          Мои фильтры
        </Button>
        <Select
          aria-label="Группировка"
          className="ml-auto h-10 w-auto min-w-40 text-13"
          value={state.groupBy ?? ""}
          onChange={(e) =>
            apply({
              ...state,
              groupBy: (e.target.value || undefined) as JournalState["groupBy"],
            })
          }
        >
          {GROUPS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {state.period === "CUSTOM" && (
        <div className="flex flex-wrap gap-3">
          <Field label="С даты">
            <TextInput
              type="date"
              value={state.filter?.from ?? ""}
              onChange={(e) =>
                apply({
                  ...state,
                  filter: { ...state.filter, from: e.target.value },
                })
              }
            />
          </Field>
          <Field label="По дату">
            <TextInput
              type="date"
              value={state.filter?.to ?? ""}
              onChange={(e) =>
                apply({
                  ...state,
                  filter: { ...state.filter, to: e.target.value },
                })
              }
            />
          </Field>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {period.from && period.to
            ? `Период: ${period.from} — ${period.to} · `
            : ""}
          Часовой пояс школы: {bootstrap.isSuccess ? timezone : "загрузка…"}
        </span>
        <Button
          variant="link"
          size="text"
          icon={<X className="size-3" aria-hidden />}
          onClick={reset}
        >
          Сбросить фильтры
        </Button>
      </div>
      {notice && (
        <p role="status" className="text-13 text-muted">
          {notice}
        </p>
      )}
      {(archived || allHistory) && (
        <p
          role="status"
          className="rounded-lg border border-line bg-info-bg px-4 py-3 text-13"
        >
          <strong>
            {allHistory ? "Текущая история и архив" : "Архив"} · Только
            просмотр.
          </strong>{" "}
          Фильтры, карточки и выгрузка работают в пределах ваших текущих прав.
        </p>
      )}
      {state.provenance !== "OFFICIAL" && (
        <StatusNotice tone="warning">
          {state.provenance === "DEMO"
            ? "DEMO: демонстрационные события показаны отдельно от официальной истории."
            : "Происхождение этих записей не подтверждено. Они не смешиваются с официальной историей."}
        </StatusNotice>
      )}
      {mainError && !result.isFetching ? (
        <ErrorBlock message="Не удалось загрузить журнал" onRetry={retry} />
      ) : period.error && (!needsCalendar || !calendar.isPending) ? (
        <ErrorBlock
          message={period.error}
          onRetry={needsCalendar ? () => void calendar.refetch() : undefined}
        />
      ) : !ready || result.isPending ? (
        <div className="rounded-xl border border-line bg-surface">
          <LoadingBlock label="Загружаем журнал действий…" />
        </div>
      ) : !result.data?.items?.length ? (
        <div className="rounded-xl border border-line bg-surface">
          <EmptyBlock
            icon={<History className="size-7" aria-hidden />}
            title={
              counts?.total === 0
                ? "По выбранным условиям событий нет"
                : "В этой вкладке событий нет"
            }
            description={
              archived
                ? "В выбранном периоде нет доступных архивных событий. Можно посмотреть архив за всё время."
                : "Измените период или фильтры. Журнал показывает только доступную вам историю."
            }
            action={
              <Button
                variant="secondary"
                onClick={
                  archived
                    ? () =>
                        apply({
                          ...state,
                          period: "ALL",
                          filter: {
                            ...state.filter,
                            from: undefined,
                            to: undefined,
                          },
                        })
                    : reset
                }
              >
                {archived ? "Показать архив за всё время" : "Сбросить фильтры"}
              </Button>
            }
          />
        </div>
      ) : (
        <div
          className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm"
          aria-busy={result.isFetching}
        >
          <div className="overflow-x-auto">
            <table
              className="journal-table w-full min-w-journal text-left text-13"
              data-hidden-columns={hidden}
            >
              <thead>
                <tr
                  data-journal-row
                  className="text-11 uppercase tracking-wide text-slate-400"
                >
                  {DISPLAY_COLUMNS.map(([key, label]) => (
                    <th key={key} scope="col" className="px-4 py-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.groupBy
                  ? groups.data?.items?.map((group) => (
                      <GroupRows
                        key={`${selectionKey}:${page}:${group.key}:${archiveOverview.data?.policyRevision}`}
                        group={group}
                        by={state.groupBy!}
                        api={api}
                        query={query}
                        owner={owner}
                        timezone={timezone}
                        onOpen={setSelected}
                        onAccessLost={accessLost}
                      />
                    ))
                  : events.data?.items?.map((item) => (
                      <EventRow
                        key={item.event?.eventId}
                        event={item}
                        timezone={timezone}
                        onOpen={setSelected}
                      />
                    ))}
              </tbody>
            </table>
          </div>
          <nav
            aria-label="Страницы журнала"
            className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-13 text-muted"
          >
            <span aria-live="polite">
              Показано {pagination?.from ?? 0}–{pagination?.to ?? 0} из{" "}
              {pagination?.totalElements ?? 0}
              {state.groupBy ? " групп" : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label="Предыдущая страница"
                disabled={!pagination?.hasPrevious || result.isFetching}
                onClick={() => {
                  setPage((p) => p - 1);
                  setSelected(undefined);
                }}
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <span>
                {(pagination?.page ?? 0) + 1} из {pagination?.totalPages ?? 1}
              </span>
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label="Следующая страница"
                disabled={!pagination?.hasNext || result.isFetching}
                onClick={() => {
                  setPage((p) => p + 1);
                  setSelected(undefined);
                }}
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </nav>
        </div>
      )}
      {modal === "filters" && (
        <AdvancedFilters
          state={{
            ...state,
            filter: { ...state.filter, from: period.from, to: period.to },
          }}
          api={api}
          owner={owner}
          catalog={catalog.data ?? []}
          onApply={apply}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "saved" && (
        <SavedFilters
          state={state}
          api={api}
          owner={owner}
          onApply={apply}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "settings" && preferences.data && (
        <DisplayDialog
          state={state}
          api={api}
          owner={owner}
          role={role}
          preferences={preferences.data}
          onSaved={savedPreferences}
          onPolicyChanged={() => {
            setModal(null);
            setSelected(undefined);
            setExportOpen(false);
            setExportState(undefined);
            setNotice("Сроки сохранены. Архив обновлён.");
            void client.invalidateQueries({ queryKey: root });
          }}
          onClose={() => setModal(null)}
        />
      )}
      {selected && (
        <EventDrawer
          key={`${selectionKey}:${selected}`}
          id={selected}
          api={api}
          owner={owner}
          provenance={state.provenance}
          history={state.extra?.history ?? "CURRENT"}
          timezone={timezone}
          onClose={() => setSelected(undefined)}
          onUnavailable={accessLost}
        />
      )}
      {exportState && (
        <ExportDialog
          key={JSON.stringify(exportState)}
          open={exportOpen}
          state={exportState}
          api={api}
          owner={owner}
          count={
            counts?.[VIEWS.find(([v]) => v === state.view)?.[2] ?? "total"] ?? 0
          }
          timezone={timezone}
          onClose={() => setExportOpen(false)}
          onAccessLost={accessLost}
        />
      )}
    </div>
  );
}
