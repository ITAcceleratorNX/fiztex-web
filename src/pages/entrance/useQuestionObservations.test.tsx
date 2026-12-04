import { createElement, StrictMode, type ReactNode } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useQuestionObservations } from "./useQuestionObservations";
const api = vi.hoisted(() => ({
  token: "applicant-A",
  open: vi.fn(),
  send: vi.fn(),
}));
vi.mock("@/lib/entranceApi", () => ({
  getEntranceToken: () => api.token,
  entranceApi: { openObservations: api.open, sendObservations: api.send },
}));
beforeEach(() => {
  api.token = "applicant-A";
  api.open.mockReset().mockResolvedValue({ id: "session" });
  api.send
    .mockReset()
    .mockImplementation((_attempt, _session, events) =>
      Promise.resolve(events),
    );
});
afterEach(cleanup);
it("StrictMode and rerenders do not duplicate a question; a real return to the question is recorded", async () => {
  const { rerender } = renderHook(
    ({ id, enabled }) => useQuestionObservations(42, enabled, id),
    {
      initialProps: { id: 7, enabled: true },
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(StrictMode, null, children),
    },
  );
  await waitFor(() => expect(api.send).toHaveBeenCalledTimes(1));
  rerender({ id: 7, enabled: true });
  rerender({ id: 7, enabled: false });
  rerender({ id: 7, enabled: true });
  await act(async () => {});
  expect(api.send).toHaveBeenCalledTimes(1);
  rerender({ id: 8, enabled: true });
  await waitFor(() => expect(api.send).toHaveBeenCalledTimes(2));
  rerender({ id: 7, enabled: true });
  await waitFor(() => expect(api.send).toHaveBeenCalledTimes(3));
  expect(api.open).toHaveBeenCalledTimes(1);
  expect(api.send.mock.calls.flatMap((c) => c[2]).map((e) => e.type)).toEqual([
    "QUESTION_OPENED",
    "QUESTION_OPENED",
    "QUESTION_OPENED",
  ]);
});
it("changing applicant creates an isolated queue and late old session sends no events", async () => {
  let finish!: (v: { id: string }) => void;
  api.open.mockImplementationOnce(
    () =>
      new Promise((r) => {
        finish = r;
      }),
  );
  const { rerender } = renderHook(() => useQuestionObservations(42, true, 7));
  api.token = "applicant-B";
  rerender();
  await waitFor(() => expect(api.send).toHaveBeenCalledTimes(1));
  await act(async () => {
    finish({ id: "old-session" });
  });
  expect(api.send).toHaveBeenCalledTimes(1);
  expect(api.send.mock.calls[0][3]).toBe("applicant-B");
});
