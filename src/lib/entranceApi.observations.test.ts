import { afterEach, expect, it, vi } from "vitest";
import { entranceApi, getEntranceToken, setEntranceToken } from "./entranceApi";
afterEach(() => {
  setEntranceToken(null);
  vi.unstubAllGlobals();
});
it("uses the admissions credential and exact protocol for missing observations", async () => {
  setEntranceToken("applicant-A");
  const fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ id: "session" }), { status: 200 }),
    );
  vi.stubGlobal("fetch", fetch);
  await entranceApi.openObservations(42, "request-id", "applicant-A");
  expect(fetch.mock.calls[0][0]).toBe(
    "/api/admissions/attempts/42/interaction-sessions?requestId=request-id",
  );
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe(
    "Bearer applicant-A",
  );
  expect(fetch.mock.calls[0][1].method).toBe("POST");
});
it("never sends queued signals with a replacement applicants credential", async () => {
  setEntranceToken("applicant-B");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(
    entranceApi.openObservations(42, "request-id", "applicant-A"),
  ).rejects.toMatchObject({ status: 401 });
  expect(fetch).not.toHaveBeenCalled();
});
it("a late unauthorized observation response does not clear the new applicant session", async () => {
  setEntranceToken("applicant-A");
  let finish!: (r: Response) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise((r) => {
          finish = r;
        }),
    ),
  );
  const request = entranceApi.openObservations(42, "request-id", "applicant-A");
  setEntranceToken("applicant-B");
  finish(new Response("", { status: 401 }));
  await expect(request).rejects.toMatchObject({ status: 401 });
  expect(getEntranceToken()).toBe("applicant-B");
});
