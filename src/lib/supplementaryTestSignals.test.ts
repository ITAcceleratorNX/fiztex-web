import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSupplementarySignals,
  type TestSignal,
} from "./supplementaryTestSignals";
const tick = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
const ack = (events: TestSignal[]) =>
  events.map(({ clientEventId, sequence }) => ({ clientEventId, sequence }));
afterEach(() => vi.useRealTimers());
describe("supplementary test observations", () => {
  it("spends the sequence of a signal dropped by a full queue so the server sees the gap", async () => {
    let release: (value: { id: string }) => void = () => {};
    const open = vi.fn().mockReturnValue(new Promise((resolve) => (release = resolve)));
    const send = vi
      .fn()
      .mockImplementation((_id, events) => Promise.resolve(ack(events)));
    const queue = createSupplementarySignals({ open, send });
    queue.resume();
    for (let i = 0; i < 501; i++) queue.record("QUESTION_OPENED", 7);
    release({ id: "session" });
    await tick();
    await queue.flush();
    queue.record("QUESTION_OPENED", 8);
    await tick();
    await queue.flush();
    const sent = send.mock.calls.flatMap(([, events]) => events as TestSignal[]);
    expect(sent.map((e) => e.sequence)).toEqual([
      ...Array.from({ length: 500 }, (_, i) => i + 1),
      502,
    ]);
    queue.pause();
  });
  it("retries a lost response with identical IDs, sequence and contents and opens once", async () => {
    vi.useFakeTimers();
    const open = vi.fn().mockResolvedValue({ id: "session" });
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error("lost response"))
      .mockImplementation((_id, events) => Promise.resolve(ack(events)));
    const queue = createSupplementarySignals({ open, send });
    queue.resume();
    queue.record("QUESTION_OPENED", 7);
    await tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(open).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
    await queue.flush();
    expect(send).toHaveBeenCalledTimes(2);
    queue.pause();
  });
  it("retries session creation with the same request ID and serializes rapid events", async () => {
    vi.useFakeTimers();
    const open = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ id: "session" });
    const send = vi
      .fn()
      .mockImplementation((_id, events) => Promise.resolve(ack(events)));
    const queue = createSupplementarySignals({ open, send });
    queue.resume();
    queue.record("QUESTION_OPENED", 7);
    queue.record("ANSWER_CHANGED", 7);
    queue.record("QUESTION_OPENED", 8);
    await tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(open.mock.calls[0]).toEqual(open.mock.calls[1]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].map((e: TestSignal) => e.sequence)).toEqual([
      1, 2, 3,
    ]);
    expect(JSON.stringify(send.mock.calls)).not.toContain("openText");
    queue.pause();
  });
  it("never emits existing anti-cheat, lifecycle or answer-saved actions", async () => {
    const open = vi.fn().mockResolvedValue({ id: "session" }),
      send = vi
        .fn()
        .mockImplementation((_id, events) => Promise.resolve(ack(events)));
    const queue = createSupplementarySignals({ open, send });
    queue.resume();
    for (const type of [
      "STARTED",
      "SUBMITTED",
      "TAB_SWITCH",
      "FOCUS_RETURNED",
      "ANSWER_SAVED",
    ])
      queue.record(type as "QUESTION_OPENED", 7);
    queue.record("QUESTION_OPENED", 0);
    await tick();
    expect(open).not.toHaveBeenCalled();
    queue.pause();
  });
  it("stops retries on denied or stale scope, and pause prevents late start from sending", async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockRejectedValue({ status: 409 }),
      open = vi.fn().mockResolvedValue({ id: "session" });
    const queue = createSupplementarySignals({ open, send });
    queue.resume();
    queue.record("QUESTION_OPENED", 7);
    await tick();
    queue.resume();
    queue.record("QUESTION_OPENED", 8);
    await vi.advanceTimersByTimeAsync(60000);
    expect(send).toHaveBeenCalledTimes(1);
    queue.pause();
    let finish!: (s: { id: string }) => void;
    const other = createSupplementarySignals({
      open: () =>
        new Promise((r) => {
          finish = r;
        }),
      send,
    });
    other.resume();
    other.record("QUESTION_OPENED", 9);
    other.pause();
    finish({ id: "late" });
    await tick();
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("bounds network failure retries and cancels retry timers on pause", async () => {
    vi.useFakeTimers();
    const open = vi.fn().mockRejectedValue(new Error("offline")),
      send = vi.fn();
    const queue = createSupplementarySignals({ open, send });
    queue.resume();
    queue.record("QUESTION_OPENED", 7);
    await tick();
    await vi.advanceTimersByTimeAsync(60000);
    expect(open).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBe(0);
    queue.resume();
    await tick();
    queue.pause();
    expect(vi.getTimerCount()).toBe(0);
  });
});
