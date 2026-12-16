// Spot the Difference — build / validate / test tooling.
//
// The game itself is a single self-contained file (game/index.html,
// no network, no dependencies). This script only packages and checks it.
//
// Usage (Node >= 22.18, type stripping; no build step, no deps):
//   node main.ts            print this help
//   node main.ts build      copy game/ -> out/ and write out/manifest.json
//   node main.ts validate   check structure, scene data, badges, screenshots
//   node main.ts test       validate + simulate playthroughs of the game logic

import { createHash } from "node:crypto";
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync,
  statSync, writeFileSync,
} from "node:fs";
import { buildDossier } from "./vendor/makefun-game.ts";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT: string = dirname(fileURLToPath(import.meta.url));
const SLUG = "best-spot-the-difference-game-20261215-0400";
const REPO = "spot-difference";
const OWNER = "zipengc0-pixel";
const WALLET = "FuU85VGb2BH9BZb53aEGSswSq1c2ZLzKnEczXT6wK7Mh";

// Scoring / penalty rules — must mirror game/index.html.
const WRONG_PENALTY = 5;
const HINT_PENALTY = 10;
const HINTS_PER_SCENE = 3;

interface Diff { id: string; x: number; y: number; r: number; label: string }
interface Scene { id: string; title: string; subtitle: string; diffs: Diff[] }
interface SceneData { panel: { width: number; height: number }; scenes: Scene[] }

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

function loadSceneData(html: string): SceneData {
  const m = html.match(/<script type="application\/json" id="scene-data">([\s\S]*?)<\/script>/);
  if (!m) throw new Error("scene-data JSON block not found in game/index.html");
  return JSON.parse(m[1]) as SceneData;
}

function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

let failures = 0;
function check(ok: boolean, label: string): void {
  console.log((ok ? "  ok   " : "  FAIL ") + label);
  if (!ok) failures += 1;
}

function validate(): SceneData {
  console.log("validate:");
  const required = [
    "game/index.html", "main.ts", "LICENSE", "README.md", "package.json",
    ".makefun/owner.json", "vendor/makefun-game.ts",
  ];
  for (const rel of required) check(existsSync(join(ROOT, rel)), "exists " + rel);

  const html = read("game/index.html");
  check(!/<script[^>]+src=/i.test(html), "game loads no external scripts");
  check(!/<link[^>]+href=/i.test(html), "game loads no external stylesheets/fonts");
  check(!/<img[^>]+src=/i.test(html), "game loads no external images");
  check(!/https?:\/\//i.test(html), "game contains no http(s) URLs (fully offline)");
  check(!/\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(html), "game makes no network calls");

  // Inline game script must at least parse.
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  check(scripts.length >= 1, "inline game script present");
  for (const code of scripts) {
    let parses = true;
    try { new Function(code); } catch { parses = false; }
    check(parses, "inline game script parses (" + code.length + " chars)");
  }
  for (const token of ["guess(", "useHint(", "finishScene(", "keydown", "pointerdown"]) {
    check(html.includes(token), "game implements " + token);
  }

  const data = loadSceneData(html);
  check(data.panel.width === 640 && data.panel.height === 480, "panel is 640x480");
  check(data.scenes.length === 3, "exactly 3 scenes (got " + data.scenes.length + ")");
  const sceneIds = new Set<string>();
  for (const scene of data.scenes) {
    check(!sceneIds.has(scene.id), "scene id unique: " + scene.id);
    sceneIds.add(scene.id);
    check(html.includes('"' + scene.id + '"') || html.includes(scene.id + ":"),
      "draw function wired for scene " + scene.id);
    check(scene.diffs.length === 7,
      scene.id + " has exactly 7 differences (got " + scene.diffs.length + ")");
    const ids = new Set<string>();
    for (const d of scene.diffs) {
      check(!ids.has(d.id), scene.id + "/" + d.id + " id unique");
      ids.add(d.id);
      check(d.x > 0 && d.x < 1 && d.y > 0 && d.y < 1,
        scene.id + "/" + d.id + " centre inside panel");
      check(d.r >= 0.04 && d.r <= 0.12,
        scene.id + "/" + d.id + " radius sane (" + d.r + ")");
      check(typeof d.label === "string" && d.label.length > 3,
        scene.id + "/" + d.id + " has a label");
    }
    // No two differences may overlap so much that one click is ambiguous.
    for (let i = 0; i < scene.diffs.length; i++) {
      for (let j = i + 1; j < scene.diffs.length; j++) {
        const a = scene.diffs[i], b = scene.diffs[j];
        const dist = Math.hypot(
          (a.x - b.x) * data.panel.width, (a.y - b.y) * data.panel.height);
        check(dist > (a.r + b.r) * data.panel.width * 0.72,
          scene.id + ": " + a.id + " / " + b.id + " not overlapping (" +
          Math.round(dist) + "px apart)");
      }
    }
  }

  const owner = JSON.parse(read(".makefun/owner.json")) as { wallet?: string };
  check(owner.wallet === WALLET, ".makefun/owner.json wallet matches entry wallet");
  check(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(owner.wallet || ""),
    "wallet is base58-shaped");

  const readme = read("README.md");
  check(readme.includes("https://make.fun/badge/" + SLUG + ".svg"),
    "README bounty badge");
  check(readme.includes(
    "https://make.fun/badge/" + SLUG + "/" + OWNER + "/" + REPO + "/rank.svg"),
    "README rank badge");
  check(readme.includes(
    "https://make.fun/badge/" + SLUG + "/" + OWNER + "/" + REPO + "/reward.svg"),
    "README reward badge");
  check(readme.includes("vendor/makefun-game.ts"),
    "README notes the pending vendor kit file");

  check(read("LICENSE").includes("MIT License"), "LICENSE is MIT");

  const shotsDir = join(ROOT, "screenshots");
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f))
    : [];
  check(shots.length >= 3, "at least 3 screenshots (got " + shots.length + ")");
  for (const shot of shots) {
    const buf = readFileSync(join(shotsDir, shot));
    const isImg = buf.length > 8 &&
      ((buf[0] === 0x89 && buf[1] === 0x50) ||
       (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff));
    check(isImg && buf.length > 10000 && buf.length <= 262144,
      "screenshot " + shot + " is a real PNG/JPEG within 256KiB (" + buf.length + " bytes)");
  }
  return data;
}

/* ---- logic simulation (mirrors the rules in game/index.html) ---- */

function hitDiff(data: SceneData, scene: Scene, nx: number, ny: number,
                 found: Set<string>): Diff | null {
  let best: Diff | null = null;
  let bestDist = Infinity;
  for (const d of scene.diffs) {
    if (found.has(d.id)) continue;
    const dist = Math.hypot(
      nx * data.panel.width - d.x * data.panel.width,
      ny * data.panel.height - d.y * data.panel.height);
    if (dist <= d.r * data.panel.width && dist < bestDist) {
      best = d; bestDist = dist;
    }
  }
  return best;
}

function score(found: number, finished: boolean, mistakes: number,
               hintsUsed: number, totalSec: number): number {
  return Math.max(0,
    found * 150 + (finished ? 300 : 0) - mistakes * 40 -
    hintsUsed * 75 - Math.floor(totalSec));
}

function testLogic(data: SceneData): void {
  console.log("logic tests:");
  for (const scene of data.scenes) {
    // Clicking every difference centre finds exactly that difference.
    const found = new Set<string>();
    for (const d of scene.diffs) {
      const hit = hitDiff(data, scene, d.x, d.y, found);
      check(hit !== null && hit.id === d.id,
        scene.id + ": centre click finds " + d.id);
      if (hit) found.add(hit.id);
    }
    check(found.size === 7, scene.id + ": perfect playthrough clears scene");
    // Re-clicking a found spot finds nothing new.
    check(hitDiff(data, scene, scene.diffs[0].x, scene.diffs[0].y, found) === null,
      scene.id + ": re-click of found spot is not double-counted");
    // A click just inside the radius hits; just outside misses.
    const d0 = scene.diffs[0];
    const inside = hitDiff(data, scene,
      d0.x + d0.r * 0.9, d0.y, new Set<string>());
    check(inside !== null, scene.id + ": click at 90% of radius hits");
    const outside = hitDiff(data, scene,
      d0.x + d0.r * 1.6, d0.y + d0.r * 1.6, new Set<string>());
    check(outside === null || outside.id !== d0.id,
      scene.id + ": click well outside radius misses " + d0.id);
  }

  // Penalties and scoring rules.
  check(WRONG_PENALTY === 5 && HINT_PENALTY === 10 && HINTS_PER_SCENE === 3,
    "penalties: wrong +5s, hint +10s, 3 hints/scene");
  check(score(7, true, 0, 0, 60) === 7 * 150 + 300 - 60,
    "score: clean clear at 60s = " + score(7, true, 0, 0, 60));
  check(score(7, true, 2, 1, 95) === 7 * 150 + 300 - 80 - 75 - 95,
    "score: mistakes/hints/time deducted");
  check(score(0, false, 50, 3, 9999) === 0, "score never goes negative");
  check(score(3, false, 0, 0, 30) > score(3, false, 1, 0, 30),
    "score: a mistake always costs points");
  check(score(7, true, 0, 0, 30) > score(7, false, 0, 0, 30),
    "score: clear bonus applies");

  // Simulated messy playthrough: 2 wrong clicks, 1 hint, then all 7 found.
  const scene = data.scenes[0];
  const found = new Set<string>();
  let mistakes = 0, hintsUsed = 0, penalty = 0;
  for (const [x, y] of [[0.5, 0.06], [0.02, 0.55]] as const) {
    if (!hitDiff(data, scene, x, y, found)) { mistakes += 1; penalty += WRONG_PENALTY; }
  }
  hintsUsed += 1; penalty += HINT_PENALTY;
  for (const d of scene.diffs) {
    const hit = hitDiff(data, scene, d.x, d.y, found);
    if (hit) found.add(hit.id);
  }
  check(mistakes === 2 && penalty === 2 * WRONG_PENALTY + HINT_PENALTY,
    "messy playthrough: penalties accumulate to +" + penalty + "s");
  check(found.size === 7 && score(7, true, mistakes, hintsUsed, 80 + penalty) > 0,
    "messy playthrough still clears with positive score");
}

function build(data: SceneData): void {
  // Hand-in: copy game/ + screenshots/ to /output (MAKEFUN_OUTPUT_DIR
  // outside the grader) and write dossier.json with the vendored kit lib.
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  cpSync(join(ROOT, "game"), join(outDir, "game"), { recursive: true });
  mkdirSync(join(outDir, "screenshots"), { recursive: true });
  cpSync(join(ROOT, "screenshots"), join(outDir, "screenshots"), { recursive: true });
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log("build: handed in game/ + screenshots/ + dossier.json (" +
    dossier.length + " chars) to " + outDir + " for " +
    data.scenes.length + " scenes");
}

function help(): void {
  console.log([
    "Spot the Difference — make.fun entry " + SLUG,
    "",
    "Play:  open game/index.html in any browser (single file, fully offline).",
    "       3 scenes x 7 differences; click either picture; wrong click +5s;",
    "       hint +10s (3 per scene); keyboard: arrows/WASD + Enter, H, R, 1-3.",
    "",
    "Tooling (Node >= 22.18, no dependencies):",
    "  node main.ts [build]    hand in game/ + screenshots/ + dossier.json to /output (MAKEFUN_OUTPUT_DIR locally)",
    "  node main.ts validate   structural + scene-data + badge checks",
    "  node main.ts test       validate + simulated playthroughs",
  ].join("\n"));
}

const cmd = process.argv[2] || "build";
if (cmd === "help" || cmd === "--help" || cmd === "-h") {
  help();
} else if (cmd === "build") {
  const data = loadSceneData(read("game/index.html"));
  build(data);
} else if (cmd === "validate") {
  validate();
  console.log(failures === 0 ? "validate: ALL OK" : "validate: " + failures + " FAILURE(S)");
  process.exit(failures === 0 ? 0 : 1);
} else if (cmd === "test") {
  const data = validate();
  testLogic(data);
  console.log(failures === 0 ? "test: ALL OK" : "test: " + failures + " FAILURE(S)");
  process.exit(failures === 0 ? 0 : 1);
} else {
  console.error("unknown command: " + cmd);
  help();
  process.exit(2);
}
