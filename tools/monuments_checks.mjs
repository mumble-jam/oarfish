// Checks of the landmarks (game/landmarks.js: the domed temple on the 1st band, the coiled ancestor on the 2nd, the spiral colonnade on the 4th), in the
// game's page. Alone (under the lock): `node tools/monuments_check.mjs [parts]`. What they keep clear of over many worlds, the way from the start to the
// rift, the garden, the hunters, the currents and the cost of laying them, is tools/landmarks_fn.mjs (Node).
//   monumentsChecks(ev, check, only)   ev runs a function in the page; check(name, ok, detail) reports one; only: a list of parts, or null for all
// Parts: exist (each in its band in ten worlds, drawn), solid (what stands holds the fish's head out, the temple's ring, dome and seats too), ancestor
// (a fish of 26 segments through the gap in the coil), colonnade (from the mouth to the heart, takes the shell there, turns and comes back out), temple
// (in through the break in the dome, down to the dais, out between two columns), shaft (switched off: no light drawn, the break still open), bench
// (the three Workbench buttons).
export async function monumentsChecks(ev, check, only = null) {
  const want = (k) => !only || only.includes(k);
  let s;
  // every part starts in world 4242 on the landmark's band with nothing hunting, a fish of 26 segments, nothing hurting it
  const setup = `(band) => { const g = window.__game; g.startRun(4242); g.run.hush = 0; g.enterFloor(band, false); g.run.safe = 0;
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group || b.actor?.object)?.visible !== undefined && ((b.mesh || b.group || b.actor.object).visible = false); }
    for (const h of g.foes.hooks || []) h.y0 += 500;
    g.run.segs = 26; g.run.debt.whole = 26; g.run.longest = 26; g.buildFish(26); g.sim(0.05, window.T.none()); return g.world.landmark; }`;
  // the swim: the head steered through `pts` ([x, y, z]) in order at a plain swim, each counted reached within `near`; every joint of the body checked
  // each step against everything solid (a joint the world would push more than 0.12 m is in the stone)
  const swim = `(pts, near = 1.3, secs = 70) => { const g = window.__game, T = window.T, W = g.world, out = { reached: 0, clip: 0, worst: 0, stuck: 0, path: [] }; let i = 0, last = null, still = 0, t = 0;
    const q = new g.THREE.Vector3();
    for (; t < secs && i < pts.length; t += 0.1) { g.run.safe = 0; const [x, y, z] = pts[i], dx = x - g.rig.pos.x, dy = y - g.rig.pos.y, dz = z - g.rig.pos.z, d = Math.hypot(dx, dz);
      if (Math.hypot(d, dy) < near) { i++; out.reached = i; continue; }
      g.sim(0.1, { ...T.none(), dir: { x: dx / (d || 1), y: 0, z: dz / (d || 1) }, vertical: Math.max(-1, Math.min(1, dy * 1.2)) });
      for (const j of g.rig.joints.slice(1)) { q.copy(j); W.pushOut(q, 0.05); const m = q.distanceTo(j); if (m > 0.12) out.clip++; out.worst = Math.max(out.worst, m); }
      if (last && g.rig.pos.distanceTo(last) < 0.03) still++; else still = 0; out.stuck = Math.max(out.stuck, still); last = g.rig.pos.clone();
      if (Math.round(t * 10) % 20 === 0) out.path.push([+g.rig.pos.x.toFixed(1), +g.rig.pos.y.toFixed(1), +g.rig.pos.z.toFixed(1)]); }
    out.of = pts.length; out.t = +t.toFixed(1); out.length = +g.rig.length.toFixed(2); return out; }`;
  if (want('exist')) {
    s = await ev(() => { const g = window.__game, out = []; for (const [band, kind] of [[0, 'temple'], [1, 'ancestor'], [3, 'colonnade']]) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 4242]) { g.startRun(seed); g.run.hush = 0; g.enterFloor(band, false);
      const L = g.world.landmark, drawn = []; g.scene.traverse((o) => { if (o.isInstancedMesh && o.geometry.userData.piece && o.count > 0) drawn.push(o.geometry.userData.piece); });
      out.push({ band, seed, kind: L?.kind, ok: !!(L && L.made && L.kind === kind && drawn.length >= (kind === 'colonnade' ? 5 : 1)), eased: L?.eased, drawn: drawn.length }); }
      for (const band of [2, 4]) { g.startRun(4242); g.enterFloor(band, false); out.push({ band, none: !g.world.landmark }); } return out; });
    check('each landmark stands in its band in ten worlds, drawn (the temple in the 1st, the coiled ancestor in the 2nd, the colonnade in the 4th as five instanced pieces), and the 3rd and 5th bands have none',
      s.filter((r) => r.kind).every((r) => r.ok) && s.filter((r) => 'none' in r).every((r) => r.none), JSON.stringify(s.filter((r) => !r.ok && !r.none)));
  }
  if (want('solid')) {
    s = await ev(async ({ setup }) => { const g = window.__game, out = {}, V = g.THREE.Vector3, TK = (await import('/game/landmarks.js')).LANDMARKS.temple.K; eval(setup); // (TK: the temple's numbers; it was grown in Dec)
      for (const [band, kind] of [[0, 'temple'], [1, 'ancestor'], [3, 'colonnade']]) { const L = eval(setup)(band), W = g.world, r = { solids: 0, held: 0 };
        for (const c of L.made.solids) { const p = new V(c.x + 0.05, c.top !== undefined ? Math.min(c.top - 0.6, W.height(c.x, c.z) + 2) : c.y, c.z); if ((c.top !== undefined && c.top - W.height(c.x, c.z) < 1) || c.r >= 3) continue; /* (the podium's steps and the dais: below) */ r.solids++; const p0 = p.clone(); W.pushOut(p, 0.42); if (p.distanceTo(p0) > 0.3) r.held++; else (r.not ||= []).push([c.r, c.top ?? null, c.y ?? null, +p.distanceTo(p0).toFixed(2)]); }
        if (kind === 'temple') { const K = L, a = L.yaw + 1.4; // the ring wall, the dome and a seat, at an azimuth away from the break
          const at = (rr, y) => new V(L.x + Math.sin(a) * rr, y, L.z + Math.cos(a) * rr), push = (p) => { const p0 = p.clone(); W.pushOut(p, 0.42); return +p.distanceTo(p0).toFixed(2); };
          const k = TK.ring / 12.6, D = TK.dome, top = Math.max(...TK.tiers.map((t) => t[2])); // (k: how much the temple was grown)
          r.wall = push(at(TK.ring, L.bandY + TK.band / 2)); r.dome = push(at(D.r - D.thick / 2, L.baseY + 1.0)); r.seat = push(at(8.9 * k, L.floorY + 1.0)); r.under = push(at(9 * k, L.floorY + top + 2.5)); r.podium = push(at(TK.podium[0][0] - 1.2, L.floorY - 0.6)); r.dais = push(new V(L.x + 1, L.floorY + 0.3, L.z)); void K;
          const b = L.breach, hb = new V(L.x + b.nx * TK.ring, b.y + 1.3, L.z + b.nz * TK.ring); r.breach = push(hb); }
        out[kind] = r; } return out; }, { setup });
    check('the landmarks are solid: a head put in any of their columns, the tower, the coil, the lintels and beams, the podium, its steps and the dais is pushed out; the temple\'s ring wall, its dome and its seats hold the head out, and the water under the dome and in the break does not',
      ['temple', 'ancestor', 'colonnade'].every((k) => s[k].solids > 10 && s[k].held === s[k].solids) && s.temple.wall > 0.3 && s.temple.dome > 0.3 && s.temple.seat > 0.3 && s.temple.under === 0 && s.temple.breach === 0 && s.temple.podium > 0.3 && s.temple.dais > 0.3, JSON.stringify(s));
  }
  if (want('ancestor')) {
    s = await ev(({ setup, swim }) => { const g = window.__game, C = window.__currents, was = C?.switch.on; if (C) C.switch.on = false; const L = eval(setup)(1), G = L.gap, pts = []; // (the currents off: this is the stone's part; that no water runs in the gap is landmarks_fn.mjs's, and a weak current may run by the way out past it)
      for (let d = -14; d <= 14; d += 2) pts.push([G.x + G.tx * d, G.y, G.z + G.tz * d]);
      g.rig.reset(new g.THREE.Vector3(G.x - G.tx * 20, G.y, G.z - G.tz * 20), Math.atan2(G.tx, G.tz)); g.snap(); const r = eval(swim)(pts);
      r.gapY = +G.y.toFixed(1); r.ceiling = g.world.ceiling; if (C) C.switch.on = was; return r; }, { setup, swim });
    check('a fish of 26 segments swims through the gap in the coiled ancestor\'s coil, along the way the gap opens, at its height: every point of the way reached, nothing of the body in the stone',
      s.reached === s.of && s.clip === 0 && s.length > 7, JSON.stringify(s));
  }
  if (want('colonnade')) {
    s = await ev(({ setup, swim }) => { const g = window.__game; const L = eval(setup)(3), W = g.world, pts = [], up = (x, z, h = 2.2) => [x, W.height(x, z) + h, z];
      const m = L.mouth; for (const d of [8, 4]) pts.push(up(m.x - m.dx * d, m.z - m.dz * d));
      for (let u = 0; u <= 1.0001; u += 0.025) { const p = L.mid(u); pts.push(up(p.x, p.z)); }
      const inn = pts.length; pts.push(up(L.shell.x, L.shell.z, 1.6)); // the shell at the heart
      for (let u = 1; u >= -0.0001; u -= 0.025) { const p = L.mid(u); pts.push(up(p.x, p.z)); }
      pts.push(up(m.x - m.dx * 6, m.z - m.dz * 6));
      const it = g.field.items[L.shell.i], before = it.taken;
      g.rig.reset(new g.THREE.Vector3(...up(m.x - m.dx * 12, m.z - m.dz * 12)), Math.atan2(m.dx, m.dz)); g.snap(); const r = eval(swim)(pts, 1.3, 140);
      r.inn = inn; r.shellAtHeart = +Math.hypot(it.x - L.x, it.z - L.z).toFixed(2); r.taken = !before && it.taken; r.half = +L.mid(1).half.toFixed(2); return r; }, { setup, swim });
    check('a fish of 26 segments swims the colonnade\'s corridor from the mouth to the heart, takes the shell lying there, turns and swims back out of the mouth: every point reached, nothing of the body in the stone',
      s.reached === s.of && s.clip === 0 && s.taken && s.shellAtHeart < 3.5, JSON.stringify({ ...s, path: undefined }));
  }
  if (want('temple')) {
    s = await ev(async ({ setup, swim }) => { const g = window.__game, TK = (await import('/game/landmarks.js')).LANDMARKS.temple.K, k = TK.ring / 12.6, top = Math.max(...TK.tiers.map((t) => t[2])); // (k: how much the temple was grown, Dec)
      const L = eval(setup)(0), b = L.breach, pts = [], at = (r, y, a = null) => { const ax = a === null ? b.nx : Math.sin(a), az = a === null ? b.nz : Math.cos(a); return [L.x + ax * r, y, L.z + az * r]; };
      const yIn = Math.min(b.y + 1.5, g.world.ceiling - 2.2);
      for (const r of [22, 18, 15, 13.5, 12, 10, 7]) pts.push(at(r * k, yIn)); pts.push(at(3 * k, L.floorY + 5.2 * Math.sqrt(k))); // in through the break, over the seats, above the dais
      const a = L.yaw + Math.PI + (Math.PI * 2 / 18) * 0.5; for (const r of [6, 9, 11.5, 12.6, 14, 17, 21]) pts.push(at(r * k, L.floorY + top + 1.6, a)); // out between two columns, over the seats
      g.rig.reset(new g.THREE.Vector3(...at(26 * k, yIn)), Math.atan2(-b.nx, -b.nz)); g.snap(); const r = eval(swim)(pts, 1.4, 160); r.yIn = +yIn.toFixed(1); r.breachY = +b.y.toFixed(1); r.floorY = +L.floorY.toFixed(1); return r; }, { setup, swim });
    check('a fish of 26 segments swims into the domed temple through the break in its dome, down over the seats to above the dais, and out between two of its columns: every point reached, nothing of the body in the stone',
      s.reached === s.of && s.clip === 0, JSON.stringify({ ...s, path: undefined }));
  }
  if (want('shaft')) { // the temple's shaft of light is switched off (LANDMARKS.shaft.on, the owner, 1 Dec): no light drawn, the break as it was, a way in
    s = await ev(async ({ setup }) => { const g = window.__game, L = eval(setup)(0), W = g.world, V = g.THREE.Vector3, cam = new g.THREE.PerspectiveCamera(), focus = new g.THREE.Vector3(), out = { flag: (await import('/game/landmarks.js')).LANDMARKS.shaft.on };
      out.info = !!L.shaft; out.lit = 0; // nothing of it is made: no info, and no additive mesh anywhere within the temple's reach, from a camera coming in from 90 m to its middle
      const a = L.yaw + 0.7, seen = {};
      for (let d = 90; d >= -30; d -= 5) { cam.position.set(L.x + Math.sin(a) * d, L.floorY + 6, L.z + Math.cos(a) * d); focus.copy(cam.position); W.update(0, focus, focus, cam, null);
        g.scene.traverse((o) => { if (!o.isMesh || !o.visible || o.material?.blending !== g.THREE.AdditiveBlending) return; const p = o.getWorldPosition(new V()); const dx = W.wrap(p.x - L.x), dz = W.wrap(p.z - L.z); if (Math.hypot(dx, dz) < 20) (seen[o.uuid] ||= []).push(p); }); }
      // a light that belongs to the temple stays where the temple is while the camera moves (the band's own sun shafts go with the camera, and are not it)
      for (const [id, ps] of Object.entries(seen)) if (ps.length > 1 && ps.every((p) => p.distanceTo(ps[0]) < 0.01) && g.scene.getObjectByProperty("uuid", id)?.geometry?.type !== "PlaneGeometry") { /* (the band's sun shafts are flat quads standing all over it, the temple's was a shaft of its own) */ out.lit++; const o = g.scene.getObjectByProperty("uuid", id); (out.what ||= []).push([o?.name, o?.parent?.name, o?.geometry?.type, o?.geometry?.attributes?.position?.count, +Math.hypot(W.wrap(ps[0].x - L.x), W.wrap(ps[0].z - L.z)).toFixed(1), +ps[0].y.toFixed(1)]); } out.moving = Object.keys(seen).length - out.lit;
      // the break: the water in it holds nothing out (the dome is open there), at three heights through it
      const b = L.breach, push = (p) => { const p0 = p.clone(); W.pushOut(p, 0.42); return +p.distanceTo(p0).toFixed(2); };
      const TK = (await import('/game/landmarks.js')).LANDMARKS.temple.K, rd = TK.dome.r - TK.dome.thick / 2; // (the temple's numbers: grown in Dec)
      out.breach = [0.6, 1.3, 2.2].map((h) => push(new V(L.x + b.nx * TK.ring, b.y + h, L.z + b.nz * TK.ring)));
      out.dome = push(new V(L.x + Math.sin(L.yaw + 1.4) * rd, L.baseY + 1.0, L.z + Math.cos(L.yaw + 1.4) * rd)); // and the dome away from it still holds
      return out; }, { setup });
    check('the temple\'s shaft of light is switched off: nothing of it made (no shaft on the landmark, no additive light standing within 20 m of the temple from 90 m out to its middle: the band\'s own sun shafts, which go with the camera or are flat quads standing all over the band, are not counted); the break in the dome is still open water (a way in) and the dome away from it still holds',
      s.flag === false && !s.info && s.lit === 0 && s.breach.every((m) => m === 0) && s.dome > 0.3, JSON.stringify(s));
  }
  if (want('bench')) {
    s = await ev(() => { const g = window.__game, out = {}; g.startRun(4242); g.run.hush = 0; g.sim(0.05);
      for (const [id, band] of [['dev-lm-temple', 0], ['dev-lm-ancestor', 1], ['dev-lm-colonnade', 3]]) { const b = document.getElementById(id); window.__leaf?.show?.('work'); b.click(); g.sim(0.2);
        const L = g.world.landmark; out[id] = { band: g.run.floor === band, d: L ? +Math.hypot(g.rig.pos.x - L.x, g.rig.pos.z - L.z).toFixed(1) : null, far: L ? (L.kind === 'temple' ? L.ring + 22 : 30) : 0, out: L && L.kind === 'temple' ? +(Math.hypot(g.rig.pos.x - L.x, g.rig.pos.z - L.z) - L.ring).toFixed(1) : null, text: b.textContent }; } return out; });
    check('the Workbench\'s three buttons (Go to the domed temple, the coiled ancestor, the spiral colonnade) take the fish to that landmark\'s band and put it before the way in',
      Object.values(s).every((r) => r.band && r.d !== null && r.d < r.far && (r.out === null || r.out > 10)), JSON.stringify(s)); // (the temple, grown in Dec: well outside its ring, 15 m, and before its break)
  }
}
