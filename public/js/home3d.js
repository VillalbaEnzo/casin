// Décor de l'accueil : une roulette qui tourne, des piles de jetons et une pluie de cartes au ralenti.
import * as T from '../vendor/three.js';
const NUM = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

/** Lumières de studio pour les reflets du laiton, sans image à charger. */
function studio(renderer) {
  const s = new T.Scene(), box = (x, y, z, w, h, c, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new T.Color('#12060a'); box(0, 8, 0, 9, 9, '#ffe2b0', 5); box(-9, 3, 3, 3, 8, '#ffb25a', 4); box(9, 2, -2, 3, 8, '#ff5f45', 2.5); box(0, 1, 10, 12, 1.2, '#fff2d8', 3);
  const p = new T.PMREMGenerator(renderer), env = p.fromScene(s, 0.03).texture; p.dispose(); return env;
}
function wheel(gold) {
  const g = new T.Group(), wood = new T.MeshPhysicalMaterial({ color: '#4a1a10', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 });
  const rim = new T.Mesh(new T.LatheGeometry([[2.95, 0], [3.9, 0.05], [4.05, 0.3], [4, 0.62], [3.8, 0.72], [3.6, 0.6], [3.05, 0.22]].map(p => new T.Vector2(...p)), 96), wood); rim.material.side = T.DoubleSide; g.add(rim);
  const ring = (r, y, t) => { const m = new T.Mesh(new T.TorusGeometry(r, t, 12, 120), gold); m.rotation.x = Math.PI / 2; m.position.y = y; return m; };
  g.add(ring(3.82, 0.72, 0.05));
  const spin = new T.Group(); g.add(spin);
  const face = paint(2048, 2048, (c, w) => {
    const R = w / 2, a = TAU / 37; c.translate(R, R);
    NUM.forEach((n, i) => {
      c.save(); c.rotate(i * a); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -a / 2, a / 2); c.closePath(); c.fillStyle = !n ? '#0f7a45' : i % 2 ? '#b3190f' : '#120d0f'; c.fill();
      c.strokeStyle = '#d8ab55'; c.lineWidth = 5; c.stroke(); c.translate(R * 0.89, 0); c.rotate(Math.PI / 2); c.fillStyle = '#fff6df'; c.font = '700 92px Rokkitt, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 0, 0); c.restore();
    });
    c.beginPath(); c.arc(0, 0, R * 0.56, 0, TAU); c.fillStyle = '#4a1a10'; c.fill();
  });
  const disc = new T.Mesh(new T.CircleGeometry(3.05, 128), new T.MeshPhysicalMaterial({ map: face, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.2; spin.add(disc, ring(3.05, 0.22, 0.04), ring(2.36, 0.23, 0.03), ring(1.7, 0.23, 0.04));
  const wall = new T.InstancedMesh(new T.BoxGeometry(0.62, 0.12, 0.025), gold, 37), o = new T.Object3D(); NUM.forEach((_, i) => { const a = (i + 0.5) * TAU / 37; o.position.set(Math.cos(a) * 2.03, 0.26, Math.sin(a) * 2.03); o.rotation.y = -a; o.updateMatrix(); wall.setMatrixAt(i, o.matrix); }); spin.add(wall);
  const hub = new T.Mesh(new T.LatheGeometry([[1.7, 0.2], [1.1, 0.42], [0.42, 0.55], [0.3, 0.85], [0.2, 1.05], [0.32, 1.2], [0.2, 1.38], [0, 1.44]].map(p => new T.Vector2(...p)), 64), gold); spin.add(hub);
  for (let i = 0; i < 4; i++) { const arm = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 0.95, 16), gold), a = i * TAU / 4; arm.position.set(Math.cos(a) * 0.55, 1.03, Math.sin(a) * 0.55); arm.rotation.set(0, -a, Math.PI / 2, 'YXZ'); const knob = new T.Mesh(new T.SphereGeometry(0.11, 24, 16), gold); knob.position.set(Math.cos(a) * 1.05, 1.03, Math.sin(a) * 1.05); spin.add(arm, knob); }
  const ball = new T.Mesh(new T.SphereGeometry(0.11, 24, 16), new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.12, clearcoat: 1 })); g.add(ball);
  return { g, spin, ball };
}
const COLORS = ['#c8321f', '#1f8a55', '#17181c', '#6b3fa0', '#d9a441'];
function chipKit() {
  const geo = new T.CylinderGeometry(0.5, 0.5, 0.11, 48);
  return COLORS.map(col => {
    const top = paint(256, 256, (c, w) => { const R = w / 2; c.translate(R, R); c.fillStyle = col; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.fillStyle = '#f6efdc'; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); c.fillRect(-22, -R, 44, 34); c.restore(); } c.strokeStyle = '#f6efdc'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, R * 0.62, 0, TAU); c.stroke(); c.fillStyle = '#f6efdc'; c.font = '110px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('♠\uFE0E', 0, 6); });
    const side = paint(512, 16, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = '#f6efdc'; for (let i = 0; i < 6; i++) c.fillRect(i * w / 6 + 24, 0, 36, h); });
    const m = map => new T.MeshPhysicalMaterial({ map, roughness: 0.45, clearcoat: 0.4 }); return { geo, mats: [m(side), m(top), m(top)] };
  });
}
function cardMesh(r, s) {
  const red = s === 1 || s === 2, ch = '♠♥♦♣'[s] + '\uFE0E', w = 1, h = 1.4, k = 0.08, sh = new T.Shape(); sh.moveTo(k, 0); sh.lineTo(w - k, 0); sh.quadraticCurveTo(w, 0, w, k); sh.lineTo(w, h - k); sh.quadraticCurveTo(w, h, w - k, h); sh.lineTo(k, h); sh.quadraticCurveTo(0, h, 0, h - k); sh.lineTo(0, k); sh.quadraticCurveTo(0, 0, k, 0);
  const geo = new T.ShapeGeometry(sh, 6), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / h); geo.translate(-w / 2, -h / 2, 0);
  const front = paint(320, 448, (c, W, H) => { c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, W, H); c.fillStyle = red ? '#c8321f' : '#17181c'; c.textAlign = 'center'; const corner = () => { c.font = '700 84px Rokkitt, Georgia, serif'; c.fillText(r, 48, 78); c.font = '56px serif'; c.fillText(ch, 48, 134); }; corner(); c.save(); c.translate(W, H); c.rotate(Math.PI); corner(); c.restore(); c.font = '190px serif'; c.fillText(ch, W / 2, H / 2 + 66); });
  const rear = paint(320, 448, (c, W, H) => { c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, W, H); c.fillStyle = '#7d1420'; c.fillRect(20, 20, W - 40, H - 40); c.save(); c.beginPath(); c.rect(20, 20, W - 40, H - 40); c.clip(); c.strokeStyle = '#d8ab55'; c.lineWidth = 3; for (let i = -H; i < W + H; i += 28) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.moveTo(i, H); c.lineTo(i + H, 0); c.stroke(); } c.restore(); });
  const g = new T.Group(), a = new T.Mesh(geo, new T.MeshStandardMaterial({ map: front, roughness: 0.55 })), bg = geo.clone(), b = new T.Mesh(bg, new T.MeshStandardMaterial({ map: rear, roughness: 0.55 })); b.rotation.y = Math.PI; b.position.z = -0.006; g.add(a, b); return g;
}

/** Monte la scène dans `box`. Renvoie { stop }, ou lève une erreur si WebGL manque. */
export async function scene3d(box, { still = false } = {}) {
  await Promise.all([document.fonts.load('700 90px Rokkitt')]).catch(() => {});
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; box.append(renderer.domElement);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 0.1, 80); S.environment = studio(renderer); S.environmentIntensity = 0.55; S.fog = new T.Fog('#14070b', 13, 27);
  const gold = new T.MeshStandardMaterial({ color: '#e0ab4c', metalness: 1, roughness: 0.22 });
  const table = new T.Mesh(new T.CircleGeometry(26, 64), new T.MeshStandardMaterial({ roughness: 0.95, map: paint(512, 512, (c, w) => { c.fillStyle = '#0c4a33'; c.fillRect(0, 0, w, w); for (let i = 0; i < 26000; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.07)'; c.fillRect(Math.random() * w, Math.random() * w, 1.5, 1.5); } }) })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; S.add(table);
  const W = wheel(gold); W.g.position.set(0, 0, -1.2); S.add(W.g);
  const kit = chipKit(), chip = i => new T.Mesh(kit[i % kit.length].geo, kit[i % kit.length].mats);
  for (const [x, z, n, c] of [[-5, 1.4, 11, 0], [-6.1, 0.9, 7, 3], [-5.5, 2.5, 5, 4], [5.1, 1.5, 9, 2], [6.2, 1, 13, 4], [5.7, 2.6, 4, 1], [-7.2, 1.9, 4, 1], [7.3, 2.1, 6, 0]]) for (let i = 0; i < n; i++) { const m = chip(c); m.position.set(x + rnd(-0.03, 0.03), 0.055 + i * 0.112, z + rnd(-0.03, 0.03)); m.rotation.y = rnd(0, TAU); S.add(m); }
  const lay = (m, x, z, r, y) => { m.rotation.set(-Math.PI / 2, 0, r); m.position.set(x, y, z); m.scale.setScalar(1.15); S.add(m); }; lay(cardMesh('A', 0), -3.3, 3.5, 0.28, 0.02); lay(cardMesh('R', 1), -2.5, 3.55, 0.02, 0.035);
  const flying = Array.from({ length: 13 }, (_, i) => { const m = i % 2 ? chip(i) : cardMesh(['A', 'R', 'D', 'V', '10', '7'][i % 6], i % 4); m.scale.setScalar(i % 2 ? 0.75 : 0.7); const f = { m, x: (i % 2 ? 1 : -1) * rnd(3.2, 9), z: rnd(-7, 1), y: rnd(1, 10), v: rnd(0.25, 0.6), r: [rnd(-0.7, 0.7), rnd(-0.7, 0.7), rnd(-0.4, 0.4)] }; m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); S.add(m); return f; });
  S.traverse(o => { if (o.isMesh && o !== table) o.castShadow = o.receiveShadow = true; });
  const dust = new T.BufferGeometry(), N = 260, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-11, 11); pos[i * 3 + 1] = rnd(0, 9); pos[i * 3 + 2] = rnd(-9, 6); } dust.setAttribute('position', new T.BufferAttribute(pos, 3));
  const glow = paint(64, 64, c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,225,150,1)'); r.addColorStop(0.3, 'rgba(255,190,90,.5)'); r.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
  S.add(new T.Points(dust, new T.PointsMaterial({ map: glow, size: 0.13, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
  const key = new T.SpotLight('#ffe0a8', 420, 40, 0.62, 0.7); key.position.set(2.5, 13, 5); key.target = W.g; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; S.add(key);
  const red = new T.PointLight('#ff4a2e', 60, 18), amber = new T.PointLight('#ffab45', 60, 18); red.position.set(-8, 3.5, 2); amber.position.set(8, 3.5, 2); S.add(red, amber);

  let mx = 0, my = 0, cx = 0, cy = 0, raf = 0, last = performance.now(), t = 0;
  const point = e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; };
  const fit = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 58 : 38; cam.updateProjectionMatrix(); draw(0); };
  function draw(dt) {
    t += dt; cx += (mx - cx) * Math.min(1, dt * 2.5); cy += (my - cy) * Math.min(1, dt * 2.5);
    cam.position.set(cx * 1.5 + Math.sin(t * 0.12) * 0.5, 6.4 - cy * 0.7, 11.2); cam.lookAt(cx * 0.3, 1.15, 0);
    W.spin.rotation.y = t * 0.32; const a = -t * 1.15, r = 3.42 + Math.sin(t * 0.5) * 0.05; W.ball.position.set(Math.cos(a) * r, 0.55 + Math.abs(Math.sin(t * 3)) * 0.015, Math.sin(a) * r);
    for (const f of flying) { f.y -= f.v * dt; if (f.y < -0.6) f.y = rnd(8.5, 11); f.m.position.set(f.x + Math.sin(t * 0.4 + f.z) * 0.3, f.y, f.z); f.m.rotation.x += f.r[0] * dt; f.m.rotation.y += f.r[1] * dt; f.m.rotation.z += f.r[2] * dt; }
    for (let i = 0; i < N; i++) { pos[i * 3 + 1] += dt * 0.12; if (pos[i * 3 + 1] > 9) pos[i * 3 + 1] = 0; } dust.attributes.position.needsUpdate = true;
    red.intensity = 55 + Math.sin(t * 1.7) * 18; amber.intensity = 55 + Math.cos(t * 1.3) * 18; renderer.render(S, cam);
  }
  const loop = now => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; draw(dt); };
  const ro = new ResizeObserver(fit); ro.observe(box); fit();
  if (!still) { addEventListener('pointermove', point, { passive: true }); raf = requestAnimationFrame(loop); }
  return { stop() { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', point); S.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); S.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); } };
}
