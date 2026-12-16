const $ = (s) => document.querySelector(s),
  form = $("form"),
  video = $("video");
let selected,
  jobs = [],
  connected = false,
  timer;
function error(e) {
  $("#toast").hidden = false;
  $("#toast").textContent = e.message;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 7000);
}
window.onunhandledrejection = (e) => error(e.reason);
async function api(path, body) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Studio": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
function input() {
  const b = Object.fromEntries(new FormData(form));
  for (let k of ["music", "seconds", "size"]) b[k] = Number(b[k]);
  b.subs = !!b.subs;
  return b;
}
form.oninput = () => {
  const b = input();
  $("#volume").value = b.music + "%";
  $("#words").textContent =
    (b.script.match(/\S+/g) || []).length +
    " words · aim for about " +
    Math.round(b.seconds * 1.9);
};
form.oninput();
$("#draft").onclick = async function () {
  if (!form.reportValidity()) return;
  this.disabled = true;
  try {
    $("#script").value = (await api("draft", input())).script;
    form.oninput();
  } finally {
    this.disabled = false;
  }
};
function choose(id) {
  selected = id;
  $("#enable").checked = false;
  $("#when").value = "";
  display();
  $("#preview").scrollIntoView({ behavior: "smooth" });
}
async function create(path) {
  const j = await api(path, input());
  await refresh();
  choose(j.id);
}
form.onsubmit = (e) => {
  e.preventDefault();
  create("jobs");
};
$("#retry").onclick = () => create("retry/" + selected);
function display() {
  const j = jobs.find((x) => x.id === selected);
  const ready = j?.status === "Ready";
  video.hidden = !ready;
  $("#empty").hidden = ready;
  if (ready && video.getAttribute("src") != "/video/" + selected)
    video.src = "/video/" + selected;
  if (!ready && video.hasAttribute("src")) {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
  $("#state").textContent = j ? j.status + " · " + j.progress + "%" : "Idle";
  $("#name").textContent = j?.topic || "";
  $("progress").hidden = !j || ready;
  $("progress").value = j?.progress || 0;
  $("#info").textContent = j
    ? [
        j.seconds + "s",
        j.ratio,
        j.size + "p",
        j.engine === "gtts" ? "Google default voice" : j.engine || "",
        j.status === "Failed" ? j.log.split("\n").pop() : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  $("pre").textContent = j?.log || "";
  $("#retry").hidden = j?.status !== "Failed";
  $("#download").hidden = !ready;
  $("#download").href = "/video/" + selected + "?download=1";
  $("#metadata").textContent = ready
    ? j.title + " · " + j.tags
    : "Select a finished video from history.";
  $("#uploadState").textContent = [
    j?.upload,
    j?.uploadAt ? new Date(j.uploadAt).toLocaleString() : "",
  ].join(" ");
  $("#upload").disabled =
    !ready ||
    !connected ||
    !$("#enable").checked ||
    !!j?.uploadAt ||
    j?.upload === "Sending";
  $("#cancel").hidden = !j?.uploadAt;
  $("#upload").textContent = $("#when").value
    ? "Schedule private upload"
    : "Upload privately";
}
async function refresh() {
  const r = await api("jobs");
  jobs = r.jobs;
  connected = r.connected;
  $("#availability").textContent = r.gemini
    ? "Gemini key configured · Cloud rendering"
    : "Cloud rendering · Enter a script or configure Gemini for automatic writing.";
  $("#connect").textContent = connected
    ? "Reconnect YouTube"
    : "Connect YouTube";
  $("#plan").textContent = r.schedule
    ? "Next generation " + new Date(r.schedule.next).toLocaleString()
    : "Generation schedule off";
  selected ??= jobs.find((j) => j.id === "sample")?.id || jobs[0]?.id;
  $("#jobs").replaceChildren(
    ...jobs.map((j) => {
      const btn = document.createElement("button"),
        s = document.createElement("small");
      btn.textContent = j.topic;
      s.textContent = j.status + " · " + j.progress + "%";
      btn.append(s);
      btn.onclick = () => choose(j.id);
      return btn;
    }),
  );
  display();
}
$("#save").onclick = async () => {
  const hours = +$("#repeat").value;
  if (hours && !form.reportValidity()) return;
  await api("schedule", { ...input(), hours });
  await refresh();
};
$("#enable").onchange = $("#when").onchange = display;
$("#connect").onclick = async () =>
  location.assign((await api("connect", {})).url);
async function send(cancel) {
  const when = $("#when").value;
  await api("upload/" + selected, {
    cancel,
    enabled: $("#enable").checked,
    at: when ? new Date(when).toISOString() : null,
  });
  $("#enable").checked = false;
  await refresh();
}
$("#upload").onclick = () => send(false);
$("#cancel").onclick = () => send(true);
refresh();
setInterval(refresh, 3000);
$("#example").onclick = async () => {
  const sample = await api("sample");
  if (
    (input().script || input().topic) &&
    !confirm("Replace current editor settings with the sample?")
  )
    return;
  for (const [name, value] of Object.entries(sample)) {
    const field = form.elements.namedItem(name);
    if (field.type === "checkbox") field.checked = value;
    else field.value = value;
  }
  form.oninput();
};
