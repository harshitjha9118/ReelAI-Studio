import express from "express";
import fs from "node:fs";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { google } from "googleapis";
import sample from "./sample.json" with { type: "json" };
const app = express(),
  env = process.env,
  password = env.APP_PASSWORD;
if (!password && env.PRIVATE_PREVIEW !== "1")
  throw Error("Set APP_PASSWORD or run behind private preview authentication");
process.umask(0o077);
fs.mkdirSync("data", { recursive: true });
const hash = (s) => crypto.createHash("sha256").update(s).digest();
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
  if (
    password &&
    !crypto.timingSafeEqual(
      hash(req.headers.authorization || ""),
      hash("Basic " + Buffer.from("studio:" + password).toString("base64")),
    )
  )
    return res.set("WWW-Authenticate", 'Basic realm="Studio"').sendStatus(401);
  if (req.method === "POST" && req.get("X-Studio") !== "1")
    return res.sendStatus(403);
  next();
});
app.use(express.json({ limit: "64kb" }), express.static("public"));
const exists = fs.existsSync,
  read = (p) => JSON.parse(fs.readFileSync(p));
function write(path, value) {
  fs.writeFileSync(path + ".tmp", JSON.stringify(value));
  fs.renameSync(path + ".tmp", path);
}
const jobs = exists("data/jobs.json") ? read("data/jobs.json") : [];
function save() {
  write("data/jobs.json", jobs);
}
for (let j of jobs) {
  if (j.status === "Rendering") j.status = "Queued";
  if (j.upload === "Sending")
    j.upload = "Interrupted. Check YouTube before retrying.";
}
if (
  exists("data/sample/video.mp4") &&
  exists("data/sample/timing.json") &&
  exists("data/sample/probe.json") &&
  !jobs.some((j) => j.id === "sample")
) {
  jobs.unshift({
    ...sample,
    id: "sample",
    status: "Ready",
    progress: 100,
    log: "Hindi sample",
    engine: read("data/sample/timing.json").engine,
    title: sample.topic,
    description: sample.script,
    tags: "#Swimming #Safety",
  });
}
save();
app.get("/api/sample", (req, res) => res.json(sample));
function validate(b) {
  for (let [key, options] of Object.entries({
    lang: ["en", "hi"],
    voice: ["Male", "Female"],
    ratio: ["9:16", "16:9", "1:1"],
    size: [720, 1080],
    style: ["Cartoon", "Documentary", "Educational", "Horror", "Storytelling"],
  }))
    if (!options.includes(b[key])) throw Error("Invalid " + key);
  if (
    !Number.isInteger(b.seconds) ||
    b.seconds < 15 ||
    b.seconds > 600 ||
    !Number.isInteger(b.music) ||
    b.music < 0 ||
    b.music > 100
  )
    throw Error("Invalid duration or volume");
  if (
    typeof b.topic !== "string" ||
    !b.topic.trim() ||
    b.topic.length > 160 ||
    typeof b.script !== "string" ||
    b.script.length > 12000
  )
    throw Error("Check topic and script length");
  return Object.fromEntries(
    "topic script lang voice ratio size style seconds music subs"
      .split(" ")
      .map((k) => [k, b[k]]),
  );
}
async function draft(b) {
  if (!env.GEMINI_API_KEY)
    throw Error("Set GEMINI_API_KEY or enter a custom script.");
  const prompt =
    "Create a " +
    b.style +
    " video in " +
    (b.lang === "hi" ? "Hindi in Devanagari" : "English") +
    " about " +
    JSON.stringify(b.topic) +
    ". Target " +
    Math.round(b.seconds * 1.9) +
    " spoken words total. Return JSON {title,description,tags,scenes:[{text,label,setting,action}]}. tags is one hashtag string. Each text is one short spoken line up to 9 words, label is a 3 word heading, setting is city, park or night and action is walk, stand or swim. Choose relevant movements.";
  const r = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      (env.GEMINI_MODEL || "gemini-2.5-flash") +
      ":generateContent",
    {
      method: "POST",
      headers: {
        "x-goog-api-key": env.GEMINI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(120000),
    },
  );
  if (!r.ok)
    throw Error(
      "Gemini returned " + r.status + ". Check quota, model and key.",
    );
  const x = JSON.parse((await r.json()).candidates[0].content.parts[0].text);
  if (
    !x.scenes?.length ||
    !x.scenes.every((s) => typeof s.text === "string" && s.text.trim())
  )
    throw Error("Invalid Gemini scenes");
  return {
    script: x.scenes.map((s) => s.text).join("\n"),
    scenes: x.scenes,
    title: String(x.title),
    description: String(x.description),
    tags: String(x.tags),
  };
}
const drafts = new Map();
app.post("/api/draft", async (req, res) => {
  const d = await draft(validate(req.body));
  if (drafts.size >= 30) drafts.delete(drafts.keys().next().value);
  drafts.set(d.script, d);
  res.json(d);
});
function enqueue(input) {
  const b = validate(input);
  const j = {
    ...b,
    id: crypto.randomUUID(),
    status: "Queued",
    progress: 0,
    log: "",
    created: Date.now(),
  };
  if (b.script.trim())
    Object.assign(
      j,
      drafts.get(b.script) || {
        title: b.topic,
        description: b.script,
        tags:
          "#" +
          b.style +
          " #" +
          b.topic.replace(/[^\p{L}\p{M}\d]/gu, "").slice(0, 32),
      },
    );
  jobs.unshift(j);
  save();
  return j;
}
function run(j, cmd, args, stage) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: stage === "Speech" ? "data/" + j.id : ".",
      env: Object.fromEntries(
        Object.entries(env).filter(
          ([k]) => !/(KEY|SECRET|PASSWORD|TOKEN|CREDENTIAL)/i.test(k),
        ),
      ),
    });
    function report(chunk) {
      const lines = chunk.toString().split(/[\n\r]/);
      for (const line of lines) {
        const match = line.match(/@hf-progress (.*)/);
        if (match) {
          try {
            j.progress = 15 + Math.floor(JSON.parse(match[1]).pct * 0.82);
          } catch {}
        } else if (line.trim() && !line.includes("█"))
          j.log = (j.log + "\n" + line).slice(-1400);
        if (line.startsWith("Speech"))
          j.progress =
            2 +
            Math.floor(
              (12 * Number(line.split(" ")[1])) / Number(line.split(" ")[3]),
            );
      }
    }
    child.stdout.on("data", report);
    child.stderr.on("data", report);
    child.on("error", reject);
    child.on("close", (code) =>
      code ? reject(Error(stage + " failed (" + code + ")")) : resolve(),
    );
  });
}
let busy = false;
async function worker() {
  const j = jobs.findLast((x) => x.status === "Queued");
  if (!j || busy) return;
  busy = true;
  j.status = "Rendering";
  save();
  try {
    if (!j.script.trim()) {
      j.log = "Writing with Gemini";
      Object.assign(j, await draft(j));
      validate(j);
    }
    const dir = "data/" + j.id;
    fs.mkdirSync(dir, { recursive: true });
    write(dir + "/input.json", { ...validate(j), scenes: j.scenes });
    await run(j, env.PYTHON || "python", ["../../speech.py"], "Speech");
    j.engine = read(dir + "/timing.json").engine;
    await run(j, "bash", ["render.sh", dir, j.music, j.seconds], "Render");
    j.status = "Ready";
    j.progress = 100;
  } catch (e) {
    j.status = "Failed";
    j.log += "\n" + e.message;
  } finally {
    save();
    busy = false;
  }
}
const find = (id) => {
  const j = jobs.find((x) => x.id === id);
  if (!j) throw Error("Unknown job");
  return j;
};
app.get("/api/jobs", (req, res) =>
  res.json({
    jobs,
    connected: exists("data/token"),
    gemini: !!env.GEMINI_API_KEY,
    schedule,
  }),
);
app.post("/api/jobs", (req, res) => res.json(enqueue(req.body)));
app.post("/api/retry/:id", (req, res) =>
  res.json(enqueue(find(req.params.id))),
);
app.get("/video/:id", (req, res) => {
  let j = find(req.params.id);
  if (j.status !== "Ready") return res.sendStatus(404);
  if (req.query.download) res.attachment("ReelAI-" + j.id + ".mp4");
  res.sendFile(process.cwd() + "/data/" + j.id + "/video.mp4");
});
let schedule = exists("data/schedule.json") ? read("data/schedule.json") : null;
app.post("/api/schedule", (req, res) => {
  const hours = req.body.hours;
  if (![0, 24, 168].includes(hours)) throw Error("Choose daily or weekly");
  schedule = hours
    ? { hours, next: Date.now() + hours * 3600000, input: validate(req.body) }
    : null;
  write("data/schedule.json", schedule);
  res.json({ schedule });
});
const oauth = () =>
  new google.auth.OAuth2(
    env.YOUTUBE_CLIENT_ID,
    env.YOUTUBE_CLIENT_SECRET,
    env.PUBLIC_URL + "/oauth/callback",
  );
let state, expires;
app.post("/api/connect", (req, res) => {
  if (
    !env.YOUTUBE_CLIENT_ID ||
    !env.YOUTUBE_CLIENT_SECRET ||
    !env.PUBLIC_URL?.startsWith("https://") ||
    !password
  )
    throw Error(
      "Configure YouTube credentials, HTTPS PUBLIC_URL and APP_PASSWORD first.",
    );
  state = crypto.randomUUID();
  expires = Date.now() + 600000;
  res.json({
    url: oauth().generateAuthUrl({
      scope: ["https://www.googleapis.com/auth/youtube.upload"],
      access_type: "offline",
      prompt: "consent",
      state,
    }),
  });
});
app.get("/oauth/callback", async (req, res) => {
  if (!state || req.query.state !== state || Date.now() > expires)
    return res.sendStatus(403);
  state = null;
  const { tokens } = await oauth().getToken(req.query.code);
  if (!tokens.refresh_token) throw Error("Reconnect with offline access");
  const iv = crypto.randomBytes(12),
    cipher = crypto.createCipheriv("aes-256-gcm", hash(password), iv);
  const data = Buffer.concat([
    cipher.update(tokens.refresh_token),
    cipher.final(),
  ]);
  write(
    "data/token",
    [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")),
  );
  res.redirect("/");
});
async function upload(j) {
  j.upload = "Sending";
  delete j.uploadAt;
  save();
  try {
    const [iv, tag, data] = read("data/token").map((s) =>
      Buffer.from(s, "base64"),
    );
    const cipher = crypto.createDecipheriv("aes-256-gcm", hash(password), iv);
    cipher.setAuthTag(tag);
    const auth = oauth();
    auth.setCredentials({
      refresh_token: Buffer.concat([
        cipher.update(data),
        cipher.final(),
      ]).toString(),
    });
    const r = await google.youtube({ version: "v3", auth }).videos.insert({
      part: ["snippet", "status"],
      requestBody: {
        snippet: {
          title: j.title.slice(0, 100),
          description:
            j.description.slice(0, 4200) + "\n" + j.tags.slice(0, 400),
        },
        status: { privacyStatus: "private" },
      },
      media: { body: fs.createReadStream("data/" + j.id + "/video.mp4") },
    });
    j.upload = "Private upload " + r.data.id;
  } catch (e) {
    j.upload =
      "Upload failed. Check credentials and quota. " + (Number(e.code) || "");
  }
  save();
}
app.post("/api/upload/:id", (req, res) => {
  const j = find(req.params.id);
  if (j.status !== "Ready" || j.upload === "Sending")
    throw Error("Video unavailable");
  if (req.body.cancel) {
    delete j.uploadAt;
    j.upload = "Cancelled";
  } else {
    if (!exists("data/token") || req.body.enabled !== true)
      throw Error("Connect and enable upload explicitly");
    if (req.body.at) {
      if (!(Date.parse(req.body.at) > Date.now()))
        throw Error("Choose a future date");
      j.uploadAt = Date.parse(req.body.at);
      j.upload = "Scheduled";
    } else upload(j);
  }
  save();
  res.json(j);
});
setInterval(() => {
  if (schedule && schedule.next <= Date.now()) {
    enqueue(schedule.input);
    schedule.next = Date.now() + schedule.hours * 3600000;
    write("data/schedule.json", schedule);
  }
  for (const j of jobs) if (j.uploadAt && j.uploadAt <= Date.now()) upload(j);
  worker();
}, 1000);
app.use((e, req, res, next) =>
  res.status(400).json({
    error: req.path.startsWith("/oauth")
      ? "OAuth failed. Check callback and credentials."
      : e.message,
  }),
);
app.listen(env.PORT || 3000, "0.0.0.0");
