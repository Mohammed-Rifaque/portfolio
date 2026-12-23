"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Add, Close, ChevronLeft, ChevronRight, Maximize, Subtract } from "@carbon/icons-react";
import { HeroCanvas } from "@/components/HeroCanvas";
import { MONOGRAM } from "@/components/Logo";
import { INDIA_OUTLINE, QATAR_OUTLINE } from "@/components/countryOutlines";
import { landDots } from "@/components/landMask";

/**
 * "Career journey" particle scene for the hero, in plain WebGL (no 3D library, ~4 KB gz).
 * One cloud of points loops through four shapes, holding each for a few seconds:
 *   the CMR logo → an atom whose electrons race round their orbits with comet trails →
 *   a slowly turning ball-and-stick molecule → a dotted globe turned to South India and Qatar, with three
 *   glowing pins joined by an arc → back to the logo.
 * Each point carries its position in every shape; the vertex shader blends them with a
 * per-point delay (uMorph), adds a slow drift, mouse parallax and a gentle push away from the pointer.
 *
 * Budget: ~7k points on desktop, half on phones, DPR capped at 1.5, nothing runs while the hero is
 * off-screen or the tab is hidden. Reduced motion: one still frame of the logo. No WebGL: the
 * 2D dot grid is shown instead.
 */

const VERT = `
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute vec3 aD;
attribute vec2 aMeta; attribute float aLetter; attribute vec3 aX;
uniform float uMorph, uTime, uScale, uDpr, uAspect, uSpread, uZoom;
uniform vec2 uPointer, uTilt;
varying float vAlpha; varying float vPin; varying float vLetter; varying float vElec; varying float vHet;
mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
float stage(float m, float r){ return smoothstep(0.0, 1.0, clamp((m - r * 0.3) / 0.7, 0.0, 1.0)); }
void main(){
  float r = aMeta.x;            // 0..1 random per point
  float pin = min(aMeta.y, 1.0); // 1 for globe pins and the arc
  float arcF = clamp(aMeta.y - 1.001, 0.0, 1.0);  // place along its arc (arc dots only)
  float isArc = step(1.0005, aMeta.y);
  // uMorph runs 0 → 4: logo → atom → molecule → globe → logo. A small per-point delay makes each
  // shape dissolve into the next instead of sliding as one block.
  float m1 = stage(uMorph, r);
  float m2 = stage(uMorph - 1.0, r);
  float m3 = stage(uMorph - 2.0, r);
  float m4 = stage(uMorph - 3.0, r);
  // Atom: electrons (aX.x = orbit 1..3) race round their orbits, each head trailed by a fading tail.
  vec3 bp = aB;
  float elec = step(0.5, aX.x);
  if (elec > 0.5) {
    float o = aX.x - 1.0;
    float tr = fract(aX.y);
    float th = uTime * 1.9 + floor(aX.y) * 3.14159 + o * 1.3 - tr * 1.1;
    vec2 e = vec2(1.05 * cos(th), 0.36 * sin(th));
    float ro = o * 1.0472;
    bp = vec3(e.x * cos(ro) - e.y * sin(ro), e.x * sin(ro) + e.y * cos(ro), 0.25 * sin(th + o));
  }
  // Each shape turns on its own, so a morph is a straight path from one shape to the next.
  vec3 b = rotY(uTime * 0.35) * rotX(0.35) * bp;
  vec3 dm = rotY(0.55 * sin(uTime * 0.35)) * rotX(0.35 + 0.12 * sin(uTime * 0.45)) * aD;
  vec3 c = rotY(0.25 * sin(uTime * 0.25)) * aC;
  vec3 p = mix(mix(mix(mix(aA, b, m1), dm, m2), c, m3), aA, m4);
  // A soft lift during each change, so the hand-off reads as intentional.
  float change = sin(3.14159 * fract(clamp(uMorph, 0.0, 3.999))) * step(0.001, fract(uMorph));
  p.z -= change * 0.25 * (r - 0.5);
  p = rotY(uTilt.x) * rotX(uTilt.y) * p;
  // Scrolling away from the hero gently scatters the cloud outwards (0 at the top of the page).
  p *= 1.0 + uSpread * (0.25 + r * 0.9);
  float word = clamp(1.0 - m1 + m4, 0.0, 1.0);      // logo showing
  float atom = m1 * (1.0 - m2);
  float mol = m2 * (1.0 - m3);
  float globe = m3 * (1.0 - m4);
  // A gentle shimmer on every dot, except the India/Qatar border, which must stay on its line.
  float edgeDot = step(0.1, pin) * (1.0 - step(0.9, pin));
  float edgeOn = edgeDot * globe;
  p += 0.01 * (1.0 - word) * (1.0 - edgeOn) * vec3(sin(uTime * 0.7 + r * 40.0), cos(uTime * 0.6 + r * 31.0), sin(uTime * 0.5 + r * 17.0));
  float z = p.z + 3.2;
  vec2 clip = p.xy / z * uScale;
  clip.x /= uAspect;
  vec2 d = clip - uPointer;
  d.x *= uAspect;
  float push = smoothstep(0.34, 0.0, length(d)) * 0.11;
  clip += normalize(d + 1e-5) * push * vec2(1.0 / uAspect, 1.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  float back = smoothstep(-1.0, 0.6, -p.z);  // far sides fade (globe, molecule)
  float bond = step(aX.z, 0.5) * mol;         // molecule bonds are quieter than its atoms
  // The globe's far side nearly vanishes, so the continents in front read as a map.
  float face = mix(0.3 + 0.65 * back, 0.05 + 0.9 * back * back, globe);
  float base = mix(0.95, face, max(globe, mol * 0.6)) * mix(0.6 + 0.4 * r, 1.0, edgeOn) * (1.0 - 0.15 * bond);
  float head = elec * atom * (1.0 - fract(aX.y));   // 1 at the electron, fading along its trail
  // A pulse of light runs along each arc, from where I was to where I went next, and repeats.
  float behind = fract(uTime * 0.32 - arcF);
  float pulse = isArc * globe * smoothstep(0.16, 0.0, behind);
  vAlpha = min(1.0, mix(base, 1.0, max(word, head)) + pulse * 0.7) * (1.0 - 0.55 * uSpread);
  vPin = pin * globe;
  vLetter = aLetter * word;
  vElec = max(head, pulse * 0.85);
  vHet = step(1.5, aX.z) * mol;
  // Zooming spreads the globe's dots apart, so they grow with it: the India/Qatar border a bit more
  // (its dots are packed closely, so it stays a continuous line); the land a little.
  float zoomGrow = mix(1.0, pow(uZoom, mix(0.5, 0.7, edgeDot)), globe);
  // Border dots are all one size and brightness (nothing random), so they read as a fine line.
  gl_PointSize = uDpr * zoomGrow * (mix(1.9 + r * 1.3 * (1.0 - edgeOn) - edgeOn * 0.3 + globe * step(0.9, pin) * 2.4, 3.6, word) + elec * atom * (1.2 + 5.0 * head * head * head) + step(0.5, aX.z) * mol * 0.8 + pulse * 2.2) * (3.2 / z);
}`;

const FRAG = `
precision mediump float;
uniform vec3 uColor; uniform vec3 uPinColor; uniform vec3 uInk;
varying float vAlpha; varying float vPin; varying float vLetter; varying float vElec; varying float vHet;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.1, d);
  // Electrons glow brighter towards the head, with a white-hot core.
  float core = smoothstep(0.22, 0.0, d);
  vec3 col = mix(mix(uColor, uPinColor, vPin), uInk, max(vLetter, vHet));
  col = mix(col, mix(uPinColor, uInk, 0.6), vElec * (0.6 + 0.4 * core));
  gl_FragColor = vec4(col, a * mix(vAlpha, 0.95, vPin));
}`;

/** Seconds each shape holds, then the morph time to the next one (logo, atom, molecule, globe). */
const HOLD = [5, 4.5, 4.5, 4];
const MORPH = 1.6;
const STAGES = HOLD.length;
const CYCLE = HOLD.reduce((a, b) => a + b, 0) + MORPH * STAGES;
/** 0 → 4 along the loop: whole numbers are shapes at rest, fractions are morphs in progress. */
function morphAt(t: number): number {
  let x = t % CYCLE;
  for (let k = 0; k < STAGES; k++) {
    if (x < HOLD[k]) return k;
    x -= HOLD[k];
    if (x < MORPH) return k + x / MORPH;
    x -= MORPH;
  }
  return 0;
}

/**
 * A ball-and-stick molecule (a caffeine-like purine: a six-ring fused to a five-ring, with oxygens
 * and methyl groups). Atoms are dotted spheres, bonds are dotted sticks (double bonds drawn twice).
 * x.z per point: 0 bond, 1 carbon (accent colour), 2 oxygen / nitrogen (text colour).
 */
const HEX = Array.from({ length: 6 }, (_, k) => {
  const a = ((30 + 60 * k) * Math.PI) / 180;
  return [-0.25 + 0.42 * Math.cos(a), 0.42 * Math.sin(a), 0];
});
const PENT = [[0.513, 0.34, 0.04], [0.76, 0, 0.06], [0.513, -0.34, 0.04]];
/** [x, y, z, radius, kind] — kind 1: carbon (accent), 2: oxygen / nitrogen (text colour). */
const MOL_ATOMS: number[][] = [
  ...HEX.map((h, k) => [...h, 0.1, k === 2 || k === 5 ? 2 : 1]),
  ...PENT.map((q, k) => [...q, 0.1, k === 1 ? 1 : 2]),
  [-0.25, 0.82, 0.12, 0.11, 2], // O
  [-0.25, -0.82, -0.12, 0.11, 2], // O
  [-0.96, -0.42, 0.22, 0.08, 1], // CH3
  [-0.96, 0.42, -0.2, 0.08, 1], // CH3
  [0.62, 0.74, -0.22, 0.08, 1], // CH3
];
const MOL_BONDS: [number, number, number][] = [
  [0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 0, 2],
  [0, 6, 1], [6, 7, 2], [7, 8, 1], [8, 5, 1],
  [1, 9, 2], [4, 10, 2], [3, 11, 1], [2, 12, 1], [6, 13, 1],
];
const MOL_SCALE = 1.12, MOL_SHIFT = 0.1;
/** What each atom stands for: React ideas on the carbons (accent), JavaScript ideas on the rest. */
const NUCLEUS = 99;
const CONCEPTS = ["props", "useState", "closures", "JSX", "useEffect", "Promise", "async / await", "Context", "event loop", "ES modules", "map · filter", "hooks", "Suspense", "useMemo"];

function moleculePoints(n: number, x: Float32Array): Float32Array {
  const atoms = MOL_ATOMS, bonds = MOL_BONDS;
  const S = MOL_SCALE, SHIFT = MOL_SHIFT;
  const pos = new Float32Array(n * 3);
  const atomShare = Math.floor(n * 0.45);
  const areas = atoms.map((a) => a[3] * a[3]);
  const total = areas.reduce((p, q) => p + q, 0);
  let i = 0;
  atoms.forEach((a, k) => {
    const cnt = k === atoms.length - 1 ? atomShare - i : Math.round((areas[k] / total) * atomShare);
    for (let j = 0; j < cnt && i < atomShare; j++, i++) {
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = a[3] * (0.85 + 0.15 * Math.random());
      pos[i * 3] = (a[0] + SHIFT + r * Math.sqrt(1 - u * u) * Math.cos(t)) * S;
      pos[i * 3 + 1] = (a[1] + r * u) * S;
      pos[i * 3 + 2] = (a[2] + r * Math.sqrt(1 - u * u) * Math.sin(t)) * S;
      x[i * 3 + 2] = a[4];
    }
  });
  const lens = bonds.map(([p, q, m]) => Math.hypot(atoms[p][0] - atoms[q][0], atoms[p][1] - atoms[q][1], atoms[p][2] - atoms[q][2]) * m);
  const lenTotal = lens.reduce((p, q) => p + q, 0);
  for (; i < n; i++) {
    // Pick a bond weighted by length, then a point along it between the two atom surfaces.
    let pick = Math.random() * lenTotal, k = 0;
    while (pick > lens[k] && k < bonds.length - 1) pick -= lens[k++];
    const [pa, qa, mult] = bonds[k];
    const A = atoms[pa], B = atoms[qa];
    const f = 0.15 + Math.random() * 0.7;
    const off = mult === 2 ? (Math.random() < 0.5 ? -0.03 : 0.03) : 0;
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1;
    const jit = () => (Math.random() - 0.5) * 0.012;
    pos[i * 3] = (A[0] + dx * f + (-dy / L) * off + SHIFT + jit()) * S;
    pos[i * 3 + 1] = (A[1] + dy * f + (dx / L) * off + jit()) * S;
    pos[i * 3 + 2] = (A[2] + (B[2] - A[2]) * f + jit()) * S;
    x[i * 3 + 2] = 0;
  }
  return pos;
}

/** Marks the last ~5% of points as electrons: 2 per orbit, each a bright head with a fading trail. */
function markElectrons(n: number, x: Float32Array) {
  const total = Math.floor(n * 0.05), per = Math.max(1, Math.floor(total / 6));
  for (let e = 0; e < 6; e++)
    for (let j = 0; j < per; j++) {
      const i = n - 1 - (e * per + j);
      x[i * 3] = 1 + (e % 3); // orbit 1..3
      x[i * 3 + 1] = Math.floor(e / 3) + j / per; // which electron on the orbit + position along the trail
    }
}

// No labels are drawn on the globe; the path is the point.
/** Career path and where the client projects came from: Chennai, Thiruvananthapuram,
 *  Doha (Qatar projects) and the United States (Trenser's US clients). */
const PINS: [number, number][] = [
  [13.08, 80.27],
  [8.52, 76.94],
  [25.29, 51.53],
  [39.5, -98.35],
];
/** Arcs between pins (PINS indexes): Chennai → Trivandrum, Trivandrum → Qatar, Trivandrum → US. */
const ARCS: [number, number][] = [
  [0, 1],
  [1, 2],
  [1, 3],
];
// Turned so South India and Qatar both sit on the front of the globe.
const VIEW_LON = 66;
const VIEW_LAT = 16;

function globePoint(lat: number, lon: number, r: number): [number, number, number] {
  const la = ((lat - VIEW_LAT) * Math.PI) / 180;
  const lo = ((lon - VIEW_LON) * Math.PI) / 180;
  return [r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), -r * Math.cos(la) * Math.cos(lo)];
}

/**
 * Points of the CMR logo (the same monogram as the header: accent bracket + M and R sharing a stem),
 * laid on an even grid for a clean halftone look. Returns positions plus a flag per point: 1 for
 * the letters (drawn in the text colour), 0 for the bracket (accent), like the logo itself.
 */
function logoPoints(n: number): { pos: Float32Array; letter: Float32Array } {
  const S = 8; // px per logo unit (viewBox 40 × 32)
  const W = 40 * S, H = 32 * S;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  g.lineWidth = 2.9;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = "rgb(255,0,0)";
  g.stroke(new Path2D(MONOGRAM.bracket));
  g.strokeStyle = "rgb(0,255,0)";
  g.stroke(new Path2D(MONOGRAM.m + MONOGRAM.r));
  const data = g.getImageData(0, 0, W, H).data;
  const at = (x: number, y: number) => (Math.round(y) * W + Math.round(x)) * 4;
  let ink = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) ink++;
  // At least 5px apart so it reads as distinct dots (a denser grid looks like a mesh).
  let step = Math.max(5, Math.sqrt(ink / n));
  let grid: number[] = [];
  for (;;) {
    grid = [];
    for (let y = step / 2; y < H; y += step)
      for (let x = step / 2; x < W; x += step) {
        const k = at(x, y);
        if (data[k + 3] > 128) grid.push(x, y, data[k + 1] > data[k] ? 1 : 0);
      }
    if (grid.length / 3 <= n || step > 14) break;
    step += 0.25;
  }
  const count = grid.length / 3 || 1;
  const pos = new Float32Array(n * 3);
  const letter = new Float32Array(n);
  const k = 2.1 / W; // logo ~2.1 units wide, like the atom and globe
  for (let i = 0; i < n; i++) {
    // Spare points stack on existing dots, so every shape still uses the full budget.
    const j = (i % count) * 3;
    pos[i * 3] = ((grid[j] ?? W / 2) - W / 2) * k;
    pos[i * 3 + 1] = -((grid[j + 1] ?? H / 2) - H / 2) * k;
    letter[i] = grid[j + 2] ?? 0;
  }
  return { pos, letter };
}

function atomPoints(n: number): Float32Array {
  const out = new Float32Array(n * 3);
  const nucleus = Math.floor(n * 0.12);
  for (let i = 0; i < n; i++) {
    let x: number, y: number, z: number;
    if (i < nucleus) {
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = 0.13 * Math.cbrt(Math.random());
      x = r * Math.sqrt(1 - u * u) * Math.cos(t); y = r * u; z = r * Math.sqrt(1 - u * u) * Math.sin(t);
    } else {
      const orbit = i % 3, t = Math.random() * Math.PI * 2, a = 1.05, b = 0.36;
      const ex = a * Math.cos(t) + (Math.random() - 0.5) * 0.025, ey = b * Math.sin(t) + (Math.random() - 0.5) * 0.025;
      const rot = (orbit * Math.PI) / 3;
      x = ex * Math.cos(rot) - ey * Math.sin(rot);
      y = ex * Math.sin(rot) + ey * Math.cos(rot);
      z = (Math.random() - 0.5) * 0.05 + 0.25 * Math.sin(t + orbit);
    }
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
  }
  return out;
}

function globePoints(n: number, meta: Float32Array): Float32Array {
  const out = new Float32Array(n * 3);
  const R = 0.95;
  const special = Math.floor(n * 0.025); // pins + arc
  const sphere = n - special;
  // Globe = the continents as dots (real map, so India and Qatar are recognisable) over a faint
  // wireframe of 7 parallels and 10 meridians that keeps it reading as a sphere.
  const PAR = 7, MER = 10;
  const grid = Math.floor(sphere * 0.12);
  const land = landDots(sphere - grid);
  // India and Qatar are outlined in a lighter tint (meta.y = 0.6), so the two places stand out.
  const outline = [...INDIA_OUTLINE, ...QATAR_OUTLINE];
  const edge = Math.min(outline.length / 2, Math.floor(n * 0.19));
  const edgeFrom = sphere - edge;
  for (let i = grid; i < sphere; i++) {
    let la: number, lo: number;
    if (i >= edgeFrom) {
      // Evenly thinned when the budget is small (phones), so the outline stays continuous.
      const k = Math.floor(((i - edgeFrom) * (outline.length / 2)) / edge) * 2;
      la = outline[k]; lo = outline[k + 1];
      meta[i * 2 + 1] = 0.6;
    } else {
      // Spare points stack on existing dots, so the globe still uses the full budget.
      [la, lo] = land[(i - grid) % land.length];
    }
    const p = globePoint(la, lo, R * (i >= edgeFrom ? 1.004 : 1));
    out[i * 3] = p[0]; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2];
  }
  for (let i = 0; i < grid; i++) {
    let x: number, y: number, z: number;
    const t = Math.random() * Math.PI * 2;
    if (i % 2 === 0) {
      const lat = ((((i >> 1) % PAR) + 1) / (PAR + 1) - 0.5) * Math.PI;
      x = Math.cos(lat) * Math.cos(t); y = Math.sin(lat); z = Math.cos(lat) * Math.sin(t);
    } else {
      const lon = (((i >> 1) % MER) / MER) * Math.PI;
      x = Math.cos(t) * Math.cos(lon); y = Math.sin(t); z = Math.cos(t) * Math.sin(lon);
    }
    out[i * 3] = R * x; out[i * 3 + 1] = R * y; out[i * 3 + 2] = R * z;
  }
  const pins = PINS.map(([la, lo]) => globePoint(la, lo, R));
  const perPin = Math.floor(special * 0.12);
  for (let j = 0; j < special; j++) {
    const i = sphere + j;
    let p: [number, number, number];
    // Pins are exactly 1; arc dots carry their place along the arc as 1.001 + f, for the travelling pulse.
    let tag = 1;
    if (j < perPin * PINS.length) {
      const c = pins[Math.floor(j / perPin)];
      p = [c[0] + (Math.random() - 0.5) * 0.035, c[1] + (Math.random() - 0.5) * 0.035, c[2] - 0.01];
    } else {
      // Arc along the career path, lifted off the surface.
      const t = Math.random() * ARCS.length, seg = Math.floor(t), f = t - seg;
      const a = PINS[ARCS[seg][0]], b = PINS[ARCS[seg][1]];
      // Longer hops arc higher (capped, so the India → US leg stays close to the globe).
      const lift = Math.min(0.16, 0.04 + 0.004 * Math.hypot(b[0] - a[0], b[1] - a[1]));
      const q = globePoint(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, R * (1 + lift * Math.sin(Math.PI * f)));
      p = q;
      tag = 1.001 + f * 0.998;
    }
    out[i * 3] = p[0]; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2];
    meta[i * 2 + 1] = tag;
  }
  return out;
}

function cssColor(varName: string): [number, number, number] {
  const probe = document.createElement("span");
  probe.style.color = `var(${varName})`;
  document.body.appendChild(probe);
  const m = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g) ?? ["142", "162", "248"];
  probe.remove();
  return [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255];
}

export type SceneLabels = {
  explore: string;
  close: string;
  next: string;
  prev: string;
  legendReact: string;
  legendJs: string;
  /** Names for the globe pins, in PINS order. */
  places?: string[];
  zoomIn?: string;
  zoomOut?: string;
  /** One line per pin: what happened there (shown when a pin is clicked). */
  placeNotes?: string[];
  /** "Open in Google Maps" link text. */
  openMap?: string;
  stages: { title: string; text: string }[];
  /** Short explanation per concept tag (keyed by the tag text, plus "state" for the nucleus). */
  concepts?: Record<string, string>;
  conceptHint?: string;
  back?: string;
  bond?: string;
  flowTitle?: string;
  flowText?: string;
};

/** What the visitor clicked in the scene: an atom (or the nucleus), a bond between two atoms, or the orbiting electrons. */
type Pick = { k: "atom"; i: number } | { k: "bond"; a: number; b: number } | { k: "flow" } | { k: "place"; i: number };

/** 13.08 → "13.08° N" (latitude) / "80.27° E" (longitude). */
function fmtCoord(v: number, pos: string, neg: string) {
  return `${Math.abs(v).toFixed(2)}° ${v >= 0 ? pos : neg}`;
}

/** Rotations matching the shader's mat3 helpers (column-major), for placing labels on atoms. */
function rotYv([x, y, z]: number[], a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c * x + s * z, y, -s * x + c * z];
}
function rotXv([x, y, z]: number[], a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  return [x, c * y - s * z, s * y + c * z];
}

export default function ParticleHero({ labels }: { labels?: SceneLabels }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  // Focus mode: the scene fills the screen, stops looping, and the visitor steps through the stages.
  const [focus, setFocus] = useState(false);
  const [stage, setStage] = useState(0);
  // The particle the visitor clicked (atoms index CONCEPTS; NUCLEUS = the "state" tag).
  const [pick, setPick] = useState<Pick | null>(null);
  const concept = pick?.k === "atom" ? pick.i : null;
  // Screen positions of atoms / nucleus and the current morph, written by the draw loop for hit-testing.
  const atomPos = useRef<number[][]>([]);
  const nucPos = useRef<number[]>([0, 0]);
  const morphRef = useRef(0);
  const focusRef = useRef(false);
  const stageRef = useRef(0);
  const tagRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const nucleusRef = useRef<HTMLButtonElement | null>(null);
  const placeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const placePos = useRef<number[][]>([]);
  // Drag to spin: yaw/pitch the visitor added, the fling speed, and whether this press became a drag
  // (so letting go after a drag doesn't also count as a click).
  const drag = useRef({ yaw: 0, pitch: 0, vy: 0, vp: 0, down: false, moved: false, x: 0, y: 0 });
  // Zoom while exploring (wheel, pinch or the +/− buttons), 1 = fit. Two fingers down = pinching.
  const zoom = useRef(1);
  const touches = useRef(new Map<number, [number, number]>());
  const pinch = useRef(0);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  // The box holding the canvas, and where it was just before opening / closing, so the change can
  // glide (FLIP) instead of jumping between the hero and full screen.
  const boxRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const flipFrom = useRef<DOMRect | null>(null);
  // Legend filter in the molecule stage: 1 = highlight the React ideas, 2 = the JavaScript ones.
  const [only, setOnly] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    focusRef.current = focus;
    stageRef.current = stage;
  }, [focus, stage]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) {
      setFallback(true);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    const N = small ? 2400 : 7000;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const meta = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) meta[i * 2] = Math.random();
    const logo = logoPoints(N);
    const extra = new Float32Array(N * 3);
    markElectrons(N, extra);
    const shapes = { aA: logo.pos, aB: atomPoints(N), aC: globePoints(N, meta), aD: moleculePoints(N, extra) };
    const attr = (name: string, data: Float32Array, size: number) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return buf;
    };
    attr("aA", shapes.aA, 3);
    attr("aB", shapes.aB, 3);
    attr("aC", shapes.aC, 3);
    attr("aD", shapes.aD, 3);
    attr("aX", extra, 3);
    attr("aMeta", meta, 2);
    attr("aLetter", logo.letter, 1);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const U = {
      morph: u("uMorph"), time: u("uTime"), scale: u("uScale"), dpr: u("uDpr"), aspect: u("uAspect"),
      pointer: u("uPointer"), tilt: u("uTilt"), color: u("uColor"), pin: u("uPinColor"), ink: u("uInk"), spread: u("uSpread"), zoom: u("uZoom"),
    };

    const setColors = () => {
      const accent = cssColor("--accent");
      const text = cssColor("--text");
      gl.uniform3f(U.color, ...accent);
      gl.uniform3f(U.ink, ...text); // the logo's M and R
      // Pins and the arc: a lighter tint of the accent, so the career path stands out on the globe.
      gl.uniform3f(U.pin, accent[0] * 0.8 + text[0] * 0.2, accent[1] * 0.8 + text[1] * 0.2, accent[2] * 0.8 + text[2] * 0.2);
    };
    setColors();

    let dpr = 1, w = 0, h = 0;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
      // Layout size, not getBoundingClientRect: the open/close zoom scales the box, and measuring
      // mid-animation left the place labels drifting off their pins.
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(U.dpr, dpr);
      gl.uniform1f(U.aspect, w / Math.max(h, 1));
      // Resizing clears the canvas; draw straight away so a blank frame never reaches the screen.
      draw(performance.now());
    };

    const pointer = { x: 9, y: 9, tx: 9, ty: 9 };
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    // Final turn of the scene this frame: pointer tilt + scroll turn + the visitor's drag.
    const view = { x: 0, y: 0 };
    let raf = 0, running = false, onScreen = true, frame = 0;
    // How far the visitor has scrolled past the hero (0..1), eased into the scatter each frame.
    let scrollTarget = 0, spread = 0;
    const start0 = performance.now();
    // The loop's own clock pauses while the visitor is exploring; spins keep the real time.
    let clock = 0, last = start0, morph = 0, scale = 2.6, wasFocus = false;
    const stageStart = (k: number) => HOLD.slice(0, k).reduce((a, b) => a + b, 0) + MORPH * k;

    const placeTags = (t: number) => {
      // Concept labels ride on the molecule's atoms; "state" sits on the atom's nucleus.
      const molW = Math.max(0, 1 - Math.abs(morph - 2) / 0.45);
      const atomW = Math.max(0, 1 - Math.abs(morph - 1) / 0.45);
      const project = (v: number[]) => {
        const q = rotYv(rotXv(v, view.y), view.x);
        const z = q[2] + 3.2;
        const cx = ((q[0] / z) * scale) / (w / Math.max(h, 1));
        const cy = (q[1] / z) * scale;
        return [((cx + 1) / 2) * w, ((1 - cy) / 2) * h, q[2]];
      };
      MOL_ATOMS.forEach((a, i) => {
        const v = rotYv(rotXv([(a[0] + MOL_SHIFT) * MOL_SCALE, a[1] * MOL_SCALE, a[2] * MOL_SCALE], 0.35 + 0.12 * Math.sin(t * 0.45)), 0.55 * Math.sin(t * 0.35));
        const [x, y, depth] = project(v);
        atomPos.current[i] = [x, y];
        const el = tagRefs.current[i];
        if (!el) return;
        el.style.pointerEvents = molW > 0.6 ? "auto" : "none";
        if (molW <= 0) {
          el.style.opacity = "0";
          return;
        }
        el.style.opacity = String(molW * (depth > 0.15 ? 0.45 : 1));
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -160%)`;
      });
      // Place names ride on the globe pins (same turn as the shader's globe).
      const globeW = Math.max(0, 1 - Math.abs(morph - 3) / 0.45);
      PINS.forEach(([la, lo], i) => {
        const el = placeRefs.current[i];
        if (!el) return;
        if (globeW <= 0) {
          el.style.opacity = "0";
          return;
        }
        const [x, y, depth] = project(rotYv(globePoint(la, lo, 0.95), 0.25 * Math.sin(t * 0.25)));
        placePos.current[i] = [x, y];
        el.style.pointerEvents = globeW > 0.6 && depth <= 0 ? "auto" : "none";
        // A pin on the far side (the US at rest) hides its name until the globe is spun round.
        el.style.opacity = String(globeW * (depth > 0.35 ? 0 : depth > 0 ? 0.35 : 1));
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${i === 2 ? "-100%" : "0"}, -50%) translateX(${i === 2 ? "-10px" : "10px"})`;
      });
      const n = nucleusRef.current;
      if (n) {
        const [x, y] = project([0, 0, 0]);
        nucPos.current = [x, y];
        n.style.opacity = String(atomW);
        n.style.pointerEvents = atomW > 0.6 ? "auto" : "none";
        n.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -260%)`;
      }
    };

    const draw = (now: number) => {
      const t = reduce ? 0 : (now - start0) / 1000;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const focused = focusRef.current;
      if (focused) {
        morph += (stageRef.current - morph) * 0.06;
      } else {
        // Coming back from exploring: carry on from the stage the visitor left on.
        if (wasFocus) clock = stageStart(Math.round(morph) % HOLD.length);
        if (!reduce) clock += dt;
        morph = reduce ? 0 : morphAt(clock);
      }
      wasFocus = focused;
      if (!focused) zoom.current = 1;
      // Full screen, the molecule is the tallest shape: show it a little smaller so it clears the edges.
      const fit = 1 - 0.14 * Math.max(0, 1 - Math.abs(morph - 2));
      // On a tall phone screen the shapes would run off both sides: shrink them to the width.
      const narrow = Math.min(1, w / Math.max(h, 1) / 1.3);
      const full = 2.9 * fit * narrow;
      // In the page, the scene is sized by height; on a phone the box is about square, so the
      // shapes (and the logo most of all) touched both edges. Shrink to the width there as well.
      const inline = 2.6 * Math.min(1, w / Math.max(h, 1) / 1.05);
      scale += ((focused ? full * zoom.current : inline) - scale) * 0.08;
      gl.uniform1f(U.scale, scale);
      gl.uniform1f(U.zoom, Math.max(1, scale / full));
      pointer.x += (pointer.tx - pointer.x) * 0.15;
      pointer.y += (pointer.ty - pointer.y) * 0.15;
      tilt.x += (tilt.tx - tilt.x) * 0.05;
      tilt.y += (tilt.ty - tilt.y) * 0.05;
      gl.uniform1f(U.morph, morph);
      morphRef.current = morph;
      gl.uniform1f(U.time, t);
      gl.uniform2f(U.pointer, pointer.x, pointer.y);
      spread += ((focused || reduce ? 0 : scrollTarget) - spread) * 0.08;
      gl.uniform1f(U.spread, spread);
      // A fling keeps spinning and slows down; once still, the scene drifts back to face the front.
      const d = drag.current;
      if (!d.down) {
        d.yaw += d.vy;
        d.pitch += d.vp;
        d.vy *= 0.94;
        d.vp *= 0.94;
        if (Math.abs(d.vy) + Math.abs(d.vp) < 0.002) {
          d.yaw *= 0.985;
          d.pitch *= 0.985;
        }
      }
      // Scrolling also turns the scene a little, so it feels like a 3D object you move past.
      view.x = tilt.x + spread * 0.9 + d.yaw;
      view.y = tilt.y + spread * 0.3 + d.pitch;
      gl.uniform2f(U.tilt, view.x, view.y);
      placeTags(t);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, N);
    };
    const loop = (now: number) => {
      // On phones the resting scene is a faint background: 30 fps is plenty and keeps scrolling smooth.
      if (!(small && !focusRef.current && frame++ % 2)) draw(now);
      raf = requestAnimationFrame(loop);
    };
    // The first frame draws at once; the animation loop waits until the page has finished loading
    // and the browser is idle, so it doesn't compete with the page becoming interactive.
    let idle = false;
    const whenIdle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1));
    const idleId = whenIdle(() => {
      idle = true;
      start();
    }, { timeout: 1500 });
    const start = () => {
      if (reduce || running || !idle || !onScreen || document.hidden) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    draw(reduce ? 0 : start0);
    start();

    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) start(); else stop();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    const onMove = (e: PointerEvent) => {
      // A finger dragging to scroll the page shouldn't shove the particles around; touch only
      // steers the scene while it's open full screen.
      if (e.pointerType !== "mouse" && !focusRef.current) return;
      const r = canvas.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
      tilt.tx = ((e.clientX / window.innerWidth) * 2 - 1) * 0.18;
      tilt.ty = ((e.clientY / window.innerHeight) * 2 - 1) * 0.12;
    };
    const onLeave = () => {
      pointer.tx = 9;
      pointer.ty = 9;
    };
    // A finger has no hover: once it lifts, let the particles settle back instead of staying pushed.
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      onLeave();
      tilt.tx = 0;
      tilt.ty = 0;
    };
    const onScroll = () => {
      // On a phone the scene sits below the intro text, so it is only reached by scrolling. Counting
      // from the top of the page scattered it before it was even on screen; count from the point
      // where the scene itself starts to leave (its top reaching the header) instead.
      const r = canvas.getBoundingClientRect();
      const top = r.top + window.scrollY;
      const from = top + r.height <= window.innerHeight ? 0 : Math.max(0, top - 80);
      scrollTarget = Math.min(1, Math.max(0, (window.scrollY - from) / Math.max(window.innerHeight * 0.85, 1)));
    };
    onScroll();
    const themeObs = new MutationObserver(() => {
      setColors();
      if (!running) draw(performance.now());
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-accent"] });
    const lost = (e: Event) => {
      e.preventDefault();
      stop();
      setFallback(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    document.addEventListener("visibilitychange", onVis);
    return () => {
      (window.cancelIdleCallback ?? window.clearTimeout)(idleId);
      stop();
      io.disconnect();
      ro.disconnect();
      themeObs.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Open full screen, the scene fills exactly the space above the caption card, so on a short laptop
  // screen the card never covers the shape. Runs before the open animation measures the box.
  useLayoutEffect(() => {
    const box = boxRef.current, panel = panelRef.current;
    if (!focus || !box || !panel) {
      if (box) box.style.bottom = "";
      return;
    }
    // The card's wrapper has padding above the card; let the scene use most of it.
    const fit = () => {
      box.style.bottom = `${Math.max(0, panel.offsetHeight - parseFloat(getComputedStyle(panel).paddingTop) + 8)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [focus]);

  useLayoutEffect(() => {
    const from = flipFrom.current;
    const el = boxRef.current;
    flipFrom.current = null;
    if (!from || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = el.getBoundingClientRect();
    if (!to.height) return;
    // Uniform scale by height (the scene is sized by height), moving centre to centre.
    const k = from.height / to.height;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: "none" }], {
      duration: 550,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }, [focus]);

  // The phone-only "Explore" button lives outside this component and asks for the scene by event.
  useEffect(() => {
    const onExplore = () => {
      flipFrom.current = boxRef.current?.getBoundingClientRect() ?? null;
      setPick(null);
      setStage(Math.round(morphRef.current) % (labels?.stages.length ?? 4));
      setFocus(true);
    };
    window.addEventListener("scene:explore", onExplore);
    return () => window.removeEventListener("scene:explore", onExplore);
  }, [labels]);

  useEffect(() => {
    if (!focus) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    // Lets the CSS lift the scene out of the faint phone background while it's open.
    html.dataset.sceneFocus = "1";
    closeRef.current?.focus();
    const count = labels?.stages.length ?? 4;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        flipFrom.current = boxRef.current?.getBoundingClientRect() ?? null;
        setFocus(false);
        setPick(null);
      }
      const rtl = html.dir === "rtl";
      const step = (d: number) => {
        setPick(null);
        setOnly(0);
        setStage((s) => (s + d + count) % count);
      };
      if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) step(1);
      if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prev;
      delete html.dataset.sceneFocus;
      window.removeEventListener("keydown", onKey);
    };
  }, [focus, labels]);

  if (fallback) return <HeroCanvas />;
  const count = labels?.stages.length ?? 4;
  const current = labels?.stages[stage];
  const open = (p: Pick | null) => {
    flipFrom.current = boxRef.current?.getBoundingClientRect() ?? null;
    setPick(p);
    setStage(p ? (p.k === "place" ? 3 : p.k === "flow" || (p.k === "atom" && p.i === NUCLEUS) ? 1 : 2) : Math.round(morphRef.current) % count);
    setFocus(true);
  };
  const openConcept = (i: number) => open({ k: "atom", i });
  /** Which particle is under the pointer: nearest atom, else nearest bond, else nucleus / electron orbits. */
  const hit = (clientX: number, clientY: number): Pick | null => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return null;
    const px = clientX - r.left, py = clientY - r.top;
    const st = Math.round(morphRef.current) % count;
    if (st === 2) {
      let best = -1, bd = 30;
      atomPos.current.forEach(([x, y], i) => {
        const d = Math.hypot(px - x, py - y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      if (best >= 0) return { k: "atom", i: best };
      let bond: Pick | null = null, bb = 16;
      for (const [a, b] of MOL_BONDS) {
        const A = atomPos.current[a], B = atomPos.current[b];
        if (!A || !B) continue;
        const dx = B[0] - A[0], dy = B[1] - A[1];
        const u = Math.max(0, Math.min(1, ((px - A[0]) * dx + (py - A[1]) * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(px - (A[0] + u * dx), py - (A[1] + u * dy));
        if (d < bb) {
          bb = d;
          bond = { k: "bond", a, b };
        }
      }
      return bond;
    }
    if (st === 3) {
      let best = -1, bd = 36;
      placePos.current.forEach(([x, y], i) => {
        const d = Math.hypot(px - x, py - y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      if (best >= 0) return { k: "place", i: best };
    }
    if (st === 1) {
      const [nx, ny] = nucPos.current;
      const d = Math.hypot(px - nx, py - ny);
      if (d < 45) return { k: "atom", i: NUCLEUS };
      if (d < Math.min(r.width, r.height) * 0.48) return { k: "flow" };
    }
    return null;
  };
  // Drag anywhere on the scene to spin it (mouse or finger); a short press is still a click.
  const zoomBy = (f: number) => {
    zoom.current = Math.min(3.5, Math.max(1, zoom.current * f));
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.current.size === 2) {
      // Second finger: pinch to zoom instead of spinning.
      const [a, b] = [...touches.current.values()];
      pinch.current = Math.hypot(a[0] - b[0], a[1] - b[1]);
      drag.current.down = false;
      drag.current.moved = true;
      return;
    }
    Object.assign(drag.current, { down: true, moved: false, x: e.clientX, y: e.clientY, vy: 0, vp: 0 });
  };
  const onDrag = (e: React.PointerEvent) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.current.size === 2 && pinch.current) {
      const [a, b] = [...touches.current.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomBy(dist / pinch.current);
      pinch.current = dist;
      return;
    }
    const d = drag.current;
    if (!d.down) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    d.vy = Math.max(-0.12, Math.min(0.12, dx * 0.008));
    d.vp = Math.max(-0.08, Math.min(0.08, dy * 0.006));
    d.yaw += dx * 0.008;
    d.pitch = Math.max(-0.9, Math.min(0.9, d.pitch + d.vp));
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onUp = (e?: React.PointerEvent) => {
    if (e) touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = 0;
    drag.current.down = false;
  };
  /** True (once) if the press that ended in this click was really a drag. */
  const wasDrag = () => {
    const m = drag.current.moved;
    drag.current.moved = false;
    return m;
  };
  const isPicked = (i: number) => (pick?.k === "atom" && pick.i === i) || (pick?.k === "bond" && (pick.a === i || pick.b === i));
  const go = (d: number) => {
    setPick(null);
    setOnly(0);
    setStage((s) => (s + d + count) % count);
  };
  const conceptName = concept === null ? "" : concept === NUCLEUS ? "state" : CONCEPTS[concept];
  const conceptText = concept === null ? "" : labels?.concepts?.[conceptName] ?? "";
  const bondNames = pick?.k === "bond" ? [CONCEPTS[pick.a], CONCEPTS[pick.b]] : [];
  const tagBase = "scene-tag absolute start-0 top-0 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] opacity-0 transition-[box-shadow,background-color] hover:bg-surface hover:shadow-md focus-visible:outline-2 focus-visible:outline-accent pointer-coarse:px-2.5 pointer-coarse:py-1.5 pointer-coarse:text-xs";
  return (
    <div className={focus ? "scene-focus fixed inset-0 z-[90] bg-bg/95 backdrop-blur-sm" : "absolute inset-0"}>
      {/* In focus mode the scene keeps to the top of the screen, clear of the caption panel. */}
      <div ref={boxRef} className={focus ? "absolute inset-x-0 top-0 bottom-[min(24rem,46%)] md:bottom-[min(22rem,40%)]" : "absolute inset-0"}>
      <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      {/* Concept tags. Click one to learn what it means. */}
      <div dir="ltr" className={`pointer-events-none absolute inset-0 z-10 overflow-hidden block`}>
        {PINS.map((_, i) => (
          <button
            type="button"
            key={i}
            tabIndex={focus && stage === 3 ? 0 : -1}
            onClick={() => {
              if (!focus) return open({ k: "place", i });
              setPick({ k: "place", i });
              setStage(3);
            }}
            ref={(el) => {
              placeRefs.current[i] = el;
            }}
            className={`${tagBase} cursor-pointer border-accent/40 bg-surface/80 font-medium text-accent ${pick?.k === "place" && pick.i === i ? "!bg-accent !text-bg !opacity-100 ring-4 ring-accent-soft" : ""}`}
          >
            {labels?.places?.[i] ?? ["Chennai", "Trivandrum", "Qatar", "United States"][i]}
          </button>
        ))}
      </div>
      <div dir="ltr" className={`pointer-events-none absolute inset-0 z-10 overflow-hidden block`}>
        {MOL_ATOMS.map((a, i) => (
          <button
            type="button"
            key={i}
            tabIndex={focus && stage === 2 ? 0 : -1}
            onClick={() => openConcept(i)}
            ref={(el) => {
              tagRefs.current[i] = el;
            }}
            className={`${tagBase} cursor-help ${a[4] === 2 ? "border-line bg-surface/80 text-text" : "border-accent/40 bg-surface/80 text-accent"} ${isPicked(i) ? "!bg-accent !text-bg !opacity-100 ring-4 ring-accent-soft" : only && a[4] !== only ? "!opacity-15" : only ? "ring-2 ring-accent/60" : ""}`}
          >
            {CONCEPTS[i]}
          </button>
        ))}
        <button
          type="button"
          ref={nucleusRef}
          tabIndex={focus && stage === 1 ? 0 : -1}
          onClick={() => openConcept(NUCLEUS)}
          className={`${tagBase} cursor-help border-accent/40 bg-surface/80 text-accent ${concept === NUCLEUS ? "!bg-accent !text-bg !opacity-100 ring-4 ring-accent-soft" : ""}`}
        >
          state
        </button>
      </div>
      </div>
      {labels && !focus && (
        <button
          type="button"
          onClick={(e) => {
            if (!wasDrag()) open(e.detail ? hit(e.clientX, e.clientY) : null);
          }}
          onPointerDown={onDown}
          onPointerMove={onDrag}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="scene-explore pointer-events-auto absolute inset-0 block cursor-zoom-in active:cursor-grabbing"
          aria-label={labels.explore}
        >
          <span className="absolute bottom-4 end-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3.5 py-2 text-xs font-medium text-muted backdrop-blur transition-colors hover:border-accent hover:text-accent">
            <Maximize aria-hidden="true" className="h-3.5 w-3.5" />
            {labels.explore}
          </span>
        </button>
      )}
      {labels && focus && current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scene-title"
          className="pointer-events-auto absolute inset-0 touch-none"
          onClick={(e) => {
            if (e.target !== e.currentTarget || wasDrag()) return;
            const p = hit(e.clientX, e.clientY);
            if (p) setPick(p);
          }}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={(e) => zoomBy(Math.exp(-e.deltaY * 0.0015))}
          onPointerMove={(e) => {
            onDrag(e);
            if (e.target === e.currentTarget) e.currentTarget.style.cursor = drag.current.down ? "grabbing" : hit(e.clientX, e.clientY) ? "pointer" : "grab";
          }}
        >
          <button
            ref={closeRef}
            type="button"
            onClick={() => {
              flipFrom.current = boxRef.current?.getBoundingClientRect() ?? null;
              setFocus(false);
              setPick(null);
              setOnly(0);
            }}
            aria-label={labels.close}
            className="icon-btn absolute end-5 top-5 bg-surface"
          >
            <Close aria-hidden="true" className="h-5 w-5" />
          </button>
          <div className="absolute end-5 top-20 flex flex-col gap-2">
            <button type="button" onClick={() => zoomBy(1.35)} aria-label={labels.zoomIn ?? "Zoom in"} className="icon-btn bg-surface">
              <Add aria-hidden="true" className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => zoomBy(1 / 1.35)} aria-label={labels.zoomOut ?? "Zoom out"} className="icon-btn bg-surface">
              <Subtract aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
          <div ref={panelRef} className="absolute inset-x-0 bottom-0 z-20 mx-auto max-w-2xl p-4 sm:p-6 [@media(min-height:860px)]:sm:p-10">
            <div className="rounded-2xl border border-line bg-surface/90 p-6 shadow-xl backdrop-blur sm:p-8">
              <p className="font-mono text-xs text-accent">
                {String(stage + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </p>
              {pick?.k === "bond" ? (
                <div key={`b${pick.a}-${pick.b}`} className="scene-text" aria-live="polite">
                  <h2 id="scene-title" className="mt-2 font-mono text-2xl font-medium text-accent sm:text-3xl" dir="ltr">
                    {bondNames[0]} <span className="text-muted">+</span> {bondNames[1]}
                  </h2>
                  <p className="mt-3 leading-relaxed text-muted">{labels.bond}</p>
                  <dl className="mt-4 grid gap-2 text-sm">
                    {bondNames.map((n) => (
                      <div key={n} className="flex gap-3">
                        <dt className="w-28 shrink-0 font-mono text-accent" dir="ltr">{n}</dt>
                        <dd className="text-muted">{labels.concepts?.[n]}</dd>
                      </div>
                    ))}
                  </dl>
                  {labels.back && (
                    <button type="button" onClick={() => setPick(null)} className="btn btn-ghost btn-sm -ms-3 mt-3">
                      <ChevronLeft aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
                      {labels.back}
                    </button>
                  )}
                </div>
              ) : pick?.k === "place" ? (
                <div key={`p${pick.i}`} className="scene-text" aria-live="polite">
                  <h2 id="scene-title" className="mt-2 font-display text-2xl font-medium text-accent sm:text-3xl">
                    {labels.places?.[pick.i] ?? ["Chennai", "Trivandrum", "Qatar"][pick.i]}
                  </h2>
                  <p className="mt-2 font-mono text-sm text-muted" dir="ltr">
                    {fmtCoord(PINS[pick.i][0], "N", "S")}, {fmtCoord(PINS[pick.i][1], "E", "W")}
                  </p>
                  {labels.placeNotes?.[pick.i] && <p className="mt-3 leading-relaxed text-muted">{labels.placeNotes[pick.i]}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${PINS[pick.i][0]},${PINS[pick.i][1]}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-outline btn-sm"
                    >
                      {labels.openMap ?? "Open in Google Maps"}
                    </a>
                    {labels.back && (
                      <button type="button" onClick={() => setPick(null)} className="btn btn-ghost btn-sm">
                        <ChevronLeft aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
                        {labels.back}
                      </button>
                    )}
                  </div>
                </div>
              ) : pick?.k === "flow" ? (
                <div key="flow" className="scene-text" aria-live="polite">
                  <h2 id="scene-title" className="mt-2 font-mono text-2xl font-medium text-accent sm:text-3xl">{labels.flowTitle}</h2>
                  <p className="mt-3 leading-relaxed text-muted">{labels.flowText}</p>
                  {labels.back && (
                    <button type="button" onClick={() => setPick(null)} className="btn btn-ghost btn-sm -ms-3 mt-3">
                      <ChevronLeft aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
                      {labels.back}
                    </button>
                  )}
                </div>
              ) : concept !== null && conceptText ? (
                <div key={`c${concept}`} className="scene-text" aria-live="polite">
                  <h2 id="scene-title" className="mt-2 font-mono text-2xl font-medium text-accent sm:text-3xl" dir="ltr">
                    {conceptName}
                  </h2>
                  <p className="mt-3 leading-relaxed text-muted">{conceptText}</p>
                  {labels.back && (
                    <button type="button" onClick={() => setPick(null)} className="btn btn-ghost btn-sm -ms-3 mt-3">
                      <ChevronLeft aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
                      {labels.back}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <h2 id="scene-title" className="font-display mt-2 text-2xl font-medium sm:text-3xl">
                    {current.title}
                  </h2>
                  <p key={stage} className="scene-text mt-3 leading-relaxed text-muted">
                    {current.text}
                  </p>
                  {(stage === 1 || stage === 2) && labels.conceptHint && <p className="mt-3 text-sm text-accent">{labels.conceptHint}</p>}
                </>
              )}
              {stage === 2 && !pick && (
                <div className="mt-4 flex gap-2 text-xs text-muted">
                  {([[1, labels.legendReact, "bg-accent"], [2, labels.legendJs, "bg-text"]] as const).map(([k, name, dot]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={only === k}
                      onClick={() => setOnly((o) => (o === k ? 0 : k))}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 transition-colors ${only === k ? "border-accent text-text" : "border-line hover:border-accent hover:text-text"}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${dot}`} />
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-6 flex items-center justify-between gap-4">
                <div className="flex gap-1.5" aria-hidden="true">
                  {Array.from({ length: count }, (_, k) => (
                    <span key={k} className={`h-1.5 rounded-full transition-all duration-300 ${k === stage ? "w-6 bg-accent" : "w-1.5 bg-line"}`} />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => go(-1)} aria-label={labels.prev} className="icon-btn">
                    <ChevronLeft aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
                  </button>
                  <button type="button" onClick={() => go(1)} aria-label={labels.next} className="icon-btn">
                    <ChevronRight aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
