import { request, requestBlob } from "./api";
import type { Schema } from "./apiSchemas";

export type JournalEvent = Schema<"ActionJournalScreenEvent">;
export type JournalGroup = Schema<"ActionJournalScreenGroup">;
export type JournalState = Schema<"ActionJournalSavedFilterState">;
export type JournalFilter = Schema<"ActionJournalFilter">;
export type JournalExtra = Schema<"ActionJournalScreenFilter">;
export type JournalView = NonNullable<JournalState["view"]>;
export type JournalGroupBy = NonNullable<JournalState["groupBy"]>;
export type JournalSaved = Schema<"ActionJournalSavedFilter">;
export type JournalPreferences = Schema<"ActionJournalPreferences">;
export type JournalExport = Schema<"ActionJournalExportJob">;
export type JournalCatalog = Schema<"ActionJournalCatalogEntry">;
export type JournalCalendar = Schema<"GradebookContextView">;
export type JournalOption = Schema<"ActionJournalFilterOption">;
export type JournalArchiveSettings = Schema<"ActionJournalArchiveSettings">;
export type JournalArchivePreview = Schema<"ActionJournalArchivePreview">;
export type JournalRole = "ADMIN" | "SUPER_ADMIN" | "TEACHER";
export type JournalQuery = JournalFilter &
  JournalExtra & {
    view?: JournalView;
    provenance?: JournalState["provenance"];
    page?: number;
    size?: number;
    groupBy?: JournalGroupBy;
    cursor?: string;
  };

export function journalQuery(values: JournalQuery): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (
      value != null &&
      value !== "" &&
      (!Array.isArray(value) || value.length)
    ) {
      params.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
  });
  return params.size ? `?${params}` : "";
}

export function actionJournalApi(role: JournalRole) {
  const base =
    role === "TEACHER" ? "/teacher/action-journal" : "/admin/action-journal";
  return {
    events: (query: JournalQuery, signal?: AbortSignal) =>
      request<Schema<"ActionJournalScreenEventPage">>(
        `${base}/events/page${journalQuery(query)}`,
        { signal },
      ),
    groups: (query: JournalQuery, signal?: AbortSignal) =>
      request<Schema<"ActionJournalScreenGroupPage">>(
        `${base}/groups/page${journalQuery(query)}`,
        { signal },
      ),
    summary: (signal?: AbortSignal) =>
      request<Schema<"ActionJournalScreenTotals">>(`${base}/summary`, {
        signal,
      }),
    details: (
      id: string,
      provenance: JournalState["provenance"],
      signal?: AbortSignal,
      history: JournalExtra["history"] = "CURRENT",
    ) =>
      request<JournalEvent>(
        `${base}/events/${encodeURIComponent(id)}/details${journalQuery({ provenance, history })}`,
        { signal },
      ),
    timeline: (
      by: JournalGroupBy,
      key: string,
      query: JournalQuery,
      signal?: AbortSignal,
    ) =>
      request<Schema<"ActionJournalScreenTimeline">>(
        `${base}/groups/${by}/${encodeURIComponent(key)}/timeline${journalQuery(query)}`,
        { signal },
      ),
    catalog: (signal?: AbortSignal) =>
      request<JournalCatalog[]>(`${base}/catalog/details`, { signal }),
    values: (
      field: string,
      query: JournalFilter & Pick<JournalQuery, "provenance">,
      signal?: AbortSignal,
    ) =>
      request<string[]>(
        `${base}/filter-values/${field}${journalQuery(query)}`,
        { signal },
      ),
    options: (field: string, query: JournalQuery, signal?: AbortSignal) =>
      request<Schema<"ActionJournalFilterOptionPage">>(
        `${base}/filter-options/${field}${journalQuery(query)}`,
        { signal },
      ),
    archiveSummary: (query: JournalQuery, signal?: AbortSignal) =>
      request<Schema<"ActionJournalArchiveOverview">>(
        `${base}/archive/summary${journalQuery(query)}`,
        { signal },
      ),
    archiveSettings: (signal?: AbortSignal) =>
      request<JournalArchiveSettings>(
        "/admin/action-journal/retention/settings",
        { signal },
      ),
    previewArchive: (body: Schema<"ActionJournalArchiveProposal">) =>
      request<JournalArchivePreview>(
        "/admin/action-journal/retention/settings/previews",
        { method: "POST", body },
      ),
    confirmArchive: (id: string) =>
      request<JournalArchivePreview>(
        `/admin/action-journal/retention/settings/previews/${encodeURIComponent(id)}/confirmation`,
        { method: "POST" },
      ),
    saved: (signal?: AbortSignal) =>
      request<JournalSaved[]>(`${base}/saved-filters`, { signal }),
    save: (id: string, body: Schema<"ActionJournalSavedFilterSave">) =>
      request<JournalSaved>(`${base}/saved-filters/${id}`, {
        method: "PUT",
        body,
      }),
    remove: (id: string, version: number) =>
      request<void>(`${base}/saved-filters/${id}?version=${version}`, {
        method: "DELETE",
      }),
    preferences: (signal?: AbortSignal) =>
      request<JournalPreferences>(`${base}/preferences`, { signal }),
    savePreferences: (body: JournalPreferences) =>
      request<JournalPreferences>(`${base}/preferences`, {
        method: "PUT",
        body,
      }),
    calendar: (year?: number, signal?: AbortSignal) =>
      request<JournalCalendar>(
        `/gradebook/context${journalQuery({ academicYearId: year })}`,
        { signal },
      ),
    export: (body: Schema<"ActionJournalExportRequest">) =>
      request<JournalExport>(`${base}/exports`, { method: "POST", body }),
    exportStatus: (id: string, signal?: AbortSignal) =>
      request<JournalExport>(`${base}/exports/${id}`, { signal }),
    download: (id: string, signal?: AbortSignal) =>
      requestBlob(`${base}/exports/${id}/file`, signal),
    retention: (signal?: AbortSignal) =>
      request<Schema<"ActionJournalRetentionPolicy">>(
        "/admin/action-journal/retention",
        { signal },
      ),
  };
}
export type JournalApi = ReturnType<typeof actionJournalApi>;
