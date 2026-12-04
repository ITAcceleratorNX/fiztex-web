import { describe, expect, it } from "vitest";
import { journalQuery } from "@/lib/actionJournalApi";
import { isRouteAllowedForRole, ROUTES } from "@/lib/routes";
import { navSectionsForRole } from "@/components/layout/navConfig";
import {
  changedValue,
  initialJournalState,
  objectRoute,
  resolvePeriod,
  schoolDay,
  screenQuery,
  signalCompleteness,
} from "./journalModel";

describe("journal dates and filters", () => {
  it("uses the school day across timezone and year boundaries", () => {
    const now = new Date("2026-12-31T21:30:00Z");
    expect(schoolDay(now, "Asia/Almaty")).toBe("2027-01-01");
    expect(
      resolvePeriod({ period: "TODAY" }, "Asia/Almaty", undefined, now),
    ).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    expect(
      resolvePeriod({ period: "WEEK" }, "Asia/Almaty", undefined, now),
    ).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(
      resolvePeriod({ period: "MONTH" }, "Asia/Almaty", undefined, now),
    ).toEqual({ from: "2027-01-01", to: "2027-01-31" });
  });
  it("uses real school calendar boundaries and rejects unknown dates", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    const calendar = {
      periods: [
        { current: true, startDate: "2026-10-26", endDate: "2026-12-25" },
      ],
      academicYear: { startDate: "2026-08-15", endDate: "2027-06-12" },
    };
    expect(resolvePeriod({ period: "QUARTER" }, "UTC", calendar, now)).toEqual({
      from: "2026-10-26",
      to: "2026-12-25",
    });
    expect(
      resolvePeriod({ period: "ACADEMIC_YEAR" }, "UTC", calendar, now),
    ).toEqual({ from: "2026-08-15", to: "2027-06-12" });
    expect(
      resolvePeriod({ period: "QUARTER" }, "UTC", undefined, now).error,
    ).toBeTruthy();
    for (const filter of [
      {},
      { from: "2026-04-31", to: "2026-05-01" },
      { from: "2026-12-03", to: "2026-12-01" },
    ])
      expect(
        resolvePeriod({ period: "CUSTOM", filter }, "UTC").error,
      ).toBeTruthy();
  });
  it("keeps the same selectors for pages and safely encodes query values", () => {
    const query = screenQuery(
      {
        ...initialJournalState(),
        filter: { search: "Дана & Виктор", classId: 4 },
        extra: { outcomes: ["FAILED", "DENIED"], scope: "MY_CLASS" },
        groupBy: "ATTEMPT",
      },
      { from: "2026-12-01", to: "2026-12-03" },
      2,
    );
    expect(query).toMatchObject({
      page: 2,
      size: 25,
      provenance: "OFFICIAL",
      classId: 4,
      scope: "MY_CLASS",
      outcomes: ["FAILED", "DENIED"],
      groupBy: "ATTEMPT",
    });
    const params = new URLSearchParams(journalQuery(query));
    expect(params.get("search")).toBe("Дана & Виктор");
    expect(params.get("outcomes")).toBe("FAILED,DENIED");
    expect(params.has("cursor")).toBe(false);
  });
});
describe("read-only presentation and access", () => {
  it("distinguishes absent, empty and inapplicable values without dumping objects", () => {
    expect(changedValue(undefined, "UNKNOWN")).toBe("Нет данных");
    expect(changedValue(null, "EMPTY")).toBe("Пусто");
    expect(changedValue(undefined, "NOT_APPLICABLE")).toBe("Не применимо");
    expect(changedValue({ secret: "private answer" }, "VALUE")).not.toContain(
      "private",
    );
    expect(changedValue(false, "VALUE")).toBe("Нет");
    expect(changedValue(0, "VALUE")).toBe("0");
  });
  it("only maps allowed navigation descriptors to existing internal routes", () => {
    expect(
      objectRoute({
        object: {
          status: "ACTIVE",
          navigation: { kind: "HOMEWORK", parameters: { homeworkId: "42" } },
        },
      }),
    ).toBe("/homework/42");
    expect(
      objectRoute({
        object: {
          status: "DELETED",
          navigation: { kind: "HOMEWORK", parameters: { homeworkId: "42" } },
        },
      }),
    ).toBeNull();
    expect(
      objectRoute({
        object: {
          navigation: { kind: "LESSON", parameters: { lessonId: "//evil" } },
        },
      }),
    ).toBeNull();
    expect(
      objectRoute({
        object: {
          navigation: { kind: "UNKNOWN", parameters: { lessonId: "42" } },
        },
      }),
    ).toBeNull();
  });
  it("places the journal after import for admins and after requests for teachers", () => {
    for (const role of ["ADMIN", "SUPER_ADMIN", "TEACHER"])
      expect(isRouteAllowedForRole(ROUTES.actionJournal, role)).toBe(true);
    for (const role of [
      "STUDENT",
      "PARENT",
      "PSYCHOLOGIST",
      "MANAGER",
      undefined,
    ])
      expect(isRouteAllowedForRole(ROUTES.actionJournal, role)).toBe(false);
    const admin = navSectionsForRole("ADMIN")
      .find((s) => s.id === "platform")!
      .items.map((i) => i.to);
    expect(admin.indexOf(ROUTES.actionJournal)).toBe(
      admin.indexOf("/admin/import") + 1,
    );
    expect(navSectionsForRole("TEACHER")[0].items.at(-1)?.to).toBe(
      ROUTES.actionJournal,
    );
  });
});

describe("signal completeness", () => {
  it("names a lower bound of lost signals and never calls a silent attempt complete", () => {
    expect(signalCompleteness({ telemetryState: "GAPS", missingSignals: 3 })).toEqual({
      incomplete: true,
      text: "История неполная: не дошло не менее 3 сигналов с устройства ученика.",
    });
    expect(signalCompleteness({ telemetryState: "GAPS", missingSignals: 1 }).text).toContain(
      "не менее 1 сигнала",
    );
    expect(signalCompleteness({ telemetryState: "NO_GAPS", missingSignals: 0 })).toMatchObject({
      incomplete: false,
    });
    expect(signalCompleteness({ telemetryState: "NO_GAPS" }).text).toContain("до закрытия приложения");
    expect(signalCompleteness({ telemetryState: "UNKNOWN" }).text).toBe(
      "Полнота клиентских сигналов неизвестна.",
    );
    expect(signalCompleteness(null).incomplete).toBe(false);
  });
});
