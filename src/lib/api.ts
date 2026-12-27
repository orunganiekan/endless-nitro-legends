// Talks to Neon Drift's own backend (server/index.mjs), served under /api on the same domain.
import type { PostableScore, TimedScore } from "./board";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api" + path, { ...init, headers: init?.body ? { "content-type": "application/json" } : undefined });
  } catch {
    throw new ApiError("Couldn't reach the server. Check your connection and try again.");
  }
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  if (!res.ok) throw new ApiError(body?.message ?? "Something went wrong. Try again.", res.status);
  return body as T;
}

/** The ticket for the race in progress. The server uses it to tell how long the run really took. */
let ticket: Promise<string | null> = Promise.resolve(null);

/** Call when a race starts. Never throws: if the server is unreachable the run just can't be posted. */
export function beginRun(): void {
  ticket = call<{ token: string }>("/runs", { method: "POST" })
    .then((r) => r.token)
    .catch(() => null);
}

export async function listScores(limit = 10): Promise<TimedScore[]> {
  const r = await call<{ scores: TimedScore[] }>("/scores?limit=" + limit);
  return r.scores;
}

export async function submitScore(racer: string, run: { score: number; car: number; level: number }): Promise<PostableScore> {
  const token = await ticket;
  if (!token) throw new ApiError("This run could not be verified. Race again and post right away.");
  return call<PostableScore>("/scores", { method: "POST", body: JSON.stringify({ token, racer, ...run }) });
}
