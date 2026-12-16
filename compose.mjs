import fs from "node:fs";
const d = process.argv[2];
const j = JSON.parse(fs.readFileSync(d + "/timing.json"));
const w = j.size * (j.ratio == "16:9" ? 16 / 9 : 1),
  h = j.size * (j.ratio == "9:16" ? 16 / 9 : 1);
fs.mkdirSync(d + "/film", { recursive: true });
fs.copyFileSync("node_modules/gsap/dist/gsap.min.js", d + "/film/gsap.js");
fs.copyFileSync(
  "node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-700-normal.woff2",
  d + "/film/hi.woff2",
);
fs.writeFileSync(
  d + "/film/index.html",
  `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Hindi;src:url(hi.woff2);font-weight:700}
body{margin:0}main{position:relative;overflow:hidden;font:700 ${j.size * 0.05}px/1.42 Hindi,Arial;color:white;text-align:center}
canvas,svg{position:absolute;inset:0}#caption,#title{position:absolute;left:50%;transform:translateX(-50%);width:max-content;max-width:81%;padding:.35em .65em .17em;background:#062143ed;border-radius:.45em;bottom:10%}
#title{top:9%;bottom:auto;color:#09244a;background:none;font-size:1.15em}
</style><main data-composition-id="movie" data-start="0" data-duration="${j.seconds}" data-width="${w}" data-height="${h}" style="width:${w}px;height:${h}px">
<svg width="100%" height="100%"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#62dafa"/><stop offset=".55" stop-color="#fff6ce"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#sky)"/></svg>
<canvas width="${w}" height="${h}"></canvas><div id="title"></div><div id="caption"></div></main>
<script src="gsap.js"></script><script>const job=${JSON.stringify(j).replaceAll("<", "\\u003c")};
${fs.readFileSync("animation.js", "utf8")}</script>`,
);
