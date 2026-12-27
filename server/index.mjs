// Neon Drift's own backend: the high score board. No packages needed, only Node 22.13 or newer.
//   GET  /api/scores?limit=10   best run per racer, highest first
//   POST /api/runs              a race started: returns a signed ticket
//   POST /api/scores            a finished run: needs the ticket, and the score has to be believable
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { checkRun, cleanName, racerKey, MAX_RUN_SECONDS } from "./rules.mjs";

export function createApp({ dataDir, secret }) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "neon-drift.sqlite"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS scores (
      racer_key TEXT PRIMARY KEY,
      racer TEXT NOT NULL,
      score INTEGER NOT NULL,
      car INTEGER NOT NULL,
      level INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS scores_by_score ON scores (score DESC);
    CREATE TABLE IF NOT EXISTS used_runs (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
  `);

  const sign = (text) => crypto.createHmac("sha256", secret).update(text).digest("hex");
  const newTicket = () => {
    const id = crypto.randomBytes(12).toString("hex");
    const startedAt = Date.now();
    const body = id + "." + startedAt;
    return { runId: id, token: body + "." + sign(body) };
  };
  /** The run's start time if the ticket is genuine, otherwise null. */
  const readTicket = (token) => {
    const parts = String(token ?? "").split(".");
    if (parts.length !== 3) return null;
    const [id, startedAt, mac] = parts;
    const expected = sign(id + "." + startedAt);
    const a = Buffer.from(mac, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return { id, startedAt: Number(startedAt) };
  };

  const buckets = new Map();
  /** True while this caller is within `limit` hits per minute for this kind of request. */
  function allow(kind, ip, limit) {
    const key = kind + ":" + ip;
    const now = Date.now();
    const hits = (buckets.get(key) ?? []).filter((t) => now - t < 60_000);
    if (hits.length >= limit) {
      buckets.set(key, hits);
      return false;
    }
    hits.push(now);
    buckets.set(key, hits);
    return true;
  }
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets) if (!v.some((t) => now - t < 60_000)) buckets.delete(k);
    db.prepare("DELETE FROM used_runs WHERE at < ?").run(now - 2 * MAX_RUN_SECONDS * 1000);
  }, 5 * 60_000);
  sweep.unref();

  const top = db.prepare("SELECT racer, score, car, level, updated_at FROM scores ORDER BY score DESC LIMIT ?");
  const upsert = db.prepare(`
    INSERT INTO scores (racer_key, racer, score, car, level, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(racer_key) DO UPDATE SET racer = excluded.racer, score = excluded.score, car = excluded.car,
      level = excluded.level, updated_at = excluded.updated_at WHERE excluded.score > scores.score
  `);
  const markUsed = db.prepare("INSERT OR IGNORE INTO used_runs (id, at) VALUES (?, ?)");

  const send = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  };
  const fail = (res, status, error, message) => send(res, status, { error, message });

  const readJson = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > 2048) {
          reject(new Error("too_big"));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
        } catch {
          reject(new Error("bad_json"));
        }
      });
      req.on("error", reject);
    });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const ip = String(req.headers["x-real-ip"] ?? req.socket.remoteAddress ?? "unknown");
    try {
      if (req.method === "GET" && url.pathname === "/api/health") return send(res, 200, { ok: true });

      if (req.method === "GET" && url.pathname === "/api/scores") {
        if (!allow("read", ip, 120)) return fail(res, 429, "slow_down", "Too many requests. Try again in a minute.");
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 10));
        const rows = top.all(limit).map((r) => ({ racer: r.racer, score: r.score, car: r.car, level: r.level, updatedAt: new Date(r.updated_at).toISOString() }));
        return send(res, 200, { scores: rows });
      }

      if (req.method === "POST" && url.pathname === "/api/runs") {
        if (!allow("run", ip, 30)) return fail(res, 429, "slow_down", "Too many races started. Try again in a minute.");
        return send(res, 200, newTicket());
      }

      if (req.method === "POST" && url.pathname === "/api/scores") {
        if (!allow("post", ip, 10)) return fail(res, 429, "slow_down", "Too many scores posted. Try again in a minute.");
        const body = await readJson(req);
        const ticket = readTicket(body.token);
        if (!ticket) return fail(res, 400, "bad_ticket", "This run could not be verified. Race again and post right away.");
        const seconds = (Date.now() - ticket.startedAt) / 1000;
        const racer = cleanName(body.racer);
        if (!racer) return fail(res, 400, "bad_name", "Type a name for the board first.");
        const claim = { score: Math.round(Number(body.score)), car: Number(body.car), level: Number(body.level), seconds };
        const problem = checkRun(claim);
        if (problem) return fail(res, 422, "not_believable", problem);
        if (markUsed.run(ticket.id, Date.now()).changes === 0) return fail(res, 409, "already_posted", "This run is already on the board.");
        upsert.run(racerKey(racer), racer, claim.score, claim.car, claim.level, Date.now());
        return send(res, 200, { racer, score: claim.score, car: claim.car, level: claim.level });
      }

      return fail(res, 404, "not_found", "Not found.");
    } catch (e) {
      const known = e instanceof Error && (e.message === "too_big" || e.message === "bad_json");
      if (known) return fail(res, 400, e.message, "That request could not be read.");
      console.error(e);
      return fail(res, 500, "error", "Something went wrong. Try again.");
    }
  });
  server.on("close", () => {
    clearInterval(sweep);
    db.close();
  });
  return server;
}

// Run directly: node server/index.mjs
if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href || process.argv[1]?.endsWith("server/index.mjs")) {
  const dataDir = process.env.DATA_DIR ?? path.resolve("server-data");
  fs.mkdirSync(dataDir, { recursive: true });
  // The signing secret lives in the data folder unless TOKEN_SECRET is set, so tickets survive restarts.
  let secret = process.env.TOKEN_SECRET;
  if (!secret) {
    const file = path.join(dataDir, "secret.key");
    if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    secret = fs.readFileSync(file, "utf8").trim();
  }
  const port = Number(process.env.PORT ?? 8787);
  createApp({ dataDir, secret }).listen(port, "127.0.0.1", () => console.log("Neon Drift API on 127.0.0.1:" + port));
}
