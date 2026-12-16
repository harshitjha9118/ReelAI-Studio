const canvas = document.querySelector("canvas"),
  c = canvas.getContext("2d");
const unit = job.size / 540,
  W = canvas.width / unit,
  H = canvas.height / unit;
const { sin, cos, PI } = Math,
  ink = "#122747",
  skin = "#cb7147",
  light = "#ffa669",
  yellow = "#ffca37";
const pool = /swim|pool|तैर|पानी/i.test(job.topic);
const caption = document.querySelector("#caption"),
  heading = document.querySelector("#title");
function oval(x, y, a, b, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, PI * 2);
  c.fill();
}
function line(color, width, ...p) {
  c.beginPath();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
}
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function face(t, cap, tilt) {
  c.save();
  c.rotate(tilt);
  oval(0, 0, 48, 50, ink);
  oval(1, 3, 45, 44, light);
  oval(-3, -23, 48, 32, cap);
  line(ink, 7, -45, -11, 36, -14);
  oval(-41, 7, 10, 12, skin);
  for (let x of [-6, 32]) {
    oval(x, 0, 19, 16, ink);
    oval(x, 0, 15, 12, "#a7f3ff");
    oval(x + 4, 0, 5, t % 3 < 0.15 ? 1 : 8, ink);
    oval(x + 6, -4, 2, 2, "white");
  }
  oval(1, 19, 8, 4, "#fa795b");
  line(ink, 4, 10, 25, 18, 28 + 3 * sin(t * 6), 27, 23);
  c.restore();
}
function limb(color, x, y, u, v, a, b) {
  line(ink, 25, x, y, u, v, a, b);
  line(color, 19, x, y, u, v, a, b);
  oval(a, b, 13, 11, color);
}
function person(t, swim, hold, dip, coach = false) {
  const p = t * 4;
  for (let s of [-1, 1]) {
    let k = s * sin(p * 1.6);
    if (swim)
      limb(
        s < 0 ? skin : light,
        -50,
        5,
        -105,
        23 * k,
        -166,
        34 * k + 13 * cos(p * 3),
      );
    else
      limb(
        s < 0 ? skin : light,
        12 * s,
        52,
        15 * s + (coach ? 0 : 24 * k),
        93,
        20 * s + (coach ? 0 : 42 * k),
        136 - (coach ? 0 : 15 * Math.max(k, 0)),
      );
  }
  if (swim) line(ink, 58, -60, 0, 44, 0);
  else line(ink, 60, 0, 49, 0, -22);
  line(
    coach ? "#fa4656" : "#344fd4",
    51,
    ...(swim ? [-49, 0, 45, 0] : [0, 43, 0, -20]),
  );
  if (coach) {
    line("white", 9, -13, 5, 13, 5);
    line("white", 9, 0, -8, 0, 18);
  }
  for (let s of [-1, 1]) {
    let a = p + (s == 1 ? 0 : PI);
    if (swim) {
      let x = hold ? 102 : 61 * cos(a),
        y = hold ? 5 : 68 * sin(a);
      limb(
        s < 0 ? skin : light,
        39,
        5,
        39 + x * 0.61,
        y - 16,
        39 + x,
        y * 0.8 + 6,
      );
    } else
      limb(
        light,
        22 * s,
        -10,
        44 * s,
        17,
        coach ? 65 * s : 40 * s + 27 * s * sin(p),
        coach ? -20 + 9 * sin(p) : 54,
      );
  }
  c.save();
  c.translate(swim ? 81 : 0, swim ? -35 + dip : -74);
  face(t, coach ? "white" : yellow, swim ? 0.18 + dip / 80 : 0.07 * sin(p));
  c.restore();
}
function draw(t) {
  let i = job.marks.findLastIndex((m) => m.start <= t),
    m = job.marks[i],
    age = t - m.start;
  let scene = job.scenes?.[m.scene] || {};
  const swim = pool || scene.action === "swim",
    night = job.style === "Horror" || scene.setting === "night";
  const hold = swim && /किनारा|पकड़|edge|बुलबुले|साँस/i.test(m.text);
  const dip = /बुलबुले|bubble/i.test(m.text) ? 52 * (0.5 - 0.5 * cos(age * 4)) : 0;
  c.setTransform(unit, 0, 0, unit, 0, 0);
  c.clearRect(0, 0, W, H);
  if (job.style === "Storytelling") box(0, 0, W, H, "#ffad7377");
  if (job.style === "Documentary") box(0, 0, W, H, "#40657d44");
  if (night) box(0, 0, W, H, "#332955");
  oval(W * 0.8, H * 0.29, 48, 48, night ? "#f8ecff" : "#ffdb5b");
  for (let n = 0; n < 6; n++) {
    let x = ((n * 203 + t * 9) % (W + 180)) - 90,
      y = H * 0.29 + (n % 3) * 34;
    for (let k = -1; k <= 1; k++)
      oval(x + k * 30, y, 33, 31 - 15 * Math.abs(k), "#ffffffac");
  }
  const base = H * 0.55;
  for (let n = 0; n < 14; n++) {
    let x = n * 96 - 50 + sin(t * 0.45) * 12;
    oval(
      x,
      base,
      90,
      80 + 42 * sin(n * 9),
      night ? "#17182c" : n % 2 ? "#289b96" : "#58c6a1",
    );
    if (
      scene.setting === "city" ||
      (!scene.setting && job.style === "Documentary")
    )
      box(x, base - 130 + 30 * sin(n), 68, 150, "#6286ad");
  }
  box(0, base - 30, W, H, swim ? "#ffe5bc" : night ? "#21193c" : "#91d760");
  if (swim) {
    c.save();
    c.translate(W * 0.19, base - 87);
    c.scale(0.42, 0.42);
    person(t, false, false, 0, true);
    c.restore();
    box(0, base - 13, W, 13, "white");
    let g = c.createLinearGradient(0, base, 0, H);
    g.addColorStop(0, "#24def2");
    g.addColorStop(1, "#0752b5");
    box(0, base, W, H, g);
    for (let n = 0; n < 74; n++) {
      let x = ((n * 89 + t * 21) % (W + 100)) - 50,
        y = base + 8 + ((n * 43) % (H - base));
      line("#ffffff55", 4, x, y, x + 16, y + 3 * sin(t * 3 + n), x + 35, y);
    }
  }
  c.save();
  let zoom = (H < 600 ? 0.78 : 1) * (0.96 + 0.05 * sin(0.9 * t));
  let x = W * 0.51 + sin(t * 0.81) * W * 0.115;
  if (hold) x = W * 0.66;
  c.translate(x, swim ? base + 51 + 6 * sin(4 * t) : base + 6 * sin(t * 8));
  c.scale(zoom, zoom);
  if (hold) {
    box(138, -5, 400, 300, "#1172af");
    box(132, -8, 400, 15, "#fff2d1");
  }
  if (!swim) oval(0, 135, 83, 13, "#14224233");
  person(scene.action === "stand" ? t * 0.23 : t, swim, hold, dip);
  if (swim) {
    for (let n = 0; n < 19; n++) {
      let u = (t * 1.35 + n * 0.237) % 1;
      oval(
        dip ? 112 + 14 * sin(n) : -136 - 54 * u,
        12 - (dip ? 53 : 72) * sin(u * PI),
        3 + (n % 5),
        4 + (n % 6),
        "#ffffffbf",
      );
    }
    for (let n = -6; n <= 5; n++)
      oval(n * 48, 33 + 7 * sin(t * 5 + n), 43, 17, "#18c5e8ad");
  }
  c.restore();
  if (swim)
    for (let n = -1; n < W / 46 + 1; n++)
      oval(
        n * 46 + 10 * sin(t),
        base + H * 0.16 + 5 * sin(n + t * 3),
        24,
        10,
        n % 2 ? "white" : "#ff604f",
      );
  if (job.style === "Educational") {
    for (let k = 0; k < job.marks.length; k++) {
      const step = (W * 0.75) / job.marks.length;
      box(
        W * 0.125 + k * step,
        H * 0.065,
        step * 0.86,
        5,
        k <= i ? ink : "#ffffff8f",
      );
    }
  }
  if (job.style === "Documentary") {
    box(0, 0, W, H * 0.045, ink);
    box(0, H * 0.955, W, H * 0.045, ink);
  }
  if (job.style === "Storytelling") {
    for (let k = 0; k < 22; k++)
      oval((k * 81 + t * 9) % W, base + sin(t + k) * 87, 3, 3, "#fff4ae");
  }
  heading.style.color = night ? "white" : ink;
  heading.textContent =
    pool && job.lang === "hi"
      ? [
          "सुरक्षित तैराकी",
          "प्रशिक्षक का साथ",
          "उथला पानी",
          "पैर चलाएँ",
          "बुलबुले छोड़ें",
          "साँस लें",
          "मदद माँगें",
        ][
          /मदद/.test(m.text)
            ? 6
            : /साँस/.test(m.text)
              ? 5
              : dip
                ? 4
                : hold
                  ? 3
                  : i >= 3
                    ? 2
                    : i >= 2
                      ? 1
                      : 0
        ]
      : scene.label || job.topic.slice(0, 54);
  caption.textContent = m.text;
  caption.style.opacity = job.subs && t < m.end ? Math.min(1, age * 9) : 0;
  if (i && age < 0.32)
    box(W * (age / 0.32), 0, W * (1 - age / 0.32), H, "#ffd15b");
}
const clock = { t: 0 },
  tl = gsap.timeline({ paused: true });
tl.to(clock, {
  t: job.seconds,
  duration: job.seconds,
  ease: "none",
  onUpdate: () => draw(clock.t),
});
window.__timelines = { movie: tl };
draw(0);
