import { useCallback, useEffect, useMemo, useState } from "react";
import { listScores } from "./api";
import { bestPerRacer, type PostableScore, type TimedScore } from "./board";
import { ownRuns, postScore, type Run } from "./scoreboard";

/**
 * The shared high score board: one row per racer, their best posted run. Reading needs no wallet and
 * no sign-in, so free players see the board and can post to it. The server returns each racer's best
 * run, and runs posted from this phone are merged in, so a failed read never leaves you with nothing.
 */
export function useHighScores(keep = 10) {
  const [fromServer, setFromServer] = useState<TimedScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [justPosted, setJustPosted] = useState<TimedScore[]>([]);

  const refresh = useCallback(async () => {
    try {
      setFromServer(await listScores(keep));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the board.");
    } finally {
      setLoading(false);
    }
  }, [keep]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const rows = useMemo<PostableScore[]>(
    () => bestPerRacer([...justPosted, ...ownRuns(), ...fromServer], keep),
    [fromServer, justPosted, keep],
  );

  const post = useCallback(
    async (name: string, run: Run) => {
      const saved = await postScore(name, run);
      setJustPosted((prev) => [...prev, { ...saved, updatedAt: new Date().toISOString() }]);
      await refresh();
      return saved;
    },
    [refresh],
  );

  return { rows, loading, error, refresh, post };
}
