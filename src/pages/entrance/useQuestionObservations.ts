import { useCallback, useEffect, useMemo, useRef } from "react";
import { entranceApi, getEntranceToken } from "@/lib/entranceApi";
import { createSupplementarySignals } from "@/lib/supplementaryTestSignals";

/** Existing anti-cheat and server-side answer history remain the sole writers of those actions. */
export function useQuestionObservations(
  attemptId: number,
  enabled: boolean,
  questionId: number | null,
) {
  const token = getEntranceToken();
  const open = useCallback(
    (id: string) => entranceApi.openObservations(attemptId, id, token),
    [attemptId, token],
  );
  const send = useCallback(
    (id: string, events: Parameters<typeof entranceApi.sendObservations>[2]) =>
      entranceApi.sendObservations(attemptId, id, events, token),
    [attemptId, token],
  );
  const queue = useMemo(
    () => createSupplementarySignals({ open, send }),
    [open, send],
  );
  const previous = useRef<{ queue: typeof queue; questionId: number }>();
  useEffect(() => {
    if (!enabled || !token) {
      queue.pause();
      return;
    }
    queue.resume();
    const online = () => queue.resume();
    window.addEventListener("online", online);
    return () => {
      queue.pause();
      window.removeEventListener("online", online);
    };
  }, [queue, enabled, token]);
  useEffect(() => {
    if (!enabled || !token || !questionId) return;
    if (
      previous.current?.queue === queue &&
      previous.current.questionId === questionId
    )
      return;
    previous.current = { queue, questionId };
    queue.record("QUESTION_OPENED", questionId);
  }, [queue, enabled, token, questionId]);
}
