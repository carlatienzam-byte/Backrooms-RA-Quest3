/* ════════════════════════════════════════════════════════════════════
   BACKROOMS RA · EL AULA REAL
   ────────────────────────────────────────────────────────────────────
   El Quest 3 ya conoce tu aula si has hecho la «Configuración del
   espacio» (Ajustes › Entorno físico › Configuración del espacio):
   suelo, paredes, techo, mesas, armarios… y una malla 3D de todo.
   WebXR nos lo da como PLANOS (plane-detection) y MALLAS (mesh-detection).

   Con eso este archivo construye:
   · SALA.suelo    → polígono del suelo
   · SALA.paredes  → segmentos de pared (para colgar los portales)
   · SALA.mesas    → superficies de mesa (para dejar la pistola, maquetas…)
   · SALA.techo    → altura del techo (el capitán cabe de pie)
   · SALA.nav      → rejilla por la que anda el Capitán Clark:
        libre = dentro del aula y sin nada ALTO (paredes, armarios):
                sirve para «ver» y para que choquen los disparos
        anda  = libre, sin mesas ni sillas y a 25 cm de todo:
                por donde puede caminar

   TODO va en coordenadas COMPARTIDAS: las del ORIGEN calibrado (la marca
   del suelo y la dirección de la pizarra). Así varios cascos en la misma
   aula ven al capitán y los portales en el mismo sitio.

   Prueba en el ordenador:  index.html?sim=1  → aula simulada de 8 × 7,5 m
   con pupitres, mesa del profesor y un armario.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  if (!window.THREE) return;
  const V3 = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion;
  const ARRIBA = new V3(0, 1, 0);

  const SALA = window.SALA = {
    fuente: 'ninguna',           // 'escaneo' | 'simulada' | 'circulo'
    bruto: { planos: [], mallas: [], firma: '' },   // tal cual llegan (coordenadas del casco)
    origen: { pos: new V3(), yaw: 0 },              // marca calibrada (coordenadas del casco)
    sueloY: 0, techo: 2.7,
    suelo: [], paredes: [], mesas: [], altos: [],
    centro: [0, -2], nav: null, version: 0,
    CELDA: 0.12, RADIO_ANDA: 0.25, ALTO: 1.3
  };

  /* ───────── origen compartido ───────── */
  SALA.matriz = function () {
    return new M4().compose(SALA.origen.pos, new Q().setFromAxisAngle(ARRIBA, SALA.origen.yaw), new V3(1, 1, 1));
  };
  SALA.inversa = function () { return SALA.matriz().invert(); };

  /* ───────── geometría 2D ───────── */
  function dentro(pol, x, z) {
    let c = false;
    for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
      const [xi, zi] = pol[i], [xj, zj] = pol[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  }
  function area(pol) {
    let a = 0;
    for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) a += (pol[j][0] + pol[i][0]) * (pol[j][1] - pol[i][1]);
    return Math.abs(a / 2);
  }
  function centroide(pol) {
    let x = 0, z = 0; pol.forEach((p) => { x += p[0]; z += p[1]; });
    return [x / pol.length, z / pol.length];
  }
  function envolvente(puntos) {          // envolvente convexa (cadena monótona)
    const p = puntos.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const q of p) { while (lo.length >= 2 && cruz(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cruz(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  // Rectángulo mínimo orientado según la arista más larga (mesas)
  function rectangulo(pol) {
    let mejor = 0, ang = 0;
    for (let i = 0; i < pol.length; i++) {
      const a = pol[i], b = pol[(i + 1) % pol.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > mejor) { mejor = l; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); }
    }
    const c = Math.cos(ang), s = Math.sin(ang);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    pol.forEach(([x, z]) => { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); });
    const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
    return { c: [uc * c - vc * s, uc * s + vc * c], ancho: u1 - u0, fondo: v1 - v0, ang };
  }
  SALA.dentro = (x, z) => SALA.suelo.length > 2 && dentro(SALA.suelo, x, z);
  SALA.util = { dentro, area, centroide, envolvente, rectangulo };

  /* ───────── lectura del Quest (cada pocos segundos) ───────── */
  SALA.leer = function (frame, ref) {
    if (!frame || !ref) return false;
    const planos = [], mallas = [];
    let firma = '';
    try {
      if (frame.detectedPlanes) frame.detectedPlanes.forEach((p) => {
        const pose = frame.getPose(p.planeSpace, ref); if (!pose) return;
        const m = new M4().fromArray(pose.transform.matrix);
        const pts = Array.from(p.polygon).map((q) => new V3(q.x, q.y, q.z).applyMatrix4(m));
        const n = new V3(0, 1, 0).transformDirection(m);
        planos.push({ etiqueta: String(p.semanticLabel || '').toLowerCase(), orient: p.orientation, pts, n });
        firma += 'p' + (p.lastChangedTime | 0) + ',';
      });
      if (frame.detectedMeshes) frame.detectedMeshes.forEach((ms) => {
        const pose = frame.getPose(ms.meshSpace, ref); if (!pose || !ms.vertices || !ms.indices) return;
        const m = new M4().fromArray(pose.transform.matrix), v = ms.vertices, out = new Float32Array(v.length), t = new V3();
        for (let i = 0; i < v.length; i += 3) { t.set(v[i], v[i + 1], v[i + 2]).applyMatrix4(m); out[i] = t.x; out[i + 1] = t.y; out[i + 2] = t.z; }
        mallas.push({ etiqueta: String(ms.semanticLabel || '').toLowerCase(), v: out, idx: ms.indices });
        firma += 'm' + (ms.lastChangedTime | 0) + ',';
      });
    } catch (e) { console.warn('[sala] error leyendo el escaneo', e); return false; }
    if (!planos.length && !mallas.length) return false;
    firma = planos.length + '/' + mallas.length + ':' + firma;
    if (firma === SALA.bruto.firma) return false;
    SALA.bruto = { planos, mallas, firma };
    SALA.fuente = 'escaneo';
    console.info('[sala] escaneo del Quest:', planos.length, 'planos,', mallas.length, 'mallas');
    return true;
  };

  /* ───────── aula simulada (para probar en el ordenador) ─────────
     8 m de ancho (x: -4..4) × 7,5 m de fondo (z: -5.5..2). La pizarra está
     al fondo (z = -5.5): el origen mira hacia ella. */
  SALA.simular = function () {
    const P = [];
    const rect = (x0, z0, x1, z1, y, etiqueta) => P.push({ etiqueta, orient: 'horizontal', n: new V3(0, y > 2 ? -1 : 1, 0),
      pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new V3(x, y, z)) });
    const pared = (ax, az, bx, bz, alto, etiqueta, y0) => {
      const n = new V3(-(bz - az), 0, bx - ax).normalize();
      P.push({ etiqueta: etiqueta || 'wall', orient: 'vertical', n,
        pts: [new V3(ax, y0 || 0, az), new V3(bx, y0 || 0, bz), new V3(bx, (y0 || 0) + alto, bz), new V3(ax, (y0 || 0) + alto, az)] });
    };
    rect(-4, -5.5, 4, 2, 0, 'floor');
    rect(-4, -5.5, 4, 2, 2.9, 'ceiling');
    pared(-4, -5.5, 4, -5.5, 2.9); pared(4, -5.5, 4, 2, 2.9); pared(4, 2, -4, 2, 2.9); pared(-4, 2, -4, -5.5, 2.9);
    pared(4, 0.4, 4, 1.4, 2.1, 'door');
    pared(-4, -1, -4, -3.5, 1.2, 'window', 1.0);
    // pupitres dobles (2 columnas × 3 filas) y mesa del profesor
    [-1.7, 1.7].forEach((x) => [-1.0, -2.4, -3.8].forEach((z) => rect(x - 0.65, z - 0.25, x + 0.65, z + 0.25, 0.74, 'table')));
    rect(1.6, -5.0, 3.2, -4.3, 0.76, 'table');
    // armario alto
    rect(-3.95, -0.2, -3.45, 1.4, 1.95, 'storage');
    pared(-3.45, -0.2, -3.45, 1.4, 1.95, 'storage');
    SALA.bruto = { planos: P, mallas: [], firma: 'sim' };
    SALA.fuente = 'simulada';
  };

  /* Dibujo del aula simulada (solo en el ordenador) */
  SALA.dibujarSimulada = function (padre) {
    const g = new THREE.Group(); g.name = 'aulaSimulada';
    const matS = new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 1 });
    const matP = new THREE.MeshStandardMaterial({ color: 0xd8d2c0, roughness: 1, side: THREE.DoubleSide });
    const matM = new THREE.MeshStandardMaterial({ color: 0x9c7a52, roughness: 0.8 });
    const matA = new THREE.MeshStandardMaterial({ color: 0x6f7c88, roughness: 0.9 });
    SALA.bruto.planos.forEach((p) => {
      const xs = p.pts.map((v) => v.x), ys = p.pts.map((v) => v.y), zs = p.pts.map((v) => v.z);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z0 = Math.min(...zs), z1 = Math.max(...zs);
      let m = null;
      if (p.etiqueta === 'floor') { m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.02, z1 - z0), matS); m.position.set((x0 + x1) / 2, -0.011, (z0 + z1) / 2); }
      else if (p.etiqueta === 'wall') { m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05, x1 - x0), y1 - y0, Math.max(0.05, z1 - z0)), matP); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.position.addScaledVector(p.n, -0.03); }
      else if (p.etiqueta === 'table') {
        m = new THREE.Group();
        const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.04, z1 - z0), matM); top.position.y = y0 - 0.02; m.add(top);
        [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x0 + 0.05, z1 - 0.05], [x1 - 0.05, z1 - 0.05]].forEach(([x, z]) => {
          const pata = new THREE.Mesh(new THREE.BoxGeometry(0.04, y0, 0.04), matA); pata.position.set(x - (x0 + x1) / 2, y0 / 2, z - (z0 + z1) / 2); m.add(pata);
        });
        m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      } else if (p.etiqueta === 'storage' && p.orient === 'horizontal') {
        m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y0, z1 - z0), matA); m.position.set((x0 + x1) / 2, y0 / 2, (z0 + z1) / 2);
      } else if (p.etiqueta === 'door' || p.etiqueta === 'window') {
        m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.03, x1 - x0), y1 - y0, Math.max(0.03, z1 - z0)),
          new THREE.MeshStandardMaterial({ color: p.etiqueta === 'door' ? 0x6b4a2e : 0x9fd3ff, roughness: 0.6 }));
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.position.addScaledVector(p.n, 0.0);
      }
      if (m) g.add(m);
    });
    const pizarra = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 0.03), new THREE.MeshStandardMaterial({ color: 0x24392d }));
    pizarra.position.set(0, 1.5, -5.47); g.add(pizarra);
    g.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.2));
    padre.add(g);
    return g;
  };

  /* ═════════════ CONSTRUIR (en coordenadas compartidas) ═════════════ */
  SALA.construir = function () {
    const inv = SALA.inversa(), t = new V3();
    const planos = SALA.bruto.planos.map((p) => ({
      etiqueta: p.etiqueta, orient: p.orient,
      pts: p.pts.map((v) => v.clone().applyMatrix4(inv)),
      n: p.n.clone().transformDirection(inv)
    }));
    const xz = (pts) => pts.map((v) => [v.x, v.z]);
    const ymed = (pts) => pts.reduce((s, v) => s + v.y, 0) / pts.length;
    const horiz = planos.filter((p) => p.orient === 'horizontal' || Math.abs(p.n.y) > 0.8);
    const vert = planos.filter((p) => !(p.orient === 'horizontal' || Math.abs(p.n.y) > 0.8));

    // SUELO
    let suelos = horiz.filter((p) => p.etiqueta === 'floor');
    if (!suelos.length) suelos = horiz.filter((p) => ymed(p.pts) < 0.25 && area(xz(p.pts)) > 3);
    suelos.sort((a, b) => area(xz(b.pts)) - area(xz(a.pts)));
    SALA.sueloY = suelos.length ? ymed(suelos[0].pts) : 0;
    let suelo = suelos.length ? xz(suelos[0].pts) : [];

    // PAREDES
    let paredesP = vert.filter((p) => p.etiqueta === 'wall' || p.etiqueta === 'wall_face');
    if (!paredesP.length) paredesP = vert.filter((p) => !p.etiqueta && Math.max(...p.pts.map((v) => v.y)) - Math.min(...p.pts.map((v) => v.y)) > 1.8);
    const segmentos = paredesP.map((p) => {
      const n2 = new V3(p.n.x, 0, p.n.z).normalize(), tg = new V3().crossVectors(ARRIBA, n2).normalize();
      const c = p.pts.reduce((s, v) => s.add(v), new V3()).divideScalar(p.pts.length);
      let u0 = Infinity, u1 = -Infinity, y1 = -Infinity;
      p.pts.forEach((v) => { const u = t.copy(v).sub(c).dot(tg); u0 = Math.min(u0, u); u1 = Math.max(u1, u); y1 = Math.max(y1, v.y); });
      return { a: [c.x + tg.x * u0, c.z + tg.z * u0], b: [c.x + tg.x * u1, c.z + tg.z * u1], n: [n2.x, n2.z], largo: u1 - u0, alto: y1 - SALA.sueloY };
    });
    if (suelo.length < 3 && segmentos.length >= 2) suelo = envolvente([].concat(...segmentos.map((s) => [s.a, s.b])));
    if (suelo.length < 3) {   // sin escaneo: círculo de 3 m alrededor de la marca
      suelo = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; suelo.push([Math.cos(a) * 3, -1.2 + Math.sin(a) * 3]); }
      if (SALA.fuente !== 'simulada') SALA.fuente = 'circulo';
    }
    SALA.suelo = suelo;
    SALA.centro = centroide(suelo);
    // normales de pared hacia dentro del aula
    segmentos.forEach((s) => {
      const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
      if ((SALA.centro[0] - m[0]) * s.n[0] + (SALA.centro[1] - m[1]) * s.n[1] < 0) s.n = [-s.n[0], -s.n[1]];
    });
    SALA.paredes = segmentos.filter((s) => s.largo > 0.8);
    // huecos (puertas y ventanas): no se cuelgan portales delante
    SALA.huecos = vert.filter((p) => /door|window|opening/.test(p.etiqueta)).map((p) => centroide(xz(p.pts)));

    // TECHO
    const techos = horiz.filter((p) => p.etiqueta === 'ceiling');
    let techoY = techos.length ? ymed(techos[0].pts) : Math.max(0, ...segmentos.map((s) => s.alto + SALA.sueloY));
    if (!(techoY - SALA.sueloY > 2.0)) techoY = SALA.sueloY + 2.7;
    SALA.techo = Math.min(4.5, techoY - SALA.sueloY);

    // MESAS y OBSTÁCULOS
    SALA.mesas = []; const bajos = [], altos = [], lineasAltas = [], lineasBajas = [];
    horiz.forEach((p) => {
      if (p === suelos[0] || p.etiqueta === 'floor' || p.etiqueta === 'ceiling') return;
      const y = ymed(p.pts) - SALA.sueloY; if (y < 0.12 || y > SALA.techo - 0.3) return;
      const pol = xz(p.pts);
      (y > SALA.ALTO ? altos : bajos).push(pol);
      const r = rectangulo(pol);
      if ((/table|desk/.test(p.etiqueta) || (!p.etiqueta && y > 0.55 && y < 1.15)) && r.ancho * r.fondo > 0.2)
        SALA.mesas.push({ pol, y, c: r.c, ancho: r.ancho, fondo: r.fondo, ang: r.ang, area: r.ancho * r.fondo });
    });
    SALA.mesas.sort((a, b) => b.area - a.area);
    vert.forEach((p) => {        // armarios, pantallas, «otros» de pie dentro del aula
      if (paredesP.includes(p) || /door|window|opening|wall/.test(p.etiqueta)) return;
      const ys = p.pts.map((v) => v.y - SALA.sueloY), alto = Math.max(...ys);
      const pts = xz(p.pts); if (pts.length < 2) return;
      (alto > SALA.ALTO ? lineasAltas : lineasBajas).push(pts);
    });
    SALA.altos = altos;
    construirRejilla(inv, bajos, altos, lineasAltas, lineasBajas);
    SALA.version++;
    console.info('[sala] aula lista (' + SALA.fuente + '): ' + SALA.paredes.length + ' paredes, ' + SALA.mesas.length + ' mesas, techo ' + SALA.techo.toFixed(2) + ' m');
    document.dispatchEvent(new CustomEvent('sala-lista', { detail: { version: SALA.version } }));
  };

  /* ───────── rejilla de navegación ───────── */
  function construirRejilla(inv, bajos, altos, lineasAltas, lineasBajas) {
    const c = SALA.CELDA, pol = SALA.suelo;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    pol.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    x0 -= c * 2; z0 -= c * 2;
    const W = Math.ceil((x1 - x0) / c) + 4, H = Math.ceil((z1 - z0) / c) + 4, N = W * H;
    const dentroA = new Uint8Array(N), bajo = new Uint8Array(N), alto = new Uint8Array(N);
    const cx = (i) => x0 + (i + 0.5) * c, cz = (j) => z0 + (j + 0.5) * c;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (dentro(pol, cx(i), cz(j))) dentroA[j * W + i] = 1;
    const marcarPol = (p, capa, margen) => {
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      p.forEach(([x, z]) => { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, z); b1 = Math.max(b1, z); });
      const i0 = Math.max(0, Math.floor((a0 - margen - x0) / c)), i1 = Math.min(W - 1, Math.floor((a1 + margen - x0) / c));
      const j0 = Math.max(0, Math.floor((b0 - margen - z0) / c)), j1 = Math.min(H - 1, Math.floor((b1 + margen - z0) / c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = cx(i), z = cz(j);
        if (dentro(p, x, z) || distPol(p, x, z) < margen) capa[j * W + i] = 1;
      }
    };
    const marcarLinea = (a, b, capa) => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / (c * 0.5)));
      for (let k = 0; k <= n; k++) {
        const i = Math.floor((a[0] + (b[0] - a[0]) * k / n - x0) / c), j = Math.floor((a[1] + (b[1] - a[1]) * k / n - z0) / c);
        if (i >= 0 && j >= 0 && i < W && j < H) capa[j * W + i] = 1;
      }
    };
    bajos.forEach((p) => p.length > 2 ? marcarPol(p, bajo, 0.04) : null);
    altos.forEach((p) => p.length > 2 ? marcarPol(p, alto, 0.04) : null);
    lineasAltas.forEach((pts) => { for (let k = 0; k < pts.length - 1; k++) marcarLinea(pts[k], pts[k + 1], alto); });
    lineasBajas.forEach((pts) => { for (let k = 0; k < pts.length - 1; k++) marcarLinea(pts[k], pts[k + 1], bajo); });
    SALA.paredes.forEach((s) => marcarLinea(s.a, s.b, alto));
    // MALLA del escaneo: cualquier triángulo entre 12 cm y el techo bloquea
    const t1 = new V3(), t2 = new V3(), t3 = new V3(), q = new V3();
    let tris = 0;
    SALA.bruto.mallas.forEach((ms) => {
      if (/floor|ceiling/.test(ms.etiqueta)) return;
      const v = ms.v, idx = ms.idx;
      for (let k = 0; k < idx.length; k += 3) {
        t1.fromArray(v, idx[k] * 3).applyMatrix4(inv); t2.fromArray(v, idx[k + 1] * 3).applyMatrix4(inv); t3.fromArray(v, idx[k + 2] * 3).applyMatrix4(inv);
        const area3 = q.subVectors(t2, t1).cross(new V3().subVectors(t3, t1)).length() / 2;
        const n = Math.min(60, Math.max(1, Math.ceil(area3 / 0.01)));
        for (let s = 0; s < n; s++) {
          let u = Math.random(), w = Math.random(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
          q.copy(t1).multiplyScalar(1 - u - w).addScaledVector(t2, u).addScaledVector(t3, w);
          const y = q.y - SALA.sueloY; if (y < 0.12 || y > SALA.techo - 0.25) continue;
          const i = Math.floor((q.x - x0) / c), j = Math.floor((q.z - z0) / c);
          if (i < 0 || j < 0 || i >= W || j >= H) continue;
          (y > SALA.ALTO ? alto : bajo)[j * W + i] = 1;
        }
        tris++;
      }
    });
    if (tris) console.info('[sala] malla del escaneo:', tris, 'triángulos');
    // capas finales
    const libre = new Uint8Array(N), ocupado = new Uint8Array(N);
    for (let k = 0; k < N; k++) { libre[k] = dentroA[k] && !alto[k] ? 1 : 0; ocupado[k] = libre[k] && !bajo[k] ? 0 : 1; }
    const dist = distancia(ocupado, W, H, c);
    const anda = new Uint8Array(N);
    for (let k = 0; k < N; k++) anda[k] = dist[k] >= SALA.RADIO_ANDA ? 1 : 0;
    SALA.nav = { x0, z0, c, W, H, anda, libre, dist };
  }
  function distPol(p, x, z) {
    let m = Infinity;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, az] = p[j], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
      m = Math.min(m, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
    }
    return m;
  }
  // Distancia (m) de cada celda a la celda ocupada más cercana (chaflán 3-4)
  function distancia(ocupado, W, H, c) {
    const d = new Float32Array(W * H), D1 = c, D2 = c * 1.4142;
    for (let k = 0; k < W * H; k++) d[k] = ocupado[k] ? 0 : 1e9;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; if (!d[k]) continue;
      if (i === 0 || j === 0 || i === W - 1 || j === H - 1) { d[k] = 0; continue; }
      d[k] = Math.min(d[k], d[k - 1] + D1, d[k - W] + D1, d[k - W - 1] + D2, d[k - W + 1] + D2);
    }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i; if (!d[k]) continue;
      d[k] = Math.min(d[k], d[k + 1] + D1, d[k + W] + D1, d[k + W + 1] + D2, d[k + W - 1] + D2);
    }
    return d;
  }

  /* Distancia libre (m) en un punto · huecos amplios del suelo */
  SALA.holgura = function (x, z) {
    const g = SALA.nav; if (!g) return 0;
    const i = Math.floor((x - g.x0) / g.c), j = Math.floor((z - g.z0) / g.c);
    if (i < 0 || j < 0 || i >= g.W || j >= g.H) return 0;
    return g.dist[j * g.W + i];
  };
  /* Los mejores huecos del suelo: [{x, z, r}] ordenados de más a menos amplio,
     separados entre sí y lejos de los puntos de «evitar». */
  SALA.huecosSuelo = function (opciones) {
    const o = Object.assign({ min: 0.4, separacion: 1.2, evitar: [], lejos: 1.0, max: 12 }, opciones);
    const g = SALA.nav; if (!g) return [];
    const cand = [];
    for (let j = 1; j < g.H - 1; j++) for (let i = 1; i < g.W - 1; i++) {
      const k = j * g.W + i, r = g.dist[k];
      if (r < o.min) continue;
      if (r < g.dist[k - 1] || r < g.dist[k + 1] || r < g.dist[k - g.W] || r < g.dist[k + g.W]) continue;   // máximos locales
      cand.push({ x: g.x0 + (i + 0.5) * g.c, z: g.z0 + (j + 0.5) * g.c, r });
    }
    cand.sort((a, b) => b.r - a.r);
    const out = [];
    for (const p of cand) {
      if (o.evitar.some((e) => Math.hypot(e[0] - p.x, e[1] - p.z) < o.lejos)) continue;
      if (out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < o.separacion)) continue;
      out.push(p); if (out.length >= o.max) break;
    }
    return out;
  };

  /* ───────── ver la sala (depuración): rejilla y paredes ───────── */
  SALA.dibujarRejilla = function (padre) {
    const g = SALA.nav; if (!g) return null;
    const pos = [], col = [];
    for (let j = 0; j < g.H; j++) for (let i = 0; i < g.W; i++) {
      const k = j * g.W + i; if (!g.libre[k]) continue;
      pos.push(g.x0 + (i + 0.5) * g.c, 0.02, g.z0 + (j + 0.5) * g.c);
      if (g.anda[k]) col.push(0.2, 1, 0.5); else col.push(1, 0.75, 0.2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const grupo = new THREE.Group(); grupo.name = 'verSala';
    grupo.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false })));
    SALA.paredes.forEach((s) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(s.a[0], 0.05, s.a[1]), new V3(s.b[0], 0.05, s.b[1]),
        new V3(s.b[0], 2, s.b[1]), new V3(s.a[0], 2, s.a[1]), new V3(s.a[0], 0.05, s.a[1])]), new THREE.LineBasicMaterial({ color: 0x4dd2ff }));
      grupo.add(l);
    });
    SALA.mesas.forEach((m) => {
      const pts = m.pol.concat([m.pol[0]]).map(([x, z]) => new V3(x, m.y + 0.01, z));
      grupo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xff5ca8 })));
    });
    padre.add(grupo);
    return grupo;
  };
})();
