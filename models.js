// All 3D characters, built from simple shapes. Each rigid part is merged into one coloured mesh plus an ink outline.
// Models stand at y=0 and face +z.
window.makeModels = function (THREE, mergeGeometries, RoundedBoxGeometry) {
  const G = {
    S: new THREE.SphereGeometry(1, 20, 14), s: new THREE.SphereGeometry(1, 10, 7), m: new THREE.SphereGeometry(1, 14, 9),
    C: new THREE.CylinderGeometry(1, 1, 1, 18), K: new THREE.ConeGeometry(1, 1, 16),
    CUP: new THREE.CylinderGeometry(1, 0.72, 1, 18), B: new RoundedBoxGeometry(1, 1, 1, 2, 0.16),
    T: new THREE.TorusGeometry(1, 0.3, 10, 22), RING: new THREE.TorusGeometry(1, 0.1, 8, 24),
    DOME: new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    P: new THREE.CapsuleGeometry(1, 2, 5, 12),
  };
  const shape = new THREE.Shape();
  shape.moveTo(0, -62); shape.lineTo(50, 42); shape.quadraticCurveTo(0, 58, -50, 42); shape.closePath();
  G.SLICE = new THREE.ExtrudeGeometry(shape, { depth: 18, bevelSize: 5, bevelThickness: 5, bevelSegments: 3 });
  G.SLICE.translate(0, 0, -9);
  for (const k in G) { if (G[k].index) G[k] = G[k].toNonIndexed(); G[k].deleteAttribute('uv'); G[k].clearGroups(); }

  // ---------- materials ----------
  const ramp = new THREE.DataTexture(new Uint8Array([120, 150, 215, 255, 255].flatMap((v) => [v, v, v, 255])), 5, 1);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
  const toon = (opts = {}) => {
    const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...opts });
    m.onBeforeCompile = (s) => {
      // Rim light and a soft highlight give the toy-like volume.
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 vd = normalize(vViewPosition);
        float rim = pow(1.0 - saturate(dot(vd, normal)), 3.0);
        float spec = smoothstep(0.90, 0.985, dot(normal, normalize(vd + normalize(vec3(0.45, 0.8, 0.6)))));
        outgoingLight += rim * 0.28 * vec3(1.0, 0.95, 0.85) + spec * 0.2;
        #include <opaque_fragment>`);
    };
    return m;
  };
  const ink = (size = 1.5, opts = {}) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x2b1a2f, side: THREE.BackSide, ...opts });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${size.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => 'ink' + size;
    return m;
  };
  const TOON = toon(), INK = ink(), FLASH = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // ---------- helpers ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const merge = (list) => mergeGeometries(list.map(([g, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0]) => {
    const geo = G[g].clone().applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  }));
  const cache = {};
  const cached = (key, list) => (cache[key] ||= merge(list()));
  const solid = (geo, mat = TOON, line = INK) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    if (line) m.add(new THREE.Mesh(geo, line));
    return m;
  };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };

  // Big anime-style eyes, angry brows and a mouth on a surface at depth z.
  const face = (y, z, gap, r, mouth = 'grin', ink = '#2b1a2f') => {
    const f = [];
    for (const s of [-1, 1]) {
      f.push(['s', '#ffffff', s * gap, y, z, r, r * 1.2, r * 0.5], ['s', ink, s * gap - s * r * 0.25, y - r * 0.1, z + r * 0.35, r * 0.55, r * 0.8, r * 0.3],
        ['s', '#ffffff', s * gap - s * r * 0.05, y + r * 0.35, z + r * 0.62, r * 0.22, r * 0.25, r * 0.12],
        ['B', ink, s * gap, y + r * 1.25, z + r * 0.25, r * 2.1, r * 0.5, r * 0.5, 0, 0, s * 0.42]);
    }
    if (mouth === 'grin') f.push(['s', '#5b1022', 0, y - r * 2, z, r * 1.25, r * 0.7, r * 0.4], ['B', '#ffffff', 0, y - r * 1.65, z + r * 0.3, r * 1.5, r * 0.4, r * 0.3]);
    if (mouth === 'o') f.push(['s', '#5b1022', 0, y - r * 1.9, z, r * 0.6, r * 0.75, r * 0.4]);
    return f;
  };

  // ---------- small enemies: each stage's set belongs with its boss (ketchup and fries, pizza, burger, desserts) ----------
  const KET = '#e0141f', KET_HI = '#ff6a62', KET_LO = '#b50d18';
  const tomato = (x, y, z, r) => [['S', KET, x, y, z, r, r * 0.86, r * 0.35], ['s', '#3fa535', x, y + r * 0.8, z + r * 0.1, r * 0.55, r * 0.22, r * 0.3]];
  const drip = (x, y, z, w, h) => [['P', KET, x, y - h / 2, z, w, h * 0.28, w * 0.7], ['s', KET, x, y - h, z, w * 1.25, w * 1.4, w * 0.9]];
  const wing = (s) => [['S', '#ffffff', s * 12, 5, 0, 13, 5.5, 2.4, 0, 0, s * 0.5], ['S', '#e8f2ff', s * 11, -1, 0, 11, 4.8, 2.2, 0, 0, s * 0.15], ['S', '#d5e6fb', s * 9, -6, 0, 8, 4, 2, 0, 0, -s * 0.2]];
  const bottle = (c) => [ // squeeze bottle that leaks from its nozzle
    ['C', KET, 0, 19, 0, 16.5, 26, 15], ['S', KET, 0, 6, 0, 16.5, 5, 15], ['S', KET, 0, 32, 0, 16.5, 10, 15], ['C', c, 0, 42, 0, 9, 6, 9], ['K', c, 0, 51, 0, 6, 15, 6],
    ['s', KET, 0, 59, 0, 3.6, 4.4, 3.6], ...drip(5, 57, 3, 1.7, 10), ['S', '#fff6e2', 0, 11.5, 11.4, 11, 6.5, 5], ...tomato(0, 11, 16, 4.4), ['S', KET_HI, -11.5, 32, 9, 2, 5.5, 1.6, 0, 0, -0.35], ...face(28, 14, 6.2, 4.6)];
  const blob = (c, hi, lo, extra = []) => [ // walking splash of sauce
    ['S', c, 0, 15, 0, 21, 16, 19], ['S', c, 0, 26, 0, 14, 13, 13], ['K', c, 2, 43, 0, 8, 17, 8, 0, 0, -0.18], ['S', c, -19, 4, 6, 11, 4.5, 9], ['S', c, 20, 3.5, 2, 10, 4, 9], ['S', lo, 0, 2.5, 6, 25, 3.2, 17],
    ['s', c, 30, 3, 9, 4, 2.6, 4], ['S', hi, -9, 29, 9.5, 3.4, 6, 2.2, 0, 0, -0.5], ['s', '#ffffff', -7, 35, 9.5, 1.7], ...extra, ...face(18, 18.5, 7, 5, 'o')];
  const sachet = (c) => [ // ketchup packet with a torn corner
    ['B', KET, 0, 0, 0, 31, 37, 10], ['B', '#ffffff', 0, 17.5, 0, 33, 5, 6], ['B', '#ffffff', 0, -17.5, 0, 33, 5, 6], ['B', c, 0, -11, 1, 31.6, 5, 9.6], ...[-12, -6, 0, 6, 12].flatMap((x) => [['K', '#ffffff', x, 21, 0, 3.4, 4, 2.4], ['K', '#ffffff', x, -21, 0, 3.4, 4, 2.4, Math.PI]]),
    ['S', KET, 14, 20, 1, 6, 5, 5], ['s', KET, 19, 25, 1, 3], ...drip(16, 19, 4, 2.2, 13), ['S', KET_HI, -11.5, 9, 5, 1.6, 5, 1], ...face(4, 5.5, 6.2, 4.6)];
  const fry = () => [ // fat fries dipped in ketchup
    ['B', '#ffcf3d', 0, -5, 0, 15, 36, 13], ['B', '#ffdf72', -10, -8, -2, 9, 28, 9, 0, 0, 0.16], ['B', '#ffc425', 10, -8, -2, 9, 28, 9, 0, 0, -0.16],
    ['S', KET, 0, 14, 0, 14.5, 9.5, 12], ['S', KET, 0, 21, 0, 8, 7, 7], ...drip(-10, 13, 6, 2.6, 13), ...drip(3, 11, 9, 2.4, 5), ...drip(10, 13, 6, 2.6, 17), ['S', KET_HI, -5, 19, 7, 2, 3.4, 1.4, 0, 0, -0.6], ...face(-3, 6.4, 5.4, 4.3)];
  // Swirled meringue "kiss" on a cookie: k = scale. Used for the small hopper and for the last boss.
  const kiss = (k, a, b) => [['C', '#c98a45', 0, 7 * k, 0, 50 * k, 13 * k, 46 * k], ...[...Array(9)].map((_, i) => ['s', '#5a2f18', Math.sin(i * 0.7) * 49 * k, 7 * k, Math.cos(i * 0.7) * 45 * k, 4.5 * k]),
    ...[[25, 45], [45, 38], [64, 29], [81, 19.5], [95, 11]].flatMap(([y, r], n) => [['S', a, 0, y * k, 0, r * 0.86 * k, 13 * k, r * 0.86 * k],
      ...[...Array(9)].map((_, i) => { const q = i * 0.698 + n * 0.3; return ['m', i % 2 ? a : b, Math.sin(q) * r * 0.7 * k, y * k, Math.cos(q) * r * 0.7 * k, r * 0.33 * k, 12.5 * k, r * 0.33 * k, 0, q, 0.25]; })]),
    ['K', a, 2 * k, 112 * k, 0, 8 * k, 26 * k, 8 * k, 0, 0, -0.18]];
  const walkers = [
    () => bottle('#ffffff'),
    () => [ // little pizza slice
      ['SLICE', '#ffcb45', 0, 28, 0, 0.42], ['P', '#c9782e', 0, 48.5, 0, 5, 10.5, 6, 0, 0, 1.57], ['C', '#c4281c', -9.5, 40, 5.5, 3.8, 2.4, 3.8, 1.57], ['C', '#c4281c', 10.5, 41, 5.5, 4, 2.4, 4, 1.57], ['C', '#c4281c', 1, 14, 5.5, 3.2, 2.4, 3.2, 1.57],
      ['S', '#ffdf7e', 5, 18, 5, 2.4, 5, 2], ['s', '#3f9f2f', 0, 43, 6.5, 3, 1.8, 1, 0, 0, 0.6], ...face(30, 6.5, 5.6, 4.4)],
    () => [ // slider burger
      ['C', '#e09a42', 0, 5.5, 0, 19, 9, 17], ['C', '#7a3f1d', 0, 13, 0, 20.5, 7, 18.5], ['B', '#ffc928', 0, 17, 0, 35, 2.4, 31, 0, 0.35], ...[...Array(12)].map((_, i) => ['s', i % 2 ? '#6fcf3c' : '#58b52c', Math.sin(i * 0.5236) * 18, 20, Math.cos(i * 0.5236) * 16, 6, 2.8, 6]),
      ['DOME', '#e8a24a', 0, 21, 0, 20.5, 22, 18.5], ...[[-8, 38, 6], [2, 42, 4], [9, 37, 7], [-3, 40, -6], [12, 35, -4]].map(([x, y, z]) => ['s', '#fff3cf', x, y, z, 1.7, 1.1, 1.3]), ...face(28, 16, 6.4, 4.6)],
    () => [ // cupcake
      ['CUP', '#ff9d4d', 0, 14, 0, 19, 22, 19], ...[...Array(12)].map((_, i) => ['B', '#ffc27a', Math.sin(i * 0.5236) * 16.6, 14, Math.cos(i * 0.5236) * 16.6, 3, 21, 3, 0, i * 0.5236]),
      ['S', '#ff8ac6', 0, 27, 0, 21, 9, 21], ['S', '#ffa9d6', 0, 36, 0, 16, 8.5, 16], ['S', '#ffc7e5', 0, 44, 0, 10, 8, 10], ['s', '#e11d48', 0, 53, 0, 5.5], ['s', '#ffffff', -1.5, 55, 4, 1.4], ...face(17, 17.5, 6.5, 4.4)],
  ];
  const hoppers = [
    () => blob(KET, KET_HI, KET_LO),
    () => blob('#ffc52e', '#fff0a8', '#e89a12', [[-13, 8, 15, 3.4], [15, 12, 12, 3], [9, 31, 8, 2.6]].map(([x, y, z, r]) => ['s', '#e39a14', x, y, z, r, r, r * 0.5])), // melted cheese
    () => blob('#e8b400', '#fff2a0', '#b98a00'), // mustard
    () => [...kiss(0.46, '#ffffff', '#ffc4de'), ...face(21, 17.5, 6.5, 4.8, 'o')],
  ];
  const flyers = [
    (n) => (n % 2 ? fry() : sachet('#ffc928')),
    () => [ // chili
      ['S', '#e8241c', 0, 4, 0, 14, 15, 13], ['S', '#e8241c', -2, -7, 0, 11, 11, 10], ['S', '#d61c16', -7, -16, 0, 7, 8, 7], ['K', '#c81612', -13, -23, 0, 4.5, 14, 4.5, 0, 0, 2.3],
      ['S', '#3f9f2f', 0, 16, 0, 11, 6, 10], ['C', '#2f7f24', 2, 24, 0, 2.8, 11, 2.8, 0, 0, -0.35], ...face(3, 12.5, 5.4, 4.4)],
    () => [ // pickle
      ['P', '#6fae2e', 0, 0, 0, 13, 10.5, 12], ...[[-9, 14], [8, 10], [-10, -8], [9, -13], [3, 19], [-4, -19]].map(([x, y]) => ['s', '#8fcb45', x, y, 8, 2.8]), ...face(4, 11.5, 5.6, 4.4)],
    () => [ // donut
      ['T', '#e0a052', 0, 0, 0, 14, 14, 19], ['T', '#ff6fb3', 0, 0, 2.2, 14, 14, 18],
      ...[...Array(10)].map((_, i) => ['B', ['#fff27a', '#7be0ff', '#ffffff', '#a4ff8a'][i % 4], Math.cos(i * 0.63) * 14.5, Math.sin(i * 0.63) * 14.5, 7.6, 4.2, 1.7, 1.7, 0, 0, i * 1.9]), ...face(7, 8, 6, 4.6, 'none')],
  ];
  // Robots built from the food packaging of their stage: [body, head]
  const robots = [
    () => [[['C', KET, 0, 22, 0, 15.5, 22, 14.5], ['C', '#dfe5ee', 0, 10.5, 0, 16.5, 3, 15.5], ['C', '#dfe5ee', 0, 33, 0, 16.5, 3, 15.5], ['S', '#fff6e2', 0, 21.5, 10.5, 10.5, 8, 5.5], ...tomato(0, 21, 15.5, 5.5)],
      [['C', KET, 0, 10, 0, 17, 19, 14.5], ['C', '#dfe5ee', 0, 20, 0, 18, 3, 15.5], ['S', KET, 6, 22, 0, 10, 4, 9], ...drip(13, 22, 7, 2.2, 9)]],
    () => [[['B', '#f7ecd6', 0, 21.5, 0, 31, 23, 25], ['B', '#d7352b', 0, 13, 0, 32, 5, 26], ['K', '#ffcb45', 0, 24, 13, 6.5, 12, 2, Math.PI], ['s', '#c4281c', -1.5, 26, 14.5, 1.7], ['s', '#c4281c', 2, 23, 14.5, 1.4]], // pizza box
      [['B', '#d9a866', 0, 9.5, 0, 35, 18, 27], ['C', '#c9782e', 0, 20, 0, 17.5, 4, 14.5], ['C', '#ffcb45', 0, 21.5, 0, 15, 3, 12], ...[[-8, 3], [7, -3], [1, 7], [10, 6]].map(([x, z]) => ['C', '#c4281c', x, 23, z, 3, 1.4, 3])]],
    () => [[['CUP', '#ffffff', 0, 22, 0, 17, 24, 16], ...[...Array(6)].map((_, i) => ['B', '#d7352b', Math.sin(i * 1.047) * 13.6, 22, Math.cos(i * 1.047) * 12.8, 6, 23, 3.4, 0.14, i * 1.047])], // soda cup
      [['C', '#d7352b', 0, 9.5, 0, 17, 18, 15], ['C', '#ffffff', 0, 19.5, 0, 19, 4, 17], ['DOME', '#e8f4ff', 0, 21, 0, 15, 7, 13], ['C', '#ffffff', 9, 31, 0, 2.2, 18, 2.2, 0, 0, -0.2], ['C', '#d7352b', 10, 34, 0, 2.4, 4, 2.4, 0, 0, -0.2]]],
    () => [[['B', '#6b3a20', 0, 21.5, 8.5, 29, 23, 6], ['B', '#ffb3d6', 0, 21.5, 0, 27, 21, 13], ['B', '#6b3a20', 0, 21.5, -8.5, 29, 23, 6], ...[[-8, 27], [0, 27], [8, 27], [-8, 16], [0, 16], [8, 16]].map(([x, y]) => ['s', '#3f1f10', x, y, 11.6, 1.5])], // ice-cream sandwich and cookie
      [['C', '#d29a55', 0, 10, 0, 18, 15, 16.5, 1.57], ...[[-12, 19], [12, 20], [0, 24], [-13, 2], [12, 0], [0, -4]].map(([x, y]) => ['s', '#5a2f18', x, y, 7, 2.6]), ['S', '#ffffff', 0, 26, 0, 10, 5, 8]]],
  ];
  const foot = (c) => () => [['S', c, 0, 3.5, 3, 6.5, 4, 8.5]];

  const themes = [{ bot: '#ffc928', foot: '#ffc928', ball: '#ff3b3b' }, { bot: '#d7352b', foot: '#c9782e', ball: '#4caf3a' }, { bot: '#ffc928', foot: '#e09a42', ball: '#ffc928' }, { bot: '#ff8ac6', foot: '#e8752b', ball: '#e11d48' }];

  const finish = (root) => {
    const meshes = [];
    root.traverse((o) => { if (o.isMesh && o.material === TOON) meshes.push(o); });
    root.userData.flash = (on) => { for (const m of meshes) m.material = on ? FLASH : TOON; };
    return root;
  };
  function enemy(kind, stage) {
    const root = new THREE.Group(), body = group(root), u = root.userData, t = themes[stage];
    u.body = body;
    if (kind === 'walker') {
      body.add(solid(cached('w' + stage, walkers[stage])));
      body.position.y = 5;
      u.feet = [-8, 8].map((x) => { const g = group(root, x, 0, 0); g.add(solid(cached('f' + stage, foot(t.foot)))); return g; });
    } else if (kind === 'hopper') {
      body.add(solid(cached('h' + stage, hoppers[stage])));
    } else if (kind === 'flyer') {
      body.add(solid(cached('y' + stage + (u.n = Math.random() < 0.5 ? 1 : 0), () => flyers[stage](u.n))));
      u.wings = [-1, 1].map((s) => { const g = group(body, s * 13, 4, -6); g.add(solid(cached('wing' + s, () => wing(s)))); return g; });
    } else if (kind === 'bot') {
      body.add(solid(cached('b' + stage, () => robots[stage]()[0])));
      const head = group(body, 0, 35, 0); u.head = head;
      head.add(solid(cached('bh' + stage, () => [...robots[stage]()[1], ['B', '#182238', 0, 10, 11.5, 25, 12, 6], ['s', '#ffe27a', -6, 10, 14.5, 3.6, 4.4, 1.6], ['s', '#ffe27a', 6, 10, 14.5, 3.6, 4.4, 1.6],
        ['C', '#8a94a8', 18, 10, 0, 4, 4, 4, 0, 0, 1.57], ['C', '#8a94a8', -18, 10, 0, 4, 4, 4, 0, 0, 1.57], ['C', '#5b6579', -4, 26, 0, 1.4, 11, 1.4], ['s', t.ball, -4, 33, 0, 3.8]])));
      u.feet = [-8, 8].map((x) => { const g = group(root, x, 9, 0); g.add(solid(cached('bf', () => [['C', '#6b7488', 0, 0, 0, 3.2, 11, 3.2], ['B', '#3b4252', 0, -6, 2, 10, 6, 15]]))); return g; });
      u.arms = [-1, 1].map((s) => { const g = group(body, s * 17, 26, 0); g.add(solid(cached('ba' + stage, () => [['s', '#8a94a8', 0, 0, 0, 4.5], ['C', '#5b6579', 0, -5, 3, 3.2, 12, 3.2, -0.6], ['C', t.bot, 0, -10, 9, 5, 12, 5, 1.57], ['s', t.ball, 0, -10, 16, 3.6]]))); return g; });
    }
    return finish(root);
  }

  // ---------- bosses, about 150 units tall ----------
  const crown = (y, r) => [['C', '#ffc928', 0, y, 0, r, 9, r], ...[0, 1, 2, 3, 4, 5].flatMap((i) => { const a = i * 1.047, x = Math.sin(a) * r * 0.86, z = Math.cos(a) * r * 0.86; return [['K', '#ffd95a', x, y + 11, z, 5, 15, 5], ['s', i % 2 ? '#e11d48' : '#38bdf8', x, y + 19, z, 2.8]]; })];
  const bosses = [
    () => [ // ketchup bottle
      ['C', '#d8141f', 0, 42, 0, 38, 62, 34], ['S', '#d8141f', 0, 14, 0, 38, 12, 34], ['S', '#d8141f', 0, 74, 0, 38, 24, 34], ['C', '#d8141f', 0, 98, 0, 16, 14, 16], ['C', '#ffffff', 0, 106, 0, 18, 9, 18], ['K', '#ffffff', 0, 122, 0, 11, 26, 11],
      ['S', '#fff4dc', 0, 26, 25, 23, 14, 12], ['s', '#e3262e', 0, 26, 36, 8, 7, 3], ['K', '#4caf3a', 0, 34, 37, 4, 5, 2], ['S', '#ff7a7f', -24, 72, 20, 4, 12, 3, 0, 0, -0.3], ...face(64, 33, 13, 9)],
    () => [ // pizza slice
      ['SLICE', '#ffcb45', 0, 72, 0, 1], ['P', '#c9782e', 0, 121, 0, 11, 25, 13, 0, 0, 1.57], ['S', '#ffdf7e', -26, 92, 13, 9, 13, 5], ['S', '#ffdf7e', 14, 38, 13, 6, 12, 5],
      ...[[-22, 104, 9], [24, 100, 10], [-9, 44, 8], [3, 112, 8]].flatMap(([x, y, r]) => [['C', '#c4281c', x, y, 14, r, 5, r, 1.57], ['s', '#e8604f', x - 2, y + 2, 16.5, r * 0.4, r * 0.3, 1]]),
      ['s', '#3f9f2f', 32, 84, 14, 7, 4, 2, 0, 0, 0.7], ['s', '#3f9f2f', -14, 28, 13, 5, 3, 2, 0, 0, -0.7], ...face(80, 15, 13, 9)],
    () => [ // burger
      ['C', '#e09a42', 0, 14, 0, 50, 22, 42], ['C', '#7a3f1d', 0, 32, 0, 53, 17, 45], ['B', '#ffc928', 0, 42, 0, 88, 4, 76, 0, 0.35], ['C', '#e3262e', 0, 47, 0, 48, 6, 41],
      ...[...Array(16)].map((_, i) => ['S', i % 2 ? '#6fcf3c' : '#58b52c', Math.sin(i * 0.3927) * 47, 53, Math.cos(i * 0.3927) * 40, 13, 5.5, 13]),
      ['DOME', '#e8a24a', 0, 56, 0, 53, 52, 45], ...[...Array(15)].map((_, i) => { const a = i * 2.4, k = 0.25 + (i % 5) * 0.13; return ['s', '#fff3cf', Math.sin(a) * 53 * k, 56 + 52 * Math.sqrt(1 - k * k), Math.cos(a) * 45 * k, 3.4, 2, 2.4, 0, a]; }), ...face(76, 40, 14, 9)],
    () => [...kiss(1.06, '#ffffff', '#ffc4de'), ...face(52, 40, 13, 9.5)], // meringue kiss
  ];
  const bossTop = [128, 128, 106, 101], bossLimb = ['#d8141f', '#e09a42', '#58b52c', '#ff9cc8'];
  function boss(stage) {
    const root = new THREE.Group(), body = group(root, 0, 12, 0), u = root.userData, c = bossLimb[stage];
    u.body = body;
    body.add(solid(cached('B' + stage, () => bosses[stage]().concat(crown(bossTop[stage], [16, 16, 21, 15][stage])))));
    u.arms = [-1, 1].map((s) => { const g = group(body, s * (stage === 2 ? 52 : 40), 58, 4); g.add(solid(cached('Ba' + stage + s, () => [['P', c, s * 9, -9, 3, 6, 6.5, 6, 0, 0, s * 0.7], ['S', '#ffffff', s * 21, -22, 9, 13], ['S', '#ffffff', s * 12, -16, 16, 5.5], ['T', '#ffc928', s * 16, -16, 6, 8, 8, 8, 1, s * 0.7, 0]]))); return g; });
    u.feet = [-20, 20].map((x) => { const g = group(root, x, 0, 0); g.add(solid(cached('Bf' + stage, () => [['C', c, 0, 12, 0, 6, 16, 6], ['S', '#ffc928', 0, 6, 6, 14, 8, 18]]))); return g; });
    return finish(root);
  }

  // ---------- the ninja, a jointed skeleton ----------
  function ninja() {
    const mat = toon(), line = ink(1.5), add = (g, list) => g.add(solid(merge(list), mat, line));
    const NAVY = '#33406e', DARK = '#232b4d', RED = '#ef2b3d', SKIN = '#ffd2a8';
    const root = new THREE.Group(), flip = group(root, 0, 36, 0), rig = group(flip, 0, -36, 0), hips = group(rig, 0, 26, 0);
    add(hips, [['S', DARK, 0, 1, 0, 10, 7, 8.5]]);
    const chest = group(hips, 0, 3, 0);
    add(chest, [['S', NAVY, 0, 9, 0, 11.5, 12, 9.5], ['C', RED, 0, 0, 0, 10.8, 5, 9], ['s', RED, 6, 0, 8.5, 3.6], ['B', RED, 8, -7, 8.5, 4, 12, 2, 0.15, 0, 0.25], ['B', RED, 3.5, -6, 9, 3.6, 10, 2, 0.15, 0, -0.15],
      ['B', DARK, -2.6, 11, 9, 3, 15, 2, 0, 0, -0.5], ['B', DARK, 2.6, 11, 9, 3, 15, 2, 0, 0, 0.5], ['T', DARK, 0, 19, 0, 6, 6, 7, 1.57],
      // katana across the back
      ['C', '#7c1d2b', -1, 12, -11, 2.3, 42, 2.3, 0, 0, 0.75], ['C', '#ffc928', 14, 27.5, -11, 4.6, 2, 4.6, 0, 0, 0.75 + Math.PI], ['C', '#f8fafc', 19, 32.5, -11, 1.9, 12, 1.9, 0, 0, -0.8]]);
    const head = group(chest, 0, 21, 0);
    add(head, [['S', NAVY, 0, 16, 0, 19.5, 18.5, 18.5], ['S', SKIN, 0, 14, 8, 15.2, 7.6, 10.7], ['T', RED, 0, 22.5, 0, 17.2, 16.6, 12, 1.57], ['B', '#e8edf5', 0, 23, 18.6, 16, 7, 3], ['s', '#8894a8', -5.5, 23, 20, 1], ['s', '#8894a8', 5.5, 23, 20, 1],
      ['s', '#ffc928', 0, 23, 20, 2.4, 2.4, 1], ['s', RED, 0, 22, -19, 4.5], ['S', '#ff9f8a', -11, 10.6, 14.6, 2.8, 1.5, 1], ['S', '#ff9f8a', 11, 10.6, 14.6, 2.8, 1.5, 1]]);
    const eyes = group(head, 0, 14.5, 18.2);
    eyes.add(solid(merge([-1, 1].flatMap((s) => [['s', '#1a1530', s * 6.4, 0, 0, 3.5, 5, 1.8], ['s', '#ffffff', s * 6.4 + 1, 1.9, 1.5, 1.3, 1.6, 0.6], ['s', '#7aa5ff', s * 6.4, -2.4, 1.4, 1.7, 1.2, 0.5]])), mat, null));
    const brows = group(head, 0, 19.6, 19);
    brows.add(solid(merge([-1, 1].map((s) => ['B', '#1a1530', s * 6.6, 0, 0, 7.5, 2, 1.6, 0, 0, s * 0.3])), mat, null));
    const limb = (parent, x, y, z, upper, lower, len) => { const a = group(parent, x, y, z); add(a, upper); const b = group(a, 0, -len, 0); add(b, lower); return [a, b]; };
    const arms = [-1, 1].map((s) => limb(chest, s * 12, 14, 0,
      [['S', NAVY, 0, 0, 0, 5.4], ['P', NAVY, 0, -5.5, 0, 4, 4.4, 4]], [['P', DARK, 0, -4.5, 0, 3.5, 4, 3.5], ['C', RED, 0, -7.5, 0, 4.3, 4.4, 4.3], ['S', SKIN, 0, -12.5, 0, 4.9]], 11));
    const legs = [-1, 1].map((s) => limb(hips, s * 5.4, 0, 0,
      [['P', NAVY, 0, -5.5, 0, 5.2, 4.8, 5.2]], [['P', DARK, 0, -5, 0, 4.2, 4.2, 4.2], ['C', RED, 0, -7.5, 0, 4.9, 3.8, 4.9], ['S', '#1b2140', 0, -11.8, 2.6, 5.2, 3.4, 8.2]], 11.5));
    return { root, flip, rig, hips, chest, head, eyes, brows, arms, legs, mat, line };
  }

  // ---------- projectiles ----------
  const tornado = () => {
    const g = new THREE.Group();
    g.add(solid(cached('tor', () => [0, 1, 2, 3, 4].map((i) => ['T', i % 2 ? '#ffffff' : '#8fd6ff', Math.sin(i * 1.4) * 2.5, i * 7 - 15, Math.cos(i * 1.4) * 2.5, 5 + i * 2.9, 5 + i * 2.9, 8, 1.57 + (i % 2 ? 0.2 : -0.2), 0, 0])), TOON, INK));
    return g;
  };
  const shot = (color, r) => { const m = solid(cached('shot' + color, () => [['S', color, 0, 0, 0, 1], ['s', '#ffffff', -0.35, 0.4, 0.75, 0.25]]), TOON, null); m.scale.setScalar(r); return m; };

  return { G, merge, solid, enemy, boss, ninja, tornado, shot, toon, ink, TOON, INK, themes };
};
