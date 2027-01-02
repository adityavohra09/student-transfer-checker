// Clorne home-page globe: dots for land, arcs from every listed country to one destination.
// Plain canvas 2D (no WebGL, no library). Scroll drives it: the globe turns and the arcs draw
// as the person scrolls through `track`. Nothing redraws while nothing moves.
//
// Usage:
//   import { mountGlobe } from './globe.js';
//   const stop = await mountGlobe({ canvas, track, origins: [{ name: 'India', lat: 19.1, lon: 72.9 }, ...],
//                                   dest: { name: 'Toronto', lat: 43.65, lon: -79.38 } });
//   stop(); // removes listeners

const R2D = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const ease = (x) => 1 - Math.pow(1 - x, 3);

// When each line starts and finishes, as shares of the scroll. They start up to 0.035 apart, or closer when there are
// many, so the last one is always finished by 1.
const FIRST = 0.04, DRAW = 0.45;
export function arcTimes(count) {
  const step = Math.min(0.035, (1 - FIRST - DRAW) / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, i) => [FIRST + i * step, FIRST + i * step + DRAW]);
}

function vec(lat, lon) {
  const a = lat * R2D, b = lon * R2D;
  return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
}
function slerp(p, q, t) {
  const d = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
  if (d < 1e-6) return p.slice();
  const s = Math.sin(d), a = Math.sin((1 - t) * d) / s, b = Math.sin(t * d) / s;
  return [p[0] * a + q[0] * b, p[1] * a + q[1] * b, p[2] * a + q[2] * b];
}
function arcPoints(from, to) {
  const p = vec(from.lat, from.lon), q = vec(to.lat, to.lon);
  const d = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
  const lift = Math.min(0.26, 0.05 + d * 0.075); // long arcs rise higher, capped so they stay in frame
  const pts = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72, v = slerp(p, q, t), h = 1 + lift * Math.sin(Math.PI * t);
    pts.push([v[0] * h, v[1] * h, v[2] * h]);
  }
  return pts;
}

export async function mountGlobe({
  canvas, track, origins, dest,
  dotsUrl = 'data/land-dots.json',
  colors = { dot: '#111111', arc: '#3D63FF', text: '#111111', body: 'rgba(17,17,17,0.06)', bg: '#FFFFFF' },
  views = { from: [24, 92], to: [36, -40] }, // [lat, lon] the globe faces at the start and at the end
  covered = () => false, // true when nobody can see the globe, so it finishes at once
  countAbove = () => false, // puts the count above the globe and its lines, instead of below
  label = (arrived, total) => `${arrived} of ${total} countries`,
}) {
  const raw = await (await fetch(dotsUrl)).json(); // [lat*10, lon*10, ...]
  const dots = [];
  for (let i = 0; i < raw.length; i += 2) dots.push(vec(raw[i] / 10, raw[i + 1] / 10));
  const sorted = [...origins].sort((a, b) => b.lon - a.lon); // east first, so arcs follow the turn
  const arcs = sorted.map((o) => arcPoints(o, dest));
  const times = arcTimes(arcs.length);
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const destPoint = vec(dest.lat, dest.lon), STOP = 11; // lines end this many pixels before the destination's dot
  let W = 0, H = 0, want = 0, shown = 0, raf = 0, last = 0, visible = true;

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };

  function draw() {
    if (!W || !H) return;
    const p = shown, above = countAbove(), cx = W / 2;
    // Room for the lines, which never rise above 1.26 of the globe, and for the count: above them, or under the globe.
    const R = Math.min(W * 0.42, above ? (H - 62) / 2.26 : (H - 84) / 2);
    const spare = (H - 62 - R * 2.26) / 2;
    const cy = above ? spare + 36 + R * 1.26 : Math.min(H / 2 + 4, H - 40 - R);
    const v = ease(seg(p, 0, 0.85));
    const lat = (views.from[0] + (views.to[0] - views.from[0]) * v) * R2D;
    const lon = (views.from[1] + (views.to[1] - views.from[1]) * v) * R2D;
    const sla = Math.sin(lat), cla = Math.cos(lat), cl = Math.cos(-lon), sl = Math.sin(-lon);
    const proj = (q) => {
      const x0 = q[0] * cl - q[1] * sl, y0 = q[0] * sl + q[1] * cl;
      return [cx + y0 * R, cy - (-x0 * sla + q[2] * cla) * R, x0 * cla + q[2] * sla]; // z > 0 faces us
    };
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = colors.body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colors.dot;
    const ds = R > 200 ? 2.2 : 1.8;
    for (const q of dots) {
      const s = proj(q); if (s[2] <= 0) continue;
      ctx.globalAlpha = 0.12 + 0.55 * s[2];
      ctx.fillRect(s[0] - ds / 2, s[1] - ds / 2, ds, ds);
    }
    ctx.globalAlpha = 1; ctx.lineCap = 'round';
    const d = proj(destPoint);
    let arrived = 0;
    arcs.forEach((pts, i) => {
      const drawn = ease(seg(p, ...times[i])); if (drawn <= 0) return;
      const t = drawn > 0.999 ? 1 : drawn; if (t === 1) arrived++; // the easing takes very long over the last bit
      const n = Math.max(2, Math.floor(pts.length * t)); let head = null, on = false;
      ctx.strokeStyle = colors.arc; ctx.globalAlpha = t >= 1 ? 0.6 : 1; ctx.lineWidth = R > 200 ? 2 : 1.6; ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const s = proj(pts[k]);
        if (s[2] < -0.12) { on = false; continue; }
        const near = Math.hypot(s[0] - d[0], s[1] - d[1]);
        if (near < STOP && k > pts.length / 2) { // the last piece only goes as far as the ring around the dot
          if (on && head) {
            const from = Math.hypot(head[0] - d[0], head[1] - d[1]), part = (from - STOP) / (from - near);
            head = [head[0] + (s[0] - head[0]) * part, head[1] + (s[1] - head[1]) * part];
            ctx.lineTo(head[0], head[1]);
          }
          break;
        }
        if (!on) { ctx.moveTo(s[0], s[1]); on = true; } else ctx.lineTo(s[0], s[1]);
        head = s;
      }
      ctx.stroke(); ctx.globalAlpha = 1;
      const o = proj(pts[0]);
      if (o[2] > 0) { ctx.fillStyle = colors.arc; ctx.beginPath(); ctx.arc(o[0], o[1], 2.8, 0, Math.PI * 2); ctx.fill(); }
      if (head && t < 1) { ctx.fillStyle = colors.text; ctx.beginPath(); ctx.arc(head[0], head[1], 3, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.font = '600 15px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
    if (d[2] > 0) {
      ctx.fillStyle = colors.arc; ctx.beginPath(); ctx.arc(d[0], d[1], 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = colors.bg; ctx.lineWidth = 2.5; ctx.stroke();
      // Drawn last, on the left because the lines arrive from the right, with a halo so the map never runs through it.
      ctx.globalAlpha = seg(p, 0.4, 0.55); ctx.textAlign = 'right'; ctx.lineJoin = 'round'; ctx.lineWidth = 4;
      ctx.strokeText(dest.name, d[0] - 12, d[1] + 5);
      ctx.fillStyle = colors.text; ctx.fillText(dest.name, d[0] - 12, d[1] + 5); ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'center';
    ctx.globalAlpha = seg(p, 0.02, 0.12); ctx.fillStyle = colors.text;
    ctx.fillText(label(arrived, arcs.length), cx, above ? spare + 27 : cy + R + 28); ctx.globalAlpha = 1;
  }

  // Progress = how far the person has scrolled through `track` (0 at its top, 1 when its end reaches the bottom).
  const onScroll = () => {
    const r = track.getBoundingClientRect(), span = r.height - innerHeight;
    const next = span > 0 ? clamp(-r.top / span, 0, 1) : 1;
    if (next === want) return; // nothing moved
    want = next;
    kick();
  };
  function kick() {
    if (reduce.matches || !visible) { shown = want; draw(); return; }
    if (raf) return;
    const tick = (t) => {
      raf = 0;
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      // Going down, it eases after the scroll for about a second. Going back up, the lines rewind with the finger. No overshoot.
      const speed = want > shown ? 3 : 8;
      shown += (want - shown) * (1 - Math.exp(-speed * dt));
      if (Math.abs(want - shown) < 0.0005 || covered()) shown = want;
      draw();
      if (shown !== want) raf = requestAnimationFrame(tick); else last = 0;
    };
    raf = requestAnimationFrame(tick);
  }
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
  const ro = new ResizeObserver(size);
  io.observe(canvas); ro.observe(canvas);
  addEventListener('scroll', onScroll, { passive: true });
  const onReduce = () => { shown = want; draw(); };
  reduce.addEventListener('change', onReduce);
  size(); onScroll(); shown = want; draw();

  return () => {
    cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    removeEventListener('scroll', onScroll); reduce.removeEventListener('change', onReduce);
  };
}

// Where each country's arc starts (its largest city or capital), keyed by the currency `code` used in corridors.js.
// Add a line when a country is added to corridors.js.
export const ORIGIN_POINTS = {
  INR: { name: 'India', lat: 19.1, lon: 72.9 }, CNY: { name: 'China', lat: 31.2, lon: 121.5 }, PHP: { name: 'Philippines', lat: 14.6, lon: 121.0 },
  EUR: { name: 'France', lat: 48.9, lon: 2.35 }, NPR: { name: 'Nepal', lat: 27.7, lon: 85.3 }, VND: { name: 'Vietnam', lat: 21.0, lon: 105.8 },
  USD: { name: 'United States', lat: 40.7, lon: -74.0 }, KRW: { name: 'South Korea', lat: 37.6, lon: 127.0 }, GHS: { name: 'Ghana', lat: 5.6, lon: -0.2 },
  HKD: { name: 'Hong Kong', lat: 22.3, lon: 114.2 }, AED: { name: 'UAE', lat: 25.2, lon: 55.3 }, KES: { name: 'Kenya', lat: -1.3, lon: 36.8 },
  NGN: { name: 'Nigeria', lat: 6.5, lon: 3.4 }, PKR: { name: 'Pakistan', lat: 24.9, lon: 67.0 }, BDT: { name: 'Bangladesh', lat: 23.8, lon: 90.4 },
  BRL: { name: 'Brazil', lat: -23.5, lon: -46.6 }, MXN: { name: 'Mexico', lat: 19.4, lon: -99.1 }, COP: { name: 'Colombia', lat: 4.7, lon: -74.1 },
  MAD: { name: 'Morocco', lat: 33.6, lon: -7.6 }, DZD: { name: 'Algeria', lat: 36.8, lon: 3.1 }, UAH: { name: 'Ukraine', lat: 50.45, lon: 30.5 },
  XAF: { name: 'Cameroon', lat: 3.85, lon: 11.5 },
};
export const DESTINATIONS = { CAD: { name: 'Toronto', lat: 43.65, lon: -79.38 }, USD: { name: 'New York', lat: 40.71, lon: -74.0 } };
