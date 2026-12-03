import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  Settings2,
  Sparkles,
} from "lucide-react";
import type {
  JournalApi,
  JournalEvent,
  JournalGroup,
  JournalGroupBy,
  JournalQuery,
  JournalState,
} from "@/lib/actionJournalApi";
import { ApiError } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ErrorBlock, LoadingBlock } from "@/components/ui/StateBlock";
import {
  changedValue,
  dateTime,
  FIELD_LABELS,
  objectRoute,
  OUTCOMES,
  signalCompleteness,
} from "./journalModel";

export function Outcome({ value }: { value?: string }) {
  return (
    <Badge
      appearance="label"
      size="xs"
      tone={
        value === "SUCCESS"
          ? "green"
          : value === "FAILED"
            ? "red"
            : value === "DENIED"
              ? "amber"
              : "gray"
      }
    >
      {OUTCOMES[value ?? ""] ?? "Нет данных"}
    </Badge>
  );
}
export function Actor({
  actor,
  requestedBy,
}: Pick<JournalEvent, "actor" | "requestedBy">) {
  const system = actor?.kind === "SYSTEM";
  return (
    <div className="space-y-1">
      {system ? (
        <Badge
          appearance="label"
          size="xs"
          tone={actor.name === "AI" ? "navy" : "gray"}
          icon={
            actor.name === "AI" ? (
              <Sparkles className="size-3" aria-hidden />
            ) : (
              <Settings2 className="size-3" aria-hidden />
            )
          }
        >
          {actor.name ?? "System"}
        </Badge>
      ) : (
        <span
          title={
            actor?.nameOrigin === "CURRENT_DIRECTORY"
              ? "Текущее имя из справочника"
              : undefined
          }
        >
          {actor?.self ? "Вы" : (actor?.name ?? "Неизвестный инициатор")}
        </span>
      )}
      {actor?.roleLabel && (
        <p className="text-xs text-muted">{actor.roleLabel}</p>
      )}
      {requestedBy?.name && (
        <p className="text-xs text-muted">
          по запросу: {requestedBy.self ? "Вы" : requestedBy.name}
        </p>
      )}
    </div>
  );
}
export function ContextLine({ context }: Pick<JournalEvent, "context">) {
  return (
    <span>
      {["class", "subgroup", "subject", "lesson"]
        .map((k) => context?.[k]?.value)
        .filter(Boolean)
        .join(" · ") || "Контекст не указан"}
    </span>
  );
}
export function EventRow({
  event: item,
  timezone,
  onOpen,
}: {
  event: JournalEvent;
  timezone: string;
  onOpen: (id: string) => void;
}) {
  const fact = item.event,
    change =
      item.changes?.find(
        (c) => c.field === "scaleCode" || c.field === "value",
      ) ?? item.changes?.[0];
  return (
    <tr
      data-journal-row
      tabIndex={0}
      aria-label={`Открыть событие: ${item.title ?? "Событие"}`}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && ["Enter", " "].includes(e.key)) {
          e.preventDefault();
          if (fact?.eventId) onOpen(fact.eventId);
        }
      }}
      className="border-t border-line align-top hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-400"
      onClick={() => fact?.eventId && onOpen(fact.eventId)}
    >
      <td className="px-4 py-3">
        <p>{dateTime(fact?.occurredAt, timezone, true)}</p>
        <p className="mt-1 text-xs text-muted">
          {fact?.occurredAt
            ? dateTime(fact.occurredAt, timezone).split(",")[0]
            : "Нет данных"}
        </p>
      </td>
      <td className="px-4 py-3">
        <Actor actor={item.actor} requestedBy={item.requestedBy} />
      </td>
      <td className="px-4 py-3">
        {item.moduleLabel ?? "Нет данных"}
        {fact?.provenance !== "OFFICIAL" && (
          <p className="mt-1">
            <Badge size="xs" tone="amber">
              {fact?.provenance === "DEMO"
                ? "DEMO"
                : "Происхождение неизвестно"}
            </Badge>
          </p>
        )}
      </td>
      <td className="px-4 py-3">
        <button
          className="text-left hover:text-navy-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400 rounded"
          onClick={(e) => {
            e.stopPropagation();
            if (fact?.eventId) onOpen(fact.eventId);
          }}
        >
          {item.title ?? "Открыть событие"}
        </button>
        {change && (
          <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
            <span className="line-through">
              {changedValue(change.before, change.beforeState)}
            </span>
            <ArrowRight className="size-3 shrink-0" aria-hidden />
            <span className="text-ink">
              {changedValue(change.after, change.afterState)}
            </span>
          </div>
        )}
        {item.sourceLabel === "Сигнал клиента" && (
          <p className="mt-1 text-xs text-muted">Сигнал клиента</p>
        )}
      </td>
      <td className="px-4 py-3">
        <p>
          {item.context?.student?.value ?? item.object?.label ?? "Нет данных"}
        </p>
        <p className="mt-1 text-xs text-muted">
          <ContextLine context={item.context} />
        </p>
      </td>
      <td className="px-4 py-3">
        <Outcome value={fact?.outcome} />
      </td>
    </tr>
  );
}

export function GroupRows({
  group,
  by,
  api,
  query,
  owner,
  timezone,
  onOpen,
  onAccessLost,
}: {
  group: JournalGroup;
  by: JournalGroupBy;
  api: JournalApi;
  query: JournalQuery;
  owner: string;
  timezone: string;
  onOpen: (id: string) => void;
  onAccessLost: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const timeline = useInfiniteQuery({
    queryKey: ["action-journal", owner, "timeline", query, by, group.key],
    queryFn: ({ signal, pageParam }) =>
      api.timeline(
        by,
        group.key!,
        { ...query, page: undefined, size: 25, cursor: pageParam },
        signal,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? page.nextCursor : undefined),
    enabled: expanded && !group.standalone && !!group.key,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  useEffect(() => {
    if (
      timeline.error instanceof ApiError &&
      [401, 403, 404].includes(timeline.error.status)
    )
      onAccessLost();
  }, [timeline.error, onAccessLost]);
  if (group.standalone && group.singleEvent)
    return (
      <EventRow event={group.singleEvent} timezone={timezone} onOpen={onOpen} />
    );
  const attempt = group.attempt;
  const statusLabels: Record<string, string> = {
    RETURNED: "Возвращена на доработку",
    SUBMITTED: "Отправлена",
    DONE: "Принята",
    IN_PROGRESS: "В процессе",
    COMPLETED: "Завершена",
    RESET: "Сброшена",
  };
  return (
    <Fragment>
      <tr
        data-journal-row
        tabIndex={0}
        aria-label={`Группа: ${group.title ?? "События"}`}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && ["Enter", " "].includes(e.key)) {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className="border-t border-line align-top bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-400"
      >
        <td className="px-4 py-3">
          <p>
            {dateTime(group.firstOccurredAt, timezone, true)}
            {group.firstOccurredAt !== group.lastOccurredAt && (
              <>–{dateTime(group.lastOccurredAt, timezone, true)}</>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">
            {group.firstOccurredAt
              ? dateTime(group.firstOccurredAt, timezone).split(",")[0]
              : "Нет данных"}
          </p>
        </td>
        <td className="px-4 py-3">
          <Actor actor={group.actor} />
          {group.participantName && (
            <p className="mt-1 text-xs text-muted">
              Участник: {group.participantName}
            </p>
          )}
        </td>
        <td className="px-4 py-3">{group.moduleLabel}</td>
        <td className="px-4 py-3">
          <button
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="flex items-start gap-2 text-left font-medium text-navy-700 focus-visible:ring-2 focus-visible:ring-navy-400 rounded"
          >
            {expanded ? (
              <ChevronDown className="size-4 shrink-0" aria-hidden />
            ) : (
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            )}
            <span>
              {group.title}
              <span className="mt-1 block text-xs font-normal text-muted">
                {group.visibleCount ?? 0} событий
              </span>
            </span>
          </button>
          {attempt && (
            <div className="mt-2 space-y-1 text-xs text-muted">
              <p>
                {statusLabels[attempt.status ?? ""] ??
                  attempt.status ??
                  "Статус неизвестен"}
              </p>
              <p>Вариант: {attempt.variant ?? "нет данных"}</p>
              {signalCompleteness(attempt).incomplete && (
                <p className="font-medium text-orange-700">
                  {signalCompleteness(attempt).text}
                </p>
              )}
              {attempt.score != null && (
                <p>
                  Результат: {attempt.score}
                  {attempt.maximum != null ? ` из ${attempt.maximum}` : ""}
                </p>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-3">
          <ContextLine context={group.context} />
        </td>
        <td className="px-4 py-3">
          <Outcome value={group.outcome} />
          {group.outcome === "MIXED" && (
            <p className="mt-2 text-xs text-muted">
              Успешно: {group.outcomes?.successful ?? 0}
              <br />
              Ошибок: {group.outcomes?.failed ?? 0}
              <br />
              Отказов: {group.outcomes?.denied ?? 0}
            </p>
          )}
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={6} className="border-t border-line bg-surface px-6 py-4">
            {timeline.isPending ? (
              <LoadingBlock label="Загрузка событий группы…" />
            ) : timeline.isError ? (
              <ErrorBlock
                message="Не удалось открыть группу"
                onRetry={() => void timeline.refetch()}
              />
            ) : (
              <div className="ml-3 border-l-2 border-line pl-6">
                {timeline.data.pages
                  .flatMap((p) => p.items ?? [])
                  .map((item) => (
                    <div
                      key={item.event?.eventId}
                      className="relative flex flex-wrap items-start gap-x-5 gap-y-2 border-b border-line py-3 last:border-0"
                    >
                      <span className="absolute -left-8 top-5 size-3 rounded-full border-2 border-surface bg-navy-700" />
                      <span className="w-20 shrink-0 text-xs text-muted">
                        {dateTime(item.event?.occurredAt, timezone, true, true)}
                      </span>
                      <button
                        className="min-w-0 flex-1 text-left text-13 hover:text-navy-700 focus-visible:ring-2 focus-visible:ring-navy-400"
                        onClick={() =>
                          item.event?.eventId && onOpen(item.event.eventId)
                        }
                      >
                        {item.title}
                        <span className="mt-1 block text-xs text-muted">
                          {item.sourceLabel}
                        </span>
                      </button>
                      <Outcome value={item.event?.outcome} />
                    </div>
                  ))}
                {timeline.hasNextPage && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    loading={timeline.isFetchingNextPage}
                    onClick={() => void timeline.fetchNextPage()}
                  >
                    Показать ещё события
                  </Button>
                )}
                {attempt && (
                  <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                    <Info className="size-4 shrink-0" aria-hidden />
                    {signalCompleteness(attempt).text} Потеря фокуса или связи
                    сама по себе не подтверждает нарушение.
                  </p>
                )}
              </div>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function EventDrawer({
  id,
  api,
  owner,
  provenance,
  history,
  timezone,
  onClose,
  onUnavailable,
}: {
  id: string;
  api: JournalApi;
  owner: string;
  provenance: JournalState["provenance"];
  history?: JournalQuery["history"];
  timezone: string;
  onClose: () => void;
  onUnavailable: () => void;
}) {
  const details = useQuery({
    queryKey: ["action-journal", owner, "detail", id, provenance, history],
    queryFn: ({ signal }) => api.details(id, provenance, signal, history),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  useEffect(() => {
    if (
      details.error instanceof ApiError &&
      [401, 403, 404].includes(details.error.status)
    )
      onUnavailable();
  }, [details.error, onUnavailable]);
  const item = details.data,
    fact = item?.event,
    route = item ? objectRoute(item) : null;
  return (
    <Modal
      open
      onClose={onClose}
      title={item?.title ?? "Карточка события"}
      subtitle="История только для просмотра"
      placement="right"
      size="drawer-narrow"
      appearance="drawer"
      scrollable
      footer={
        <div className="flex justify-between gap-3">
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
          {route && (
            <Link
              className="inline-flex items-center gap-2 text-sm font-semibold text-navy-700"
              to={route}
            >
              Открыть объект
              <ExternalLink className="size-4" aria-hidden />
            </Link>
          )}
        </div>
      }
    >
      {details.isPending ? (
        <LoadingBlock />
      ) : details.isError ? (
        <ErrorBlock
          message={
            details.error instanceof ApiError && details.error.status === 404
              ? "Событие больше недоступно. Обновите список."
              : "Не удалось загрузить событие"
          }
          onRetry={() => void details.refetch()}
        />
      ) : (
        item && (
          <div className="space-y-6 text-sm text-ink">
            <div className="flex items-center justify-between gap-3">
              <Outcome value={fact?.outcome} />
              <span className="text-xs text-muted">
                {dateTime(fact?.occurredAt, item.timezone ?? timezone)}
              </span>
            </div>
            <p className="break-all text-xs text-muted">ID: {fact?.eventId}</p>
            <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
              <dt className="text-muted">Инициатор</dt>
              <dd>
                <Actor actor={item.actor} requestedBy={item.requestedBy} />
              </dd>
              <dt className="text-muted">Источник</dt>
              <dd>{item.sourceLabel}</dd>
              <dt className="text-muted">Модуль</dt>
              <dd>{item.moduleLabel}</dd>
              <dt className="text-muted">Объект</dt>
              <dd>{item.object?.label ?? "Нет данных"}</dd>
              {Object.entries(item.context ?? {}).map(([key, label]) => (
                <Fragment key={key}>
                  <dt className="text-muted">
                    {FIELD_LABELS[key] ?? "Контекст"}
                  </dt>
                  <dd>
                    {label.value ?? "Нет данных"}
                    {label.origin === "CURRENT_DIRECTORY" && (
                      <span className="mt-1 block text-xs text-muted">
                        Текущее название
                      </span>
                    )}
                  </dd>
                </Fragment>
              ))}
            </dl>
            {item.object?.explanation && (
              <p className="rounded-lg bg-slate-50 p-3 text-13 text-muted">
                {item.object.explanation}
              </p>
            )}
            {item.reason && (
              <div className="rounded-lg bg-amber-50 p-3">
                <p className="font-medium">Причина</p>
                <p className="mt-1 text-13">{item.reason}</p>
              </div>
            )}
            <section>
              <h3 className="mb-3 font-semibold">Изменения</h3>
              {item.changes?.length ? (
                <div className="overflow-x-auto rounded-lg border border-line">
                  <table className="w-full text-left text-13">
                    <thead className="bg-slate-50 text-xs text-muted">
                      <tr>
                        <th className="p-3 font-medium">Поле</th>
                        <th className="p-3 font-medium">До</th>
                        <th className="p-3 font-medium">После</th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.changes.map((c) => (
                        <tr key={c.field} className="border-t border-line">
                          <td className="p-3">{c.label}</td>
                          <td className="p-3 text-muted">
                            {changedValue(c.before, c.beforeState)}
                          </td>
                          <td className="p-3">
                            {changedValue(c.after, c.afterState)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-13 text-muted">
                  Изменений полей нет или они не записаны.
                </p>
              )}
            </section>
            {item.attempt && (
              <section className="space-y-2 rounded-lg bg-slate-50 p-4">
                <h3 className="font-semibold">
                  Попытка {item.attempt.number ?? "—"} · {item.attempt.title}
                </h3>
                <p>{item.attempt.learner}</p>
                <p
                  className={
                    signalCompleteness(item.attempt).incomplete
                      ? "text-xs font-medium text-orange-700"
                      : "text-xs text-muted"
                  }
                >
                  Сведения из текущего источника.{" "}
                  {signalCompleteness(item.attempt).text}
                </p>
              </section>
            )}
            <p className="text-xs text-muted">
              Часовой пояс: {item.timezone ?? timezone}. Неизвестные
              исторические значения не восстанавливаются из текущих данных.
            </p>
          </div>
        )
      )}
    </Modal>
  );
}
