/*
  Front page animation.
  The logo is one single SVG path. Every point of it is tied to one or two "bones" (WEIGHTS),
  so the monkey can really walk and still end up as your exact logo.

  1. the monkey walks in along the word BANORER with a yellow jhuli on its tail
  2. the jhuli opens and the featured products jump out
  3. the jhuli drops down and becomes the yellow "Click here to order" box
*/
const WEIGHTS = 'ma92ma92ma91ma90ma89ja97ja97ja94ja89ja82ja83ja85ja87ja90ja94ja96ja99jk99jk86jk52kj63kj93ka99lk65la99la99la99la99la99la99la99la99la99la99la99la99la99la99la99la99lk89lk55kl50kl64kl88kl99ka99ka99kj83jk60jk87jk99ja99ja75ga83ga84ga84ga85ga92ga97ga99ga99gh86gh55gh50hg99ha99ha99ha99hi94ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ia99ih98ih83hi50hi50hi67ha99ha99ha99ha99hg99gh98ga99ga99ga99ga89ga64ag71ab99ab99ab99ab99ab99ab99ab99ac98ac93ac82ac69ca57ca83ca98cd90dc50dc93de99de76ed73ef96fe88fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fa99fe88fe77fe63ed99de95dc58cd90ca99ca72ab99ab99ab99ab99ab99ba54ba99ba99ba99ba99ba99ba99ba99ba99ba99ba99ba99ba99ba99ba99ba99pa83ba99pa61pa70pa81pa89pa99pa99pa99pq70qa99qa99qr99qr75rq50rq73ra99ra99ra99ra99ra99ra99ra99ra99ra99ra99ra99rq89rq66qr84qa99qp85pq94pa99pa99pa99pa99pa99pa99pa98ma99ma99mn80na99on74on92oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99oa99on95no50no54na99kj86ma99ma99ma99ma92';
const JOINTS = {tail: [[161, 86], [125, 60], [95, 28], [63, 10]], A: [[197, 154], [195, 208], [148, 224]], B: [[245, 162], [249, 204], [240, 254]], C: [[305, 164], [299, 218], [309, 268]], D: [[329, 158], [371, 216], [443, 240]]};

const LEGS = [
  // name, first bone, phase in the logo pose, hip swing, knee bend, ankle, tip of the toes
  { key: 'A', bone: 6, phase: 0.62, hip: 23, knee: 34, foot: 26, tip: [165, 275] },
  { key: 'B', bone: 9, phase: 0.28, hip: 23, knee: 38, foot: 16, tip: [272, 290] },
  { key: 'C', bone: 12, phase: 0.3, hip: 22, knee: -36, foot: 14, tip: [332, 293] },
  { key: 'D', bone: 15, phase: 0.96, hip: 22, knee: -30, foot: 10, tip: [459, 261] },
];
const GROUND = 295; // top edge of the word BANORER
const STRIDE = 176; // how far one full step cycle carries the monkey
const HOOK = [35, 60]; // where the strap hangs on the curl of the tail
const RAD = Math.PI / 180;

const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const turn = (deg, [x, y]) => {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
};
const put = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const fract = (v) => v - Math.floor(v);

// Leg position over one step: slides back while the foot is down, swings forward while it is up.
const swing = (p) => (p < 0.6 ? -1 + (2 * p) / 0.6 : Math.cos(((p - 0.6) / 0.4) * Math.PI));
const lift = (p) => (p < 0.6 ? 0 : Math.sin(((p - 0.6) / 0.4) * Math.PI) ** 2);

export function createMonkey(path) {
  const n = path.getAttribute('d').match(/-?[\d.]+/g).map(Number);
  const points = [];
  for (let i = 0; i < n.length; i += 2) {
    const k = (i / 2) * 4;
    points.push([n[i], n[i + 1], WEIGHTS.charCodeAt(k) - 97, WEIGHTS.charCodeAt(k + 1) - 97, Number(WEIGHTS.slice(k + 2, k + 4)) / 99]);
  }
  const rest = path.getAttribute('d');
  const bones = new Array(18);

  function pose({ x = 0, y = 0, tilt = 0, head = 0, tail = [0, 0, 0, 0], step = 0 }) {
    bones[0] = mul([1, 0, 0, 1, x, y], turn(tilt, [250, 120]));
    bones[1] = mul(bones[0], turn(head, [315, 127]));
    let parent = bones[0];
    for (let i = 0; i < 4; i++) parent = bones[2 + i] = mul(parent, turn(tail[i], JOINTS.tail[i]));
    for (const leg of LEGS) {
      const p = fract(step + leg.phase), q = leg.phase;
      let hip = leg.hip * (swing(p) - swing(q)), knee = leg.knee * (lift(p) - lift(q));
      const foot = leg.foot * (lift(p) - lift(q)) - hip * 0.35;
      const j = JOINTS[leg.key], side = Math.sign(leg.knee);
      // bend the knee a little more whenever the foot would sink into the letters
      for (let tries = 0; tries < 5; tries++) {
        bones[leg.bone] = mul(bones[0], turn(hip, j[0]));
        bones[leg.bone + 1] = mul(bones[leg.bone], turn(knee, j[1]));
        bones[leg.bone + 2] = mul(bones[leg.bone + 1], turn(foot, j[2]));
        const deep = put(bones[leg.bone + 2], leg.tip[0], leg.tip[1])[1] - GROUND;
        if (deep < 0.5) break;
        knee += side * deep * 0.8;
        hip -= side * deep * 0.42;
      }
    }
    let d = '';
    for (let i = 0; i < points.length; i++) {
      const [px, py, a, b, w] = points[i];
      const A = bones[a], B = bones[b], v = 1 - w;
      const X = w * (A[0] * px + A[2] * py + A[4]) + v * (B[0] * px + B[2] * py + B[4]);
      const Y = w * (A[1] * px + A[3] * py + A[5]) + v * (B[1] * px + B[3] * py + B[5]);
      d += (i === 0 ? 'M' : i === 1 ? 'C' : ' ') + X.toFixed(1) + ' ' + Y.toFixed(1);
    }
    path.setAttribute('d', d + 'Z');
    return put(bones[5], HOOK[0], HOOK[1]);
  }
  return { pose, reset: () => path.setAttribute('d', rest) };
}

/* Plays the walk. Returns a promise that ends when the monkey stands still. */
export function walkIn({ path, bag, line, from, onStop }) {
  const monkey = createMonkey(path);
  const total = Math.min(2200, Math.max(1250, (from / 430) * 1000)) / 1000;
  const cruise = total * 0.62, speed = from / (cruise + (total - cruise) / 2);
  const tail = [0, 0, 0, 0], tailV = [0, 0, 0, 0];
  let angle = 16, spin = 0, last = null, t = 0, hook = null, hookV = 0, lastV = speed, stopped = false, raf = 0;

  const xAt = (s) => {
    if (s >= total) return 0;
    if (s <= cruise) return -from + speed * s;
    const r = total - s;
    return -(speed * r * r) / (2 * (total - cruise));
  };

  return new Promise((resolve) => {
    function tick(dt) {
      t += dt;
      const x = xAt(t), v = (x - xAt(Math.max(0, t - dt))) / dt || 0;
      const push = (v - lastV) / dt; lastV = v;
      const step = x / STRIDE, going = Math.min(1, v / speed + 0.0001);
      // the tail is a soft spring: it lags behind and whips forward when the monkey stops
      for (let i = 0; i < 4; i++) {
        const wave = Math.sin(step * Math.PI * 4 - i * 0.7) * (3.4 + i * 0.8) * going;
        const aim = wave + push * 0.0034 * (i + 1);
        tailV[i] += ((aim - tail[i]) * 170 - tailV[i] * 15) * dt;
        tail[i] += tailV[i] * dt;
      }
      const bob = -Math.abs(Math.sin(step * Math.PI * 2)) * 7 * going;
      const at = monkey.pose({
        x, y: bob, step, tail,
        tilt: Math.sin(step * Math.PI * 4 + 0.6) * 1.5 * going,
        head: Math.sin(step * Math.PI * 4 - 0.4) * 3.2 * going,
      });
      // the bag is a pendulum hanging from the tail
      if (bag) {
        const hv = hook ? (at[0] - hook) / dt : v, ha = hook ? (hv - hookV) / dt : 0;
        hook = at[0]; hookV = hv;
        const acc = -72 * Math.sin(angle * RAD) - (Math.max(-2600, Math.min(2600, ha)) / 130) * Math.cos(angle * RAD) * 0.55 - 1.9 * spin;
        spin += acc * dt; angle += (spin * dt) / RAD * 1;
        angle = Math.max(-46, Math.min(46, angle));
        bag.setAttribute('transform', `translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${angle.toFixed(1)})`);
      }
      if (line) line.style.opacity = t > total * 0.86 ? 0 : 1;
      if (!stopped && t >= total) { stopped = true; onStop?.(); resolve(); }
      return t < total + 1.5;
    }
    function frame(now) {
      if (last === null) last = now;
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      let alive = true;
      for (let left = dt; left > 0.0001 && alive; left -= 1 / 120) alive = tick(Math.min(left, 1 / 120));
      if (alive) raf = requestAnimationFrame(frame);
      else monkey.reset();
    }
    // exposed for tests: step the clock by hand
    walkIn.tick = tick;
    raf = requestAnimationFrame(frame);
    walkIn.stop = () => { cancelAnimationFrame(raf); monkey.reset(); bag?.remove(); if (line) line.style.opacity = 0; if (!stopped) { stopped = true; resolve(); } };
  });
}
