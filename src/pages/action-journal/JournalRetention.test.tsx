import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import type { JournalArchiveSettings } from "@/lib/actionJournalApi";
import { JournalRetention, retentionAmount } from "./JournalRetention";
const api = {
  previewArchive: vi.fn(),
  confirmArchive: vi.fn(),
  archiveSettings: vi.fn(),
};
const saved = vi.fn();
const settings: JournalArchiveSettings = {
  revision: 11,
  state: "ACTIVE",
  timezone: "Asia/Almaty",
  cleanupEnabled: false,
  rules: [
    {
      key: "ACADEMIC",
      label: "Оценки",
      unit: "YEARS",
      minimum: 3,
      maximum: 10,
      suggested: 5,
      amount: 5,
      total: 120,
      archived: 20,
      held: 2,
    },
    {
      key: "ACCESS",
      label: "Права",
      unit: "YEARS",
      minimum: 3,
      maximum: 10,
      suggested: 5,
      amount: 0,
    },
    {
      key: "LEARNING",
      label: "Материалы",
      unit: "YEARS",
      minimum: 1,
      maximum: 5,
      suggested: 3,
      amount: 0,
    },
    {
      key: "HOMEWORK",
      label: "ДЗ",
      unit: "YEARS",
      minimum: 1,
      maximum: 5,
      suggested: 3,
      amount: 0,
    },
    {
      key: "TELEMETRY",
      label: "Телеметрия",
      unit: "SCHOOL_YEARS",
      minimum: 1,
      maximum: 3,
      suggested: 1,
      amount: 0,
    },
    {
      key: "ACTIVITY",
      label: "Просмотры",
      unit: "MONTHS",
      minimum: 3,
      maximum: 12,
      suggested: 6,
      amount: 0,
    },
    {
      key: "SECURITY",
      label: "Безопасность",
      unit: "YEARS",
      minimum: 1,
      maximum: 3,
      suggested: 1,
      amount: 0,
    },
  ],
};
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <JournalRetention api={api} settings={settings} onSaved={saved} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
async function choose(
  user: ReturnType<typeof userEvent.setup>,
  amount: string,
) {
  await user.click(screen.getByRole("button", { name: "Срок: Оценки" }));
  await user.click(screen.getByRole("option", { name: amount }));
}
beforeEach(() => {
  vi.resetAllMocks();
  api.previewArchive.mockResolvedValue({
    id: "preview-1",
    revision: 11,
    toArchive: 12,
    toRestore: 0,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 900000).toISOString(),
    cleanupEnabled: false,
  });
  api.confirmArchive.mockResolvedValue({
    id: "preview-1",
    appliedRevision: 12,
    cleanupEnabled: false,
  });
  api.archiveSettings.mockResolvedValue({ ...settings, revision: 12 });
});
describe("retention settings", () => {
  it("uses calendar units and does not invent an active duration", () => {
    expect(retentionAmount(0, "YEARS")).toBe("Не архивировать");
    expect(retentionAmount(3, "YEARS")).toBe("3 года");
    expect(retentionAmount(6, "MONTHS")).toBe("6 месяцев");
    expect(retentionAmount(1, "SCHOOL_YEARS")).toBe("1 учебный год");
  });
  it("requires a matching server preview before confirming the complete versioned proposal", async () => {
    const user = setup();
    expect(
      screen.queryByRole("button", { name: "Подтвердить сроки" }),
    ).not.toBeInTheDocument();
    await choose(user, "3 года");
    await user.click(
      screen.getByRole("button", { name: "Рассчитать изменения" }),
    );
    await screen.findByRole("heading", {
      name: "Подтвердите изменение сроков",
    });
    expect(api.previewArchive).toHaveBeenCalledWith({
      revision: 11,
      rules: {
        ACADEMIC: 3,
        ACCESS: 0,
        LEARNING: 0,
        HOMEWORK: 0,
        TELEMETRY: 0,
        ACTIVITY: 0,
        SECURITY: 0,
      },
    });
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(api.confirmArchive).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Подтвердить сроки" }));
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(api.confirmArchive).toHaveBeenCalledWith("preview-1");
  });
  it("invalidates a preview if a duration is edited and retries a lost confirmation with the same id", async () => {
    const user = setup();
    await choose(user, "3 года");
    await user.click(
      screen.getByRole("button", { name: "Рассчитать изменения" }),
    );
    await screen.findByRole("button", { name: "Подтвердить сроки" });
    await choose(user, "4 года");
    expect(
      screen.queryByRole("button", { name: "Подтвердить сроки" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Рассчитать изменения" }),
    );
    await screen.findByRole("button", { name: "Подтвердить сроки" });
    api.confirmArchive.mockRejectedValueOnce(new Error("network"));
    await user.click(screen.getByRole("button", { name: "Подтвердить сроки" }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: "Подтвердить сроки" }));
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(api.confirmArchive.mock.calls.map((a) => a[0])).toEqual([
      "preview-1",
      "preview-1",
    ]);
  });
  it("preserves edits after a stale preview and reloads the current revision only on request", async () => {
    api.previewArchive.mockRejectedValueOnce(new ApiError(409, "stale"));
    const user = setup();
    await choose(user, "3 года");
    await user.click(
      screen.getByRole("button", { name: "Рассчитать изменения" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Расчёт устарел",
    );
    expect(api.confirmArchive).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", {
        name: "Сбросить правки и загрузить актуальные сроки",
      }),
    );
    await waitFor(() => expect(api.archiveSettings).toHaveBeenCalledTimes(1));
    await choose(user, "4 года");
    await user.click(
      screen.getByRole("button", { name: "Рассчитать изменения" }),
    );
    await waitFor(() =>
      expect(api.previewArchive).toHaveBeenLastCalledWith(
        expect.objectContaining({
          revision: 12,
          rules: expect.objectContaining({ ACADEMIC: 4 }),
        }),
      ),
    );
  });
  it("does not confirm an expired calculation", async () => {
    api.previewArchive.mockResolvedValue({
      id: "expired",
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    const user = setup();
    await choose(user, "3 года");
    await user.click(
      screen.getByRole("button", { name: "Рассчитать изменения" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("истёк");
    expect(
      screen.queryByRole("button", { name: "Подтвердить сроки" }),
    ).not.toBeInTheDocument();
    expect(api.confirmArchive).not.toHaveBeenCalled();
  });
});
