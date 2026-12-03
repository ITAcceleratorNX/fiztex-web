import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { ActionJournalPage } from "./ActionJournalPage";

const api = vi.hoisted(() => ({
  summary: vi.fn(),
  preferences: vi.fn(),
  catalog: vi.fn(),
  events: vi.fn(),
  groups: vi.fn(),
  details: vi.fn(),
  timeline: vi.fn(),
  values: vi.fn(),
  options: vi.fn(),
  archiveSummary: vi.fn(),
  archiveSettings: vi.fn(),
  previewArchive: vi.fn(),
  confirmArchive: vi.fn(),
  saved: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
  savePreferences: vi.fn(),
  calendar: vi.fn(),
  export: vi.fn(),
  exportStatus: vi.fn(),
  download: vi.fn(),
  retention: vi.fn(),
}));
const auth = vi.hoisted(() => ({ role: "TEACHER" }));
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    admin: { email: "teacher@example.test", role: auth.role },
  }),
}));
vi.mock("@/lib/actionJournalApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/actionJournalApi")>()),
  actionJournalApi: () => api,
}));
const counts = {
  total: 3,
  changes: 2,
  activity: 1,
  system: 0,
  successful: 2,
  failed: 1,
  denied: 0,
  timezone: "Asia/Almaty",
};
const event = {
  title: "Изменена оценка",
  moduleLabel: "Оценки",
  sourceLabel: "Приложение",
  actor: {
    kind: "USER",
    id: 1,
    name: "Марина",
    role: "TEACHER",
    roleLabel: "Учитель",
    self: true,
    nameOrigin: "AT_ACTION",
  },
  context: {
    student: { value: "Дана Ахметова", origin: "CURRENT_DIRECTORY" },
    class: { value: "8А", origin: "CURRENT_DIRECTORY" },
  },
  changes: [
    {
      field: "scaleCode",
      label: "Оценка",
      before: "4",
      after: "5",
      beforeState: "VALUE",
      afterState: "VALUE",
    },
  ],
  object: {
    status: "ACTIVE",
    label: "Оценка",
    navigation: { kind: "LESSON_GRADEBOOK", parameters: { lessonId: "10" } },
  },
  event: {
    eventId: "11111111-1111-4111-8111-111111111111",
    occurredAt: "2026-12-03T09:32:00Z",
    outcome: "SUCCESS",
    provenance: "OFFICIAL",
  },
};
const page = {
  items: [event],
  counts,
  pagination: {
    page: 0,
    size: 25,
    from: 1,
    to: 1,
    totalElements: 3,
    totalPages: 3,
    hasNext: true,
    hasPrevious: false,
  },
};
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ActionJournalPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, user: userEvent.setup() };
}
beforeEach(() => {
  vi.clearAllMocks();
  auth.role = "TEACHER";
  api.archiveSummary.mockResolvedValue({
    current: 3,
    archived: 2,
    policyRevision: 0,
    policyState: "DRAFT",
    timezone: "Asia/Almaty",
  });
  api.options.mockImplementation(async (field: string) => ({
    items:
      field === "STUDENT_PROFILE_ID"
        ? [
            {
              value: "31",
              label: "Дана Ахметова",
              labelOrigin: "CURRENT_DIRECTORY",
            },
          ]
        : field === "ACTOR_ID"
          ? [
              { value: "1", label: "Самат", actorKind: "USER" },
              { value: "1", label: "Самат", actorKind: "APPLICANT" },
            ]
          : field === "ATTEMPT_ID"
            ? [
                {
                  value: "42",
                  label: "Алгебра · Попытка 2 · Дана Ахметова",
                  namespace: "homework",
                },
              ]
            : [
                {
                  value: "4",
                  label: field === "CLASS_ID" ? "8А" : "Доступное название",
                },
              ],
    hasMore: false,
  }));
  api.summary.mockResolvedValue(counts);
  api.preferences.mockResolvedValue({
    version: 0,
    pageSize: 50,
    groupBy: "OPERATION",
    columns: ["TIME", "EVENT"],
  });
  api.catalog.mockResolvedValue([
    {
      code: "grade.update",
      module: "grading",
      category: "CHANGES",
      outcome: "SUCCESS",
      objectType: "grade",
    },
  ]);
  api.events.mockResolvedValue(page);
  api.groups.mockResolvedValue({
    ...page,
    items: [
      {
        key: "homework:42",
        groupBy: "ATTEMPT",
        title: "Попытка 2 · Алгебра",
        visibleCount: 3,
        outcome: "MIXED",
        outcomes: { successful: 2, failed: 1, denied: 0 },
        firstOccurredAt: "2026-12-03T09:30:00Z",
        lastOccurredAt: "2026-12-03T09:35:00Z",
        context: {},
        attempt: {
          namespace: "homework",
          id: "42",
          number: 2,
          status: "SUBMITTED",
          telemetryState: "UNKNOWN",
        },
      },
    ],
  });
  api.details.mockResolvedValue(event);
  api.values.mockResolvedValue(["4", "7"]);
  api.saved.mockResolvedValue([]);
  api.save.mockResolvedValue({ id: "saved", version: 1 });
  api.remove.mockResolvedValue(undefined);
  api.savePreferences.mockResolvedValue({
    version: 1,
    pageSize: 25,
    groupBy: "OBJECT",
    columns: ["TIME", "EVENT"],
  });
  api.timeline.mockResolvedValue({
    items: [event],
    hasMore: true,
    nextCursor: "signed-cursor",
    visibleCount: 3,
  });
  api.export.mockResolvedValue({ id: "job-1", status: "QUEUED", rowCount: 3 });
  api.exportStatus.mockResolvedValue({
    id: "job-1",
    status: "READY",
    rowCount: 3,
  });
  api.calendar.mockResolvedValue({ periods: [], academicYear: {} });
});

describe("journal screens", () => {
  it("loads scoped pages with 25 rows and resets pagination after search or tab changes", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    expect(api.events).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 0,
        size: 25,
        view: "ALL",
        provenance: "OFFICIAL",
      }),
      expect.any(AbortSignal),
    );
    await user.click(
      screen.getByRole("button", { name: "Следующая страница" }),
    );
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1 }),
        expect.any(AbortSignal),
      ),
    );
    await user.type(
      screen.getByRole("textbox", { name: "ФИО или ID события" }),
      "Дана",
    );
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Дана", page: 0 }),
        expect.any(AbortSignal),
      ),
    );
    await user.click(screen.getByRole("tab", { name: /История изменений/ }));
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Дана", page: 0, view: "CHANGES" }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByText("Показано 1–1 из 3")).toBeInTheDocument();
  });
  it("opens a read-only card, shows actual changes and preserves the list after closing", async () => {
    const { user } = setup();
    await user.click(
      await screen.findByRole("button", { name: "Изменена оценка" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Изменена оценка",
    });
    expect(
      await within(dialog).findByRole("columnheader", { name: "До" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Открыть объект" }),
    ).toHaveAttribute("href", "/lesson-schedule/lessons/10/grades");
    expect(
      within(dialog).queryByRole("button", { name: /Изменить|Удалить/ }),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Закрыть" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("button", { name: "Изменена оценка" }),
    ).toBeInTheDocument();
  });
  it("requests the server group timeline in parts without grouping the current page in the browser", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Группировка" }));
    await user.click(screen.getByRole("option", { name: "По попытке теста" }));
    await user.click(
      await screen.findByRole("button", { name: /Попытка 2 · Алгебра/ }),
    );
    await screen.findByRole("button", { name: "Показать ещё события" });
    expect(api.timeline).toHaveBeenLastCalledWith(
      "ATTEMPT",
      "homework:42",
      expect.objectContaining({ size: 25, page: undefined, cursor: undefined }),
      expect.any(AbortSignal),
    );
    api.timeline.mockResolvedValueOnce({
      items: [{ ...event, event: { ...event.event, eventId: "second" } }],
      hasMore: false,
      visibleCount: 3,
    });
    await user.click(
      screen.getByRole("button", { name: "Показать ещё события" }),
    );
    await waitFor(() =>
      expect(api.timeline).toHaveBeenLastCalledWith(
        "ATTEMPT",
        "homework:42",
        expect.objectContaining({ cursor: "signed-cursor" }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.queryByText("Сигналы не поступали")).not.toBeInTheDocument();
  });
  it("keeps one client UUID when retrying creation of a personal filter", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Мои фильтры" }));
    const dialog = screen.getByRole("dialog", { name: "Мои фильтры" });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Название набора" }),
      "Оценки класса",
    );
    api.save.mockRejectedValueOnce(new Error("network"));
    await user.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await within(dialog).findByRole("alert");
    const first = api.save.mock.calls[0];
    await user.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(2));
    expect(api.save.mock.calls[1]).toEqual(first);
    expect(first[1]).toMatchObject({
      version: 0,
      name: "Оценки класса",
      state: { period: "WEEK", view: "ALL", pageSize: 25 },
    });
  });
  it("does not submit invalid custom dates", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    const n = api.events.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Период событий" }));
    await user.click(screen.getByRole("option", { name: "Произвольные даты" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Укажите начало и конец",
    );
    expect(api.events).toHaveBeenCalledTimes(n);
    expect(
      screen.getByRole("button", { name: "Экспорт в Excel" }),
    ).toBeDisabled();
  });
  it("applies server-backed extended selectors together and resets the page", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Ещё фильтры" }));
    const dialog = screen.getByRole("dialog", { name: "Ещё фильтры" });
    await waitFor(() => expect(api.options).toHaveBeenCalled());
    await user.click(
      within(dialog).getByRole("button", { name: "Роль инициатора" }),
    );
    await user.click(within(dialog).getByRole("option", { name: "Учитель" }));
    await user.click(within(dialog).getByRole("checkbox", { name: "Оценки" }));
    await user.click(within(dialog).getByRole("button", { name: "Применить" }));
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({
          actorRole: "TEACHER",
          modules: ["grading"],
          page: 0,
        }),
        expect.any(AbortSignal),
      ),
    );
  });
  it("applies all saved selectors including grouping and the explicit period", async () => {
    api.saved.mockResolvedValue([
      {
        id: "saved-1",
        version: 1,
        name: "Ошибки класса",
        state: {
          filter: { classId: 7, from: "2026-12-01", to: "2026-12-03" },
          extra: { outcomes: ["FAILED", "DENIED"], scope: "MY_CLASS" },
          period: "CUSTOM",
          groupBy: "OBJECT",
          view: "CHANGES",
          provenance: "OFFICIAL",
          pageSize: 100,
        },
      },
    ]);
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Мои фильтры" }));
    await user.click(await screen.findByRole("button", { name: "Применить" }));
    await waitFor(() =>
      expect(api.groups).toHaveBeenLastCalledWith(
        expect.objectContaining({
          classId: 7,
          from: "2026-12-01",
          to: "2026-12-03",
          outcomes: ["FAILED", "DENIED"],
          scope: "MY_CLASS",
          groupBy: "OBJECT",
          view: "CHANGES",
          size: 100,
          page: 0,
        }),
        expect.any(AbortSignal),
      ),
    );
  });
  it("saves display settings using the current version without exposing teacher retention controls", async () => {
    api.savePreferences.mockImplementation(async (value) => ({
      ...value,
      version: 1,
    }));
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Настройки" }));
    const dialog = screen.getByRole("dialog", { name: "Настройки журнала" });
    expect(
      within(dialog).queryByText("Политика хранения"),
    ).not.toBeInTheDocument();
    expect(api.retention).not.toHaveBeenCalled();
    await user.click(
      within(dialog).getByRole("button", { name: "Событий на странице" }),
    );
    await user.click(within(dialog).getByRole("option", { name: "50" }));
    await user.click(within(dialog).getByRole("checkbox", { name: "Модуль" }));
    await user.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() =>
      expect(api.savePreferences).toHaveBeenCalledWith(
        expect.objectContaining({ version: 0, pageSize: 50 }),
      ),
    );
    expect(api.savePreferences.mock.calls[0][0].columns).not.toContain(
      "MODULE",
    );
    await waitFor(() =>
      expect(api.groups).toHaveBeenLastCalledWith(
        expect.objectContaining({ size: 50, groupBy: "OPERATION" }),
        expect.any(AbortSignal),
      ),
    );
  });
  it("discards cached context after losing access to an event card", async () => {
    api.details.mockRejectedValue(new ApiError(404, "not found"));
    const { user } = setup();
    await user.click(
      await screen.findByRole("button", { name: "Изменена оценка" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Доступ к журналу изменился",
    );
    expect(screen.queryByText("Дана Ахметова")).not.toBeInTheDocument();
  });
  it("clears visible rows and cards when the server revokes access", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    api.events.mockRejectedValue(new ApiError(403, "denied"));
    await user.click(screen.getByRole("tab", { name: /История изменений/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Доступ к журналу изменился",
    );
    expect(screen.queryByText("Дана Ахметова")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("uses the same export job after closing and reopening its dialog", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Экспорт в Excel" }));
    let dialog = screen.getByRole("dialog", { name: "Экспорт в Excel" });
    await user.click(
      within(dialog).getByRole("button", { name: "Сформировать" }),
    );
    await within(dialog).findByText("Файл готов");
    const body = api.export.mock.calls[0][0];
    expect(body.filter.from).toBeTruthy();
    expect(body.filter.to).toBeTruthy();
    expect(body).toMatchObject({ view: "ALL", provenance: "OFFICIAL" });
    await user.click(within(dialog).getByRole("button", { name: "Закрыть" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Экспорт в Excel" }));
    dialog = screen.getByRole("dialog", { name: "Экспорт в Excel" });
    expect(
      await within(dialog).findByRole("button", { name: "Скачать" }),
    ).toBeInTheDocument();
    expect(api.export).toHaveBeenCalledTimes(1);
  });
  it("does not request journal APIs for a role without the journal", () => {
    auth.role = "PSYCHOLOGIST";
    setup();
    expect(api.summary).not.toHaveBeenCalled();
    expect(api.events).not.toHaveBeenCalled();
  });
  it("uses names in filters and preserves applicant identity instead of treating it as an account", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Ещё фильтры" }));
    const dialog = screen.getByRole("dialog", { name: "Ещё фильтры" });
    await user.click(
      await within(dialog).findByRole("button", { name: "Ученик" }),
    );
    await user.click(
      within(dialog).getByRole("option", { name: "Дана Ахметова" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Инициатор" }));
    await user.click(
      within(dialog).getByRole("option", { name: "Самат · Поступающий" }),
    );
    expect(within(dialog).queryByText(/^ID [0-9]/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Применить" }));
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({
          studentProfileId: 31,
          actorId: 1,
          actorKind: "APPLICANT",
        }),
        expect.any(AbortSignal),
      ),
    );
  });
  it("pages named options on demand with a server cursor", async () => {
    api.options.mockImplementation(
      async (field: string, q: { cursor?: string }) => ({
        items:
          field === "STUDENT_PROFILE_ID"
            ? [
                {
                  value: q.cursor ? "32" : "31",
                  label: q.cursor ? "Арман Беков" : "Дана Ахметова",
                },
              ]
            : [],
        hasMore: field === "STUDENT_PROFILE_ID" && !q.cursor,
        nextCursor:
          field === "STUDENT_PROFILE_ID" && !q.cursor
            ? "next-student"
            : undefined,
      }),
    );
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.click(screen.getByRole("button", { name: "Ещё фильтры" }));
    await user.click(
      await screen.findByRole("button", {
        name: "Показать ещё варианты: ученик",
      }),
    );
    await waitFor(() =>
      expect(api.options).toHaveBeenCalledWith(
        "STUDENT_PROFILE_ID",
        expect.objectContaining({ cursor: "next-student", size: 100 }),
        expect.any(AbortSignal),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Ученик" }));
    expect(
      await screen.findByRole("option", { name: "Арман Беков" }),
    ).toBeInTheDocument();
  });
  it("preserves filters when switching archives and passes archive mode to cards and exports", async () => {
    const { user } = setup();
    await screen.findByRole("button", { name: "Изменена оценка" });
    await user.type(
      screen.getByRole("textbox", { name: "ФИО или ID события" }),
      "Дана",
    );
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Дана" }),
        expect.any(AbortSignal),
      ),
    );
    const previous = api.events.mock.calls.at(-1)![0];
    await user.click(screen.getByRole("button", { name: /^Архив/ }));
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({
          history: "ARCHIVE",
          search: "Дана",
          from: previous.from,
          to: previous.to,
          page: 0,
        }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByText(/Архив · Только просмотр/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Изменена оценка" }));
    await waitFor(() =>
      expect(api.details).toHaveBeenCalledWith(
        event.event.eventId,
        "OFFICIAL",
        expect.any(AbortSignal),
        "ARCHIVE",
      ),
    );
    await user.click(
      within(screen.getByRole("dialog", { name: "Изменена оценка" })).getByRole(
        "button",
        { name: "Закрыть" },
      ),
    );
    await user.click(screen.getByRole("button", { name: "Экспорт в Excel" }));
    await user.click(screen.getByRole("button", { name: "Сформировать" }));
    await waitFor(() =>
      expect(api.export).toHaveBeenCalledWith(
        expect.objectContaining({
          extra: expect.objectContaining({ history: "ARCHIVE" }),
          filter: expect.objectContaining({ search: "Дана" }),
        }),
      ),
    );
  });
  it("offers an all-time archive while keeping other selectors and archive mode", async () => {
    api.events.mockResolvedValue({
      ...page,
      items: [],
      counts: { ...counts, total: 0 },
      pagination: { ...page.pagination, totalElements: 0 },
    });
    const { user } = setup();
    await screen.findByText("По выбранным условиям событий нет");
    await user.click(screen.getByRole("button", { name: /^Архив/ }));
    await user.click(
      await screen.findByRole("button", {
        name: "Показать архив за всё время",
      }),
    );
    await waitFor(() =>
      expect(api.events).toHaveBeenLastCalledWith(
        expect.objectContaining({
          history: "ARCHIVE",
          from: undefined,
          to: undefined,
        }),
        expect.any(AbortSignal),
      ),
    );
  });
});
