import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import sample from "./sample.json" with { type: "json" };
const cwd = fs.mkdtempSync("/tmp/reelai-");
const server = spawn(process.execPath, [process.cwd() + "/server.mjs"], {
  cwd,
  env: { PATH: process.env.PATH, PORT: "3197", APP_PASSWORD: "test-only" },
  stdio: "inherit",
});
after(() => {
  server.kill();
  fs.rmSync(cwd, { recursive: true, force: true });
});
const base = "http://localhost:3197/api/";
const headers = {
  Authorization: "Basic " + Buffer.from("studio:test-only").toString("base64"),
  "Content-Type": "application/json",
  "X-Studio": "1",
};
const post = (url, b) =>
  fetch(base + url, { headers, method: "POST", body: JSON.stringify(b) });
test("auth, schedule, input limits and external service guards", async () => {
  for (let n = 0; n < 100; n++) {
    try {
      if ((await fetch(base + "jobs")).status === 401) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.equal((await fetch(base + "jobs")).status, 401);
  assert.equal(
    (
      await fetch(base + "jobs", {
        method: "POST",
        headers: { Authorization: headers.Authorization },
      })
    ).status,
    403,
  );
  for (const seconds of [14, 601, "30"])
    assert.equal((await post("jobs", { ...sample, seconds })).status, 400);
  assert.equal((await post("draft", sample)).status, 400);
  assert.equal((await post("connect", {})).status, 400);
  assert.equal((await post("schedule", { ...sample, hours: 24 })).status, 200);
  assert.equal(
    (await (await post("schedule", { hours: 0 })).json()).schedule,
    null,
  );
  const j = await (await post("jobs", sample)).json();
  assert.equal(j.status, "Queued");
  assert.equal((await post("upload/" + j.id, {})).status, 400);
});
