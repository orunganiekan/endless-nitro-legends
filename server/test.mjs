import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "./index.mjs";
import { maxScore, checkRun } from "./rules.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nd-"));
const app = createApp({ dataDir: dir, secret: "test-secret" });
await new Promise((r) => app.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + app.address().port;
const call = async (method, url, body, headers = {}) => {
  const res = await fetch(base + url, { method, headers: { "content-type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ticket = async (ip) => (await call("POST", "/api/runs", undefined, { "x-real-ip": ip })).body.token;

test("rules: believable and impossible scores", () => {
  assert.equal(checkRun({ score: 500, car: 1, level: 0, seconds: 10 }), null);
  assert.match(checkRun({ score: 999999, car: 1, level: 0, seconds: 10 }), /higher than/);
  assert.match(checkRun({ score: 100, car: 1, level: 0, seconds: 1 }), /too short/);
  assert.match(checkRun({ score: 100, car: 9, level: 0, seconds: 10 }), /Unknown car/);
  assert.match(checkRun({ score: 100, car: 1, level: 11, seconds: 10 }), /Unknown level/);
  assert.ok(maxScore(6, 10, 60) > maxScore(1, 0, 60));
});

test("a real-looking run posts and shows on the board", async () => {
  const token = await ticket("1.1.1.1");
  await sleep(3100);
  const r = await call("POST", "/api/scores", { token, racer: "  Ada   from Lagos ", score: 1500, car: 1, level: 0 }, { "x-real-ip": "1.1.1.1" });
  assert.equal(r.status, 200);
  assert.equal(r.body.racer, "Ada from Lagos");
  const list = await call("GET", "/api/scores");
  assert.equal(list.body.scores[0].racer, "Ada from Lagos");
  assert.equal(list.body.scores[0].score, 1500);
});

test("an instant huge score is refused", async () => {
  const token = await ticket("2.2.2.2");
  await sleep(3100);
  const r = await call("POST", "/api/scores", { token, racer: "Cheat", score: 900000, car: 1, level: 0 }, { "x-real-ip": "2.2.2.2" });
  assert.equal(r.status, 422);
});

test("a forged or missing ticket is refused", async () => {
  const r1 = await call("POST", "/api/scores", { token: "aa.1.bb", racer: "X", score: 10, car: 1, level: 0 }, { "x-real-ip": "3.3.3.3" });
  assert.equal(r1.status, 400);
  const real = await ticket("3.3.3.3");
  const [id, , mac] = real.split(".");
  const r2 = await call("POST", "/api/scores", { token: id + "." + (Date.now() - 600000) + "." + mac, racer: "X", score: 10, car: 1, level: 0 }, { "x-real-ip": "3.3.3.3" });
  assert.equal(r2.status, 400);
});

test("a ticket works once, and a lower score never replaces a higher one", async () => {
  const token = await ticket("4.4.4.4");
  await sleep(3100);
  const ok = await call("POST", "/api/scores", { token, racer: "Ada from Lagos", score: 100, car: 1, level: 0 }, { "x-real-ip": "4.4.4.4" });
  assert.equal(ok.status, 200);
  const again = await call("POST", "/api/scores", { token, racer: "Ada from Lagos", score: 100, car: 1, level: 0 }, { "x-real-ip": "4.4.4.4" });
  assert.equal(again.status, 409);
  const list = await call("GET", "/api/scores");
  assert.equal(list.body.scores.filter((s) => s.racer.toLowerCase().startsWith("ada")).length, 1);
  assert.equal(list.body.scores[0].score, 1500);
});

test("rate limit and oversized body", async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await call("POST", "/api/scores", { token: "x", racer: "x", score: 1, car: 1, level: 0 }, { "x-real-ip": "5.5.5.5" });
  assert.equal(last.status, 429);
  const big = await call("POST", "/api/scores", { pad: "x".repeat(5000) }, { "x-real-ip": "6.6.6.6" }).catch(() => ({ status: 0 }));
  assert.ok(big.status === 400 || big.status === 0);
});

test.after(() => app.close());
