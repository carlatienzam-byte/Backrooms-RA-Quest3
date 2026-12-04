/* ════════════════════════════════════════════════════════════════════
   BACKROOMS RA · EL AULA COMO HUB Y LOS MUNDOS QUE LA INVADEN
   ────────────────────────────────────────────────────────────────────
   · HUB (#world_1): el aula se vuelve Backrooms: luz amarillenta,
     paneles fluorescentes en el techo, zumbido… Cuatro PORTALES cuelgan
     de las paredes reales. El Capitán Clark recorre la clase y la pistola
     de flores espera encima de la mesa más grande.
   · Al cruzar un portal (acercándote o pellizcándolo), ese MUNDO INVADE el
     aula: sus objetos aparecen colocados donde caben de verdad (huecos del
     suelo, paredes, mesas) y el portal de vuelta queda en la misma pared.
       ⛽ Sala Gasolinera  · suelo synthwave, el coche, la gasolinera en
                             maqueta sobre una mesa, música de Kavinsky
       ⛩️ Japanese Period  · torii, cerezo hasta el techo, lluvia de pétalos
       🔦 Strange World    · el abecedario de luces en la pared, esporas,
                             raíces y la sala teñida de rojo
       🛣️ Carretera Perdida · la carretera cruzando el aula, la máquina
                             expendedora y las vallas de peligro
   · Volver: el portal de vuelta o el menú de la muñeca (🏠 Volver al hub).
   ════════════════════════════════════════════════════════════════════ */
(function () {
  if (!window.AFRAME || !window.THREE) return;
  const V3 = THREE.Vector3, GR = THREE.MathUtils.degToRad;

  window.RA_EMOJI = { '#world_1': '', '#world_2': '⛽', '#world_3': '⛩️', '#world_4': '🔦', '#world_5': '🛣️' };
  const MUNDOS = window.RA_MUNDOS = {
    '#world_2': { nombre: 'Sala Gasolinera', emoji: '⛽', color: '#aa55ff', img: 'img/gasolinera.jpg' },
    '#world_3': { nombre: 'Japanese Period', emoji: '⛩️', color: '#00ff88', img: 'img/japon.jpg' },
    '#world_4': { nombre: 'Strange World', emoji: '🔦', color: '#ff2200', img: 'img/stranger.jpg' },
    '#world_5': { nombre: 'Carretera Perdida', emoji: '🛣️', color: '#f0e68c', img: 'img/carretera.jpg' }
  };
  const ORDEN = ['#world_2', '#world_3', '#world_4', '#world_5'];

  /* ───────── utilidades ───────── */
  function ent(tag, attrs, padre) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (padre) padre.appendChild(e);
    return e;
  }
  const pos = (x, y, z) => `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`;
  const yawDe = (n) => Math.atan2(n[0], n[1]);          // +Z del objeto mirando hacia n
  const lejosDe = (p, lista, d) => lista.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > d);
  function lienzo(w, h, pintar) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    pintar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  /* Escala un GLB a su tamaño en el aula y lo apoya en el suelo (y = 0) */
  AFRAME.registerComponent('encajar', {
    schema: { alto: { default: 0 }, largo: { default: 0 }, huella: { default: 0 } },
    init: function () { this.el.addEventListener('model-loaded', () => this.ajustar()); },
    ajustar: function () {
      const o = this.el.getObject3D('mesh'); if (!o) return;
      o.position.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(this.el.object3D.matrixWorld).invert();
      const caja = new THREE.Box3().setFromObject(o).applyMatrix4(inv), t = caja.getSize(new V3()), c = caja.getCenter(new V3());
      const d = this.data, ancho = Math.max(t.x, t.z, 0.001);
      let s = 1;
      if (d.alto) s = d.alto / Math.max(t.y, 0.001);
      if (d.largo) s = d.largo / ancho;
      if (d.huella) s = d.alto ? Math.min(s, d.huella / ancho) : d.huella / ancho;
      o.scale.setScalar(s);
      o.position.set(-c.x * s, -caja.min.y * s, -c.z * s);
    }
  });

  /* ═════════════ DISPOSICIÓN: dónde va cada cosa en ESTA aula ═════════════ */
  function disponer() {
    const D = { portales: {}, pistola: null, mesaPistola: null };
    const huecos = SALA.huecos || [];
    const alto = Math.min(1.45, SALA.techo - 0.85);
    const juntar = (exigente) => {
      const cand = [];
      SALA.paredes.forEach((p, ip) => {
        const L = p.largo; if (L < 1.3) return;
        const dx = (p.b[0] - p.a[0]) / L, dz = (p.b[1] - p.a[1]) / L;
        for (let u = 0.65; u <= L - 0.65; u += 0.3) {
          const x = p.a[0] + dx * u, z = p.a[1] + dz * u;
          if (!lejosDe([x, z], huecos, 0.9)) continue;
          const hol = SALA.holgura(x + p.n[0] * 0.75, z + p.n[1] * 0.75);
          if (exigente && hol < 0.3) continue;
          // la pizarra: centro de la pared del fondo (la que mira al origen)
          if (exigente && p.n[1] > 0.8 && Math.abs(x - SALA.centro[0]) < 1.6) continue;
          cand.push({ x, z, n: p.n, pared: ip, hol });
        }
      });
      return cand;
    };
    let cand = juntar(true); if (cand.length < 4) cand = juntar(false);
    const elegidos = [];
    if (cand.length) {
      // el primero: el más lejano de la marca; luego, siempre el más alejado de los ya elegidos
      cand.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
      elegidos.push(cand[0]);
      while (elegidos.length < 4 && elegidos.length < cand.length) {
        let mejor = null, dm = -1;
        cand.forEach((c) => {
          if (elegidos.includes(c)) return;
          const d = Math.min(...elegidos.map((e) => Math.hypot(e.x - c.x, e.z - c.z))) + c.hol * 0.3;
          if (d > dm) { dm = d; mejor = c; }
        });
        elegidos.push(mejor);
      }
      // reparto estable: por ángulo alrededor del centro del aula
      elegidos.sort((a, b) => Math.atan2(a.x - SALA.centro[0], a.z - SALA.centro[1]) - Math.atan2(b.x - SALA.centro[0], b.z - SALA.centro[1]));
    }
    ORDEN.forEach((id, k) => {
      let c = elegidos[k];
      if (!c) {   // sin paredes (aula provisional): en círculo alrededor del centro
        const a = k / 4 * Math.PI * 2 + Math.PI / 4, r = 2.6;
        const x = SALA.centro[0] + Math.sin(a) * r, z = SALA.centro[1] + Math.cos(a) * r;
        c = { x, z, n: [-Math.sin(a), -Math.cos(a)] };
      }
      D.portales[id] = { x: c.x + c.n[0] * 0.06, y: alto, z: c.z + c.n[1] * 0.06, n: c.n, yaw: yawDe(c.n) };
    });
    // PISTOLA: encima de la mesa más cercana a la marca (o en un hueco del suelo)
    const mesas = SALA.mesas.filter((m) => m.y > 0.5 && m.y < 1.2 && m.area > 0.25);
    mesas.sort((a, b) => Math.hypot(a.c[0], a.c[1]) - Math.hypot(b.c[0], b.c[1]));
    if (mesas.length) { D.mesaPistola = mesas[0]; D.pistola = { x: mesas[0].c[0], y: mesas[0].y + 0.2, z: mesas[0].c[1] }; }
    else {
      const h = SALA.huecosSuelo({ min: 0.35, evitar: [[0, 0]], lejos: 1.3 })[0];
      D.pistola = h ? { x: h.x, y: 1.0, z: h.z } : { x: 0, y: 1.0, z: -1.5 };
    }
    D.evitar = [[0, 0], [0, -0.8]].concat(ORDEN.map((id) => [D.portales[id].x + D.portales[id].n[0] * 0.8, D.portales[id].z + D.portales[id].n[1] * 0.8]).concat([[D.pistola.x, D.pistola.z]]));
    RA.disposicion = D;
    if (window.PISTOLA_CFG) PISTOLA_CFG.sitio = D.pistola;
    construirHub(D);
    document.dispatchEvent(new CustomEvent('disposicion-lista'));
    // si estabas dentro de un mundo, se rehace en su sitio nuevo
    if (MR.mundoActual !== '#world_1') { const id = MR.mundoActual; destruirMundo(id); construirMundo(id); }
  }
  document.addEventListener('sala-lista', disponer);

  /* ═════════════ PORTALES ═════════════ */
  AFRAME.registerComponent('portal-ra', {
    schema: { destino: { default: '#world_1' }, color: { default: '#f0e68c' }, img: { default: '' }, texto: { default: '' }, forma: { default: 'anillo' } },
    init: function () {
      const d = this.data, el = this.el;
      el.classList.add('clickable');
      if (d.forma === 'anillo') {
        ent('a-torus', { radius: 0.55, 'radius-tubular': 0.035, 'segments-tubular': 64, material: `color: ${d.color}; emissive: ${d.color}; emissiveIntensity: 2` }, el);
        this.halo = ent('a-torus', { radius: 0.6, 'radius-tubular': 0.012, 'segments-tubular': 64, material: `shader: flat; color: ${d.color}; transparent: true; opacity: 0.5` }, el);
      }
      // disco con la vista del mundo
      if (d.img) {
        this.disco = ent('a-circle', { radius: d.forma === 'anillo' ? 0.52 : 0.6, segments: 48, position: d.forma === 'anillo' ? '0 0 0.005' : '0 1.1 0.02',
          material: `shader: flat; src: url(${d.img}); transparent: true; opacity: 0.92; side: double` }, el);
      } else {
        // portal de vuelta: remolino de luz
        this.disco = ent('a-circle', { radius: d.forma === 'anillo' ? 0.52 : 0.6, segments: 48, position: d.forma === 'anillo' ? '0 0 0.005' : '0 1.1 0.02',
          material: `shader: flat; color: ${d.color}; transparent: true; opacity: 0.35; side: double` }, el);
      }
      if (d.texto) ent('a-entity', { position: d.forma === 'anillo' ? '0 0.78 0.02' : '0 2.35 0.05', 'etiqueta-viva': `text: ${d.texto}; width: 1.0; height: 0.17; borde: ${d.color}` }, el);
      this.armado = false; this.tCreado = performance.now();
    },
    entrar: function () {
      if (!MR.visible3D(this.el.object3D) || performance.now() - this.tCreado < 1200) return;
      this.armado = false;
      const destino = this.data.destino;
      MR.fundido(() => goWorld(destino));
    },
    tick: function (t) {
      if (!this.el.object3D.visible || !MR.visible3D(this.el.object3D)) return;
      if (this.halo) { const s = 1 + Math.sin(t / 300) * 0.04; this.halo.object3D.scale.set(s, s, s); }
      if (this.disco) this.disco.object3D.rotation.z = t / 4000;
      // entrar acercándose: a menos de 45 cm del centro del portal (para la pared vale con tocarla)
      const h = MR.cabezaLocal(), o = this.el.object3D, c = this.disco ? this.disco.object3D.getWorldPosition(new V3()).applyMatrix4(SALA.inversa()) : o.position;
      const d = Math.hypot(h.x - c.x, h.z - c.z);
      if (d > 1.1) this.armado = true;                 // hay que alejarse antes (al volver apareces justo delante)
      if (this.armado && d < 0.45) this.entrar();
    }
  });
  AFRAME.registerComponent('portal-clic', { init: function () { this.el.addEventListener('click', () => { const p = this.el.components['portal-ra']; if (p) p.entrar(); }); } });

  /* ═════════════ HUB: el aula como Backrooms ═════════════ */
  function construirHub(D) {
    const cont = document.querySelector('#portales');
    cont.innerHTML = '';
    ORDEN.forEach((id) => {
      const p = D.portales[id], m = MUNDOS[id];
      ent('a-entity', { position: pos(p.x, p.y, p.z), rotation: `0 ${THREE.MathUtils.radToDeg(p.yaw).toFixed(1)} 0`,
        'portal-ra': `destino: ${id}; color: ${m.color}; img: ${m.img}; texto: ${m.emoji} ${m.nombre}`, 'portal-clic': '' }, cont);
    });
    const techo = document.querySelector('#techoHub');
    if (techo) techo.setAttribute('paneles-techo', 'v', SALA.version);
  }

  /* Paneles fluorescentes en el techo real (solo dentro del aula) */
  AFRAME.registerComponent('paneles-techo', {
    schema: { v: { default: 0 } },
    update: function () {
      if (this.malla) { this.el.object3D.remove(this.malla); this.malla.geometry.dispose(); }
      const centros = [];
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      SALA.suelo.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
      for (let x = x0 + 1.0; x < x1 - 0.6; x += 2.2) for (let z = z0 + 1.0; z < z1 - 0.5; z += 1.8)
        if (SALA.dentro(x, z) && SALA.dentro(x - 0.7, z) && SALA.dentro(x + 0.7, z)) centros.push([x, z]);
      if (!centros.length) return;
      const geo = new THREE.PlaneGeometry(1.2, 0.6); geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: 0xfffbe0, side: THREE.DoubleSide });
      const m = this.malla = new THREE.InstancedMesh(geo, mat, centros.length);
      const M = new THREE.Matrix4(), y = SALA.techo - 0.02;
      centros.forEach(([x, z], i) => { M.makeTranslation(x, y, z); m.setMatrixAt(i, M); m.setColorAt(i, new THREE.Color(0xfffbe0)); });
      m.instanceMatrix.needsUpdate = true;
      this.el.object3D.add(m);
      this.n = centros.length; this.apagado = -1; this.tFin = 0;
    },
    tick: function (t) {
      if (!this.malla) return;
      // de vez en cuando un fluorescente parpadea
      if (this.apagado < 0 && Math.random() < 0.004) { this.apagado = Math.floor(Math.random() * this.n); this.tFin = t + 250 + Math.random() * 600; }
      if (this.apagado >= 0) {
        const on = t > this.tFin || Math.random() < 0.3;
        this.malla.setColorAt(this.apagado, new THREE.Color(on ? 0xfffbe0 : 0x555544));
        this.malla.instanceColor.needsUpdate = true;
        if (t > this.tFin) this.apagado = -1;
      }
    }
  });

  /* ═════════════ CAMBIO DE MUNDO ═════════════ */
  const AMBIENTE = {
    '#world_1': { tinte: ['#ffe08a', 0.10, 0.4], musica: ['audio/warm-nights.mp3', 0.35], amb: ['audio/zumbido.mp3', 0.18] },
    '#world_2': { tinte: ['#7a2bff', 0.12, 0], musica: ['audio/musica_gasolinera.mp3', 0.45], amb: null },
    '#world_3': { tinte: ['#ffb7d0', 0.08, 0], musica: ['audio/musica_japon.mp3', 0.45], amb: null },
    '#world_4': { tinte: ['#ff1a00', 0.17, 1], musica: ['audio/musica_stranger.mp3', 0.45], amb: null },
    '#world_5': { tinte: ['#3a1aff', 0.12, 0], musica: null, amb: null }      // la música, con la máquina expendedora
  };
  function aplicarAmbiente(id) {
    const a = AMBIENTE[id] || {};
    if (a.tinte) RA.tinte(a.tinte[0], a.tinte[1], a.tinte[2]); else RA.tinte(null, 0);
    RA.sonar('musica', a.musica ? a.musica[0] : null, a.musica && a.musica[1]);
    RA.sonar('amb', a.amb ? a.amb[0] : null, a.amb && a.amb[1]);
  }
  RA.aplicarAmbiente = aplicarAmbiente;

  window.goWorld = function (id) {
    const antes = MR.mundoActual;
    if (id !== antes) {
      if (antes !== '#world_1') destruirMundo(antes);
      MR.mundoActual = id;
      document.querySelector('#world_1').object3D.visible = id === '#world_1';
      if (id !== '#world_1') construirMundo(id);
      RA.sonido('audio/portal_whoosh.mp3', 0.6);
      if (id !== '#world_1') RA.aviso(MUNDOS[id].emoji + ' ' + MUNDOS[id].nombre + ' ha invadido el aula', 3000);
    }
    aplicarAmbiente(id);
    document.querySelector('a-scene').emit('mundo-cambiado', { mundo: id });
  };

  function destruirMundo(id) {
    const w = document.querySelector(id); if (!w) return;
    w.querySelectorAll('[sound]').forEach((e) => { try { e.components.sound.stopSound(); } catch (x) {} });
    w.parentNode.removeChild(w);
  }
  function construirMundo(id) {
    const D = RA.disposicion; if (!D) return;
    const w = ent('a-entity', { id: id.slice(1), 'data-world': '' }, document.querySelector('#mundos'));
    const p = D.portales[id];
    const ctx = { w, D, p, evitar: D.evitar.slice(), ocupado: [] };
    try { CONSTRUIR[id](ctx); } catch (e) { console.error('[ra] error construyendo', id, e); }
  }

  /* Huecos del suelo para este mundo (sin repetir sitio) */
  function hueco(ctx, min, separacion) {
    const lista = SALA.huecosSuelo({ min: min, evitar: ctx.evitar.concat(ctx.ocupado), lejos: separacion || 1.0, separacion: 0.8, max: 20 });
    let h = lista[0];
    if (!h) h = SALA.huecosSuelo({ min: 0.2, evitar: ctx.ocupado, lejos: 0.6 })[0];
    if (!h) h = { x: SALA.centro[0], z: SALA.centro[1], r: 0.4 };
    ctx.ocupado.push([h.x, h.z]);
    return h;
  }
  /* Un trozo de pared libre (lejos del portal de este mundo) */
  function sitioPared(ctx, fondo) {
    let mejor = null, dm = -1;
    SALA.paredes.forEach((s) => {
      for (let u = 0.6; u <= s.largo - 0.6; u += 0.25) {
        const x = s.a[0] + (s.b[0] - s.a[0]) * u / s.largo, z = s.a[1] + (s.b[1] - s.a[1]) * u / s.largo;
        const fx = x + s.n[0] * fondo, fz = z + s.n[1] * fondo;
        if (SALA.holgura(fx, fz) < 0.2 || !lejosDe([x, z], SALA.huecos || [], 0.9)) continue;
        const d = Math.min(Math.hypot(x - ctx.p.x, z - ctx.p.z), ...ctx.ocupado.map((o) => Math.hypot(o[0] - fx, o[1] - fz)).concat([9]));
        if (d > dm) { dm = d; mejor = { x: fx, z: fz, n: s.n, pared: s }; }
      }
    });
    if (mejor) ctx.ocupado.push([mejor.x, mejor.z]);
    return mejor;
  }
  /* Suelo con la forma exacta del aula */
  function sueloForma(ctx, material, y) {
    const forma = new THREE.Shape(SALA.suelo.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(forma); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, material); m.position.y = y || 0.008; m.renderOrder = 1;
    ctx.w.object3D.add(m);
    return m;
  }
  function portalVuelta(ctx, forma) {
    const p = ctx.p;
    const e = ent('a-entity', { position: pos(p.x, forma === 'anillo' ? p.y : 0, p.z), rotation: `0 ${THREE.MathUtils.radToDeg(p.yaw).toFixed(1)} 0`,
      'portal-ra': `destino: #world_1; color: #f0e68c; forma: ${forma}; texto: 🏠 Volver al aula Backrooms`, 'portal-clic': '' }, ctx.w);
    return e;
  }
  function luces(ctx, amb, intAmb, dir, intDir) {
    ent('a-entity', { light: `type: ambient; color: ${amb}; intensity: ${intAmb}` }, ctx.w);
    ent('a-entity', { light: `type: directional; color: ${dir || '#ffffff'}; intensity: ${intDir || 0.8}`, position: '1 4 2' }, ctx.w);
  }

  const CONSTRUIR = {};

  /* ══════════ ⛽ SALA GASOLINERA ══════════ */
  CONSTRUIR['#world_2'] = function (ctx) {
    luces(ctx, '#ffffff', 0.9, '#ffd6f5', 1.0);
    // suelo synthwave (rejilla de neón, un cuadro por metro)
    const tex = lienzo(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = '#ff2bd6'; c.lineWidth = 6; c.shadowColor = '#ff2bd6'; c.shadowBlur = 12;
      c.strokeRect(3, 3, w - 6, h - 6);
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    sueloForma(ctx, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false }));
    // el coche, tan grande como quepa (hasta su tamaño real)
    const h = hueco(ctx, 0.5, 1.3), largo = Math.max(0.9, Math.min(4.0, h.r * 2 * 0.95));
    const coche = ent('a-entity', { 'gltf-model': 'mundos/coche.glb', encajar: `largo: ${largo.toFixed(2)}`, position: pos(h.x, 0, h.z),
      rotation: `0 ${(Math.random() * 360).toFixed(0)} 0`, class: 'clickable', 'data-net': 'coche',
      sound: 'src: url(audio/rotativo.mp3); autoplay: false; loop: true; volume: 4; refDistance: 1.5', 'sound-toggle': '' }, ctx.w);
    ent('a-entity', { position: pos(h.x, Math.min(1.9, largo * 0.45 + 0.4), h.z), 'etiqueta-viva': 'text: 🚗 Pellízcalo · sirena; width: 0.6; height: 0.09; borde: #ff2bd6', 'mira-a-cabeza': '' }, ctx.w);
    // la gasolinera en maqueta, sobre una mesa (no la de la pistola)
    const mesa = SALA.mesas.find((m) => m !== ctx.D.mesaPistola && m.area > 0.3 && m.y < 1.2);
    if (mesa) {
      ent('a-entity', { 'gltf-model': 'mundos/gasolinera.glb', encajar: `huella: ${(Math.min(mesa.ancho, mesa.fondo) * 0.95).toFixed(2)}`,
        position: pos(mesa.c[0], mesa.y, mesa.c[1]), rotation: `0 ${THREE.MathUtils.radToDeg(-mesa.ang).toFixed(0)} 0` }, ctx.w);
    } else {
      const g = hueco(ctx, 0.5);
      ent('a-entity', { 'gltf-model': 'mundos/gasolinera.glb', encajar: `huella: ${Math.min(1.6, g.r * 1.8).toFixed(2)}`, position: pos(g.x, 0, g.z) }, ctx.w);
    }
    // camión de juguete
    const c = hueco(ctx, 0.35);
    ent('a-entity', { 'gltf-model': 'mundos/camion.glb', encajar: `largo: ${Math.min(1.4, c.r * 2).toFixed(2)}`, position: pos(c.x, 0, c.z),
      rotation: `0 ${(Math.random() * 360).toFixed(0)} 0`, class: 'clickable', 'data-net': 'camion',
      sound: 'src: url(audio/camion.mp3); autoplay: false; loop: true; volume: 4; refDistance: 1.5', 'sound-toggle': '' }, ctx.w);
    // neones
    ent('a-entity', { light: 'type: point; color: #ff2bd6; intensity: 2.5; distance: 8', position: pos(SALA.centro[0] - 1.5, SALA.techo - 0.4, SALA.centro[1]) }, ctx.w);
    ent('a-entity', { light: 'type: point; color: #22e6ff; intensity: 2.5; distance: 8', position: pos(SALA.centro[0] + 1.5, SALA.techo - 0.4, SALA.centro[1]) }, ctx.w);
    portalVuelta(ctx, 'anillo');
  };

  /* ══════════ ⛩️ JAPANESE PERIOD ══════════ */
  CONSTRUIR['#world_3'] = function (ctx) {
    luces(ctx, '#e8fff8', 1.0, '#ffffff', 0.9);
    // cerezo hasta el techo
    const h = hueco(ctx, 0.6, 2.4);   // lejos del torii: la copa es ancha
    ent('a-entity', { 'gltf-model': 'modelos/cerezo_opt.glb', encajar: `alto: ${(SALA.techo - 0.15).toFixed(2)}; huella: ${Math.max(1.2, h.r * 2.2).toFixed(2)}`,
      position: pos(h.x, 0, h.z) }, ctx.w);
    // pétalos cayendo por toda el aula
    ent('a-entity', { 'lluvia-petalos': '' }, ctx.w);
    // farolillos de piedra con luz cálida
    for (let k = 0; k < 2; k++) {
      const f = hueco(ctx, 0.3, 1.0);
      ent('a-entity', { 'gltf-model': 'modelos/farol_opt.glb', encajar: 'alto: 0.9; huella: 0.5', position: pos(f.x, 0, f.z) }, ctx.w);
      ent('a-entity', { light: 'type: point; color: #ffb347; intensity: 1.6; distance: 3', position: pos(f.x, 0.8, f.z) }, ctx.w);
    }
    // el pozo con el mensaje (pellízcalo)
    const pz = hueco(ctx, 0.45, 1.0);
    ent('a-entity', { 'gltf-model': 'modelos/pozo_opt.glb', encajar: 'alto: 1.0; huella: 0.9', position: pos(pz.x, 0, pz.z),
      class: 'clickable', 'click-toggle': 'target: #mensajePozo', 'data-net': 'pozo' }, ctx.w);
    ent('a-entity', { id: 'mensajePozo', visible: 'false', position: pos(pz.x, 1.7, pz.z), 'mira-a-cabeza': '',
      'etiqueta-viva': 'text: 静かな心は水のよう\nShizukana kokoro wa mizu no you\nUn corazón en calma es como el agua; width: 1.1; height: 0.36; bgColor: #2a0d22; textColor: #ffd7f1; borde: #ffb7e8' }, ctx.w);
    ent('a-entity', { position: pos(pz.x, 1.25, pz.z), 'etiqueta-viva': 'text: ⛲ Pellizca el pozo; width: 0.5; height: 0.08; borde: #ffb7e8', 'mira-a-cabeza': '' }, ctx.w);
    // MAQUETAS sobre las mesas (la de la pistola se deja libre): templo, buda, casita, montaña
    const mesas = SALA.mesas.filter((m) => m !== ctx.D.mesaPistola && m.y < 1.25 && m.area > 0.2);
    const maquetas = [['templo_opt', 0.95, 0.9], ['buda_opt', 0.6, 0.7], ['casita_opt', 0.9, 0.6], ['mountain_opt', 0.95, 0.5]];
    maquetas.forEach(([nombre, fr, alto], k) => {
      const m = mesas[k];
      if (m) ent('a-entity', { 'gltf-model': `modelos/${nombre}.glb`, encajar: `alto: ${alto}; huella: ${(Math.min(m.ancho, m.fondo) * fr).toFixed(2)}`,
        position: pos(m.c[0], m.y, m.c[1]), rotation: `0 ${(THREE.MathUtils.radToDeg(-m.ang) + 180).toFixed(0)} 0` }, ctx.w);
      else { const f = hueco(ctx, 0.4, 1.0); ent('a-entity', { 'gltf-model': `modelos/${nombre}.glb`, encajar: `alto: ${alto + 0.3}; huella: 0.8`, position: pos(f.x, 0, f.z) }, ctx.w); }
    });
    // el samurái hace guardia junto al torii
    {
      const tx = -ctx.p.n[1], tz = ctx.p.n[0];
      let sx = ctx.p.x + ctx.p.n[0] * 0.7 + tx * 1.5, sz = ctx.p.z + ctx.p.n[1] * 0.7 + tz * 1.5;
      if (SALA.holgura(sx, sz) < 0.3) { sx = ctx.p.x + ctx.p.n[0] * 0.7 - tx * 1.5; sz = ctx.p.z + ctx.p.n[1] * 0.7 - tz * 1.5; }
      if (SALA.holgura(sx, sz) < 0.3) { const f = hueco(ctx, 0.4, 1.0); sx = f.x; sz = f.z; } else ctx.ocupado.push([sx, sz]);
      ent('a-entity', { 'gltf-model': 'modelos/samurai_opt.glb', encajar: 'alto: 1.8; huella: 1.0', position: pos(sx, 0, sz),
        rotation: `0 ${THREE.MathUtils.radToDeg(yawDe(ctx.p.n)).toFixed(0)} 0` }, ctx.w);
    }
    // la tienda (puesto) si hay un hueco amplio
    { const f = hueco(ctx, 0.7, 1.2); ent('a-entity', { 'gltf-model': 'modelos/tienda_opt.glb', encajar: `alto: ${Math.min(2.2, SALA.techo - 0.4).toFixed(2)}; huella: ${Math.min(1.8, f.r * 2).toFixed(2)}`,
      position: pos(f.x, 0, f.z), rotation: `0 ${(Math.random() * 360).toFixed(0)} 0` }, ctx.w); }
    // la cascada contra una pared libre
    { const c = sitioPared(ctx, 0.45);
      if (c) ent('a-entity', { 'gltf-model': 'modelos/cascada_opt.glb', encajar: `alto: ${Math.min(2.3, SALA.techo - 0.3).toFixed(2)}; huella: 1.4`,
        position: pos(c.x, 0, c.z), rotation: `0 ${THREE.MathUtils.radToDeg(yawDe(c.n)).toFixed(0)} 0` }, ctx.w); }
    // flores y hierba por el suelo
    for (let k = 0; k < 3; k++) { const f = hueco(ctx, 0.3, 0.8); ent('a-entity', { 'gltf-model': 'modelos/flores_opt.glb', encajar: 'alto: 0.45; huella: 0.6', position: pos(f.x, 0, f.z), rotation: `0 ${k * 120} 0` }, ctx.w); }
    for (let k = 0; k < 3; k++) { const f = hueco(ctx, 0.3, 0.8); ent('a-entity', { 'gltf-model': 'modelos/grass_opt.glb', encajar: 'alto: 0.35; huella: 0.7', position: pos(f.x, 0, f.z), rotation: `0 ${k * 90} 0` }, ctx.w); }
    // farolillos de papel colgando del techo
    for (let k = 0; k < 2; k++) { const f = hueco(ctx, 0.3, 0.6); ent('a-entity', { 'gltf-model': 'modelos/farolillos_opt.glb', encajar: 'alto: 0.6; huella: 1.2', position: pos(f.x, SALA.techo - 0.75, f.z), rotation: `0 ${k * 70} 0` }, ctx.w); }
    // el techo se abre al cielo japonés
    ent('a-entity', { 'gltf-model': 'modelos/cielo_jp_opt.glb', 'cielo-techo': '', position: pos(SALA.centro[0], 0, SALA.centro[1]) }, ctx.w);
    // torii de vuelta (pegado a la pared del portal)
    const t = portalVuelta(ctx, 'torii');
    t.innerHTML += `
      <a-box position="-0.85 1.2 0" width="0.18" height="2.4" depth="0.18" material="color: #b30000"></a-box>
      <a-box position="0.85 1.2 0" width="0.18" height="2.4" depth="0.18" material="color: #b30000"></a-box>
      <a-box position="0 1.95 0" width="2.0" height="0.16" depth="0.16" material="color: #7a0000"></a-box>
      <a-box position="0 2.3 0" width="2.5" height="0.18" depth="0.2" material="color: #ff2a2a"></a-box>
      <a-torus position="0 1.1 0.05" radius="0.62" radius-tubular="0.03" material="color: #00ffff; emissive: #00ffff; emissiveIntensity: 1.5"
               animation="dur: 4000; loop: true; property: rotation; to: 0 0 360; easing: linear"></a-torus>
      <a-entity light="color: #ff66cc; distance: 4; intensity: 1.5; type: point" position="0 1.6 0.5"></a-entity>`;
  };

  /* Cielo en el techo: la cúpula del cielo se recorta por encima del techo real,
     así parece que el techo se ha abierto. Se dibuja sin profundidad para que
     el techo real (oclusión) no lo tape. */
  AFRAME.registerComponent('cielo-techo', {
    init: function () {
      this.el.addEventListener('model-loaded', () => {
        const o = this.el.getObject3D('mesh'); if (!o) return;
        o.updateMatrixWorld(true);
        const caja = new THREE.Box3().setFromObject(o), t = caja.getSize(new V3()), c = caja.getCenter(new V3());
        const s = 40 / Math.max(t.x, t.z, 0.01);
        o.scale.setScalar(s); o.position.set(-c.x * s, -c.y * s + SALA.techo, -c.z * s);
        const sc = this.el.sceneEl; if (sc.renderer) sc.renderer.localClippingEnabled = true;
        const w1 = document.querySelector('#sala').object3D; w1.updateMatrixWorld(true);
        const yTecho = new V3(0, SALA.techo - 0.03, 0).applyMatrix4(w1.matrixWorld).y;
        const plano = new THREE.Plane(new V3(0, 1, 0), -yTecho);
        // máscara con la forma del techo: el cielo solo se ve «a través» del techo
        const forma = new THREE.Shape(SALA.suelo.map(([x, z]) => new THREE.Vector2(x, -z)));
        const geo = new THREE.ShapeGeometry(forma); geo.rotateX(-Math.PI / 2);
        const mascara = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
          stencilWrite: true, stencilRef: 2, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
        mascara.position.y = SALA.techo - 0.02; mascara.renderOrder = -60; mascara.frustumCulled = false;
        this.el.parentNode.object3D.add(mascara); this.mascara = mascara;
        o.traverse((n) => {
          if (!n.isMesh) return;
          (Array.isArray(n.material) ? n.material : [n.material]).forEach((m) => {
            m.clippingPlanes = [plano]; m.side = THREE.DoubleSide; m.depthTest = false; m.depthWrite = false;
            m.stencilWrite = true; m.stencilRef = 2; m.stencilFunc = THREE.EqualStencilFunc; m.needsUpdate = true;
          });
          n.renderOrder = -50; n.frustumCulled = false;
        });
      });
    }
  });

  /* Pétalos de cerezo cayendo por el aula (solo dentro del suelo) */
  AFRAME.registerComponent('lluvia-petalos', {
    init: function () {
      const N = 280, geo = new THREE.PlaneGeometry(0.05, 0.032);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffb7c5, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      this.m = new THREE.InstancedMesh(geo, mat, N); this.m.frustumCulled = false;
      this.p = []; const col = [0xffb7c5, 0xffd1dc, 0xff9fb0, 0xffffff];
      for (let i = 0; i < N; i++) { this.p.push(this.nuevo({}, true)); this.m.setColorAt(i, new THREE.Color(col[i % 4])); }
      this.el.object3D.add(this.m); this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    },
    nuevo: function (p, alAzar) {
      let x, z, n = 0;
      do { x = SALA.centro[0] + (Math.random() - 0.5) * 12; z = SALA.centro[1] + (Math.random() - 0.5) * 12; } while (!SALA.dentro(x, z) && ++n < 40);
      return Object.assign(p, { x, z, y: alAzar ? Math.random() * SALA.techo : SALA.techo - 0.05, v: 0.25 + Math.random() * 0.3, f: Math.random() * 6, r: Math.random() * 6 });
    },
    tick: function (t, dt) {
      const s = Math.min(0.05, (dt || 16) / 1000), T = t / 1000;
      this.p.forEach((p, i) => {
        p.y -= p.v * s; p.r += s * 2;
        if (p.y < 0.01) this.nuevo(p, false);
        const ox = Math.sin(T * 1.3 + p.f) * 0.25, oz = Math.cos(T * 1.1 + p.f) * 0.25;
        this.e.set(p.r, p.r * 0.7, p.r * 0.3); this.q.setFromEuler(this.e);
        this.M.compose(new V3(p.x + ox, p.y, p.z + oz), this.q, new V3(1, 1, 1));
        this.m.setMatrixAt(i, this.M);
      });
      this.m.instanceMatrix.needsUpdate = true;
    }
  });

  /* ══════════ 🔦 STRANGE WORLD ══════════ */
  CONSTRUIR['#world_4'] = function (ctx) {
    luces(ctx, '#ff6a4d', 0.6, '#ff2200', 0.8);
    // la pared más larga, lejos del portal: el abecedario de luces
    let mejor = null, sc = -1;
    SALA.paredes.forEach((s) => {
      const mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2;
      // la pared de la pizarra (la que mira hacia la marca), solo si no hay otra
      const v = s.largo + Math.min(3, Math.hypot(mx - ctx.p.x, mz - ctx.p.z)) * 0.8 - (s.n[1] > 0.8 ? 6 : 0);
      if (v > sc) { sc = v; mejor = s; }
    });
    if (mejor) {
      const s = mejor, dx = (s.b[0] - s.a[0]) / s.largo, dz = (s.b[1] - s.a[1]) / s.largo;
      const ancho = Math.min(3.4, s.largo - 0.6);
      // centro: lo más lejos posible del portal dentro de la pared
      let u = s.largo / 2;
      const up = (ctx.p.x - s.a[0]) * dx + (ctx.p.z - s.a[1]) * dz, dp = Math.abs((ctx.p.x - s.a[0]) * s.n[0] + (ctx.p.z - s.a[1]) * s.n[1]);
      if (dp < 0.3 && up > -0.5 && up < s.largo + 0.5) u = up < s.largo / 2 ? Math.max(u, up + 0.9 + ancho / 2) : Math.min(u, up - 0.9 - ancho / 2);
      u = Math.max(ancho / 2 + 0.2, Math.min(s.largo - ancho / 2 - 0.2, u));
      const x = s.a[0] + dx * u + s.n[0] * 0.03, z = s.a[1] + dz * u + s.n[1] * 0.03;
      ent('a-entity', { position: pos(x, Math.min(1.5, SALA.techo - 1.0), z), rotation: `0 ${THREE.MathUtils.radToDeg(yawDe(s.n)).toFixed(1)} 0`,
        'luces-abecedario': `ancho: ${ancho.toFixed(2)}` }, ctx.w);
    }
    ent('a-entity', { esporas: '' }, ctx.w);
    ent('a-entity', { zarcillos: `x: ${ctx.p.x}; z: ${ctx.p.z}` }, ctx.w);
    // puerta del revés (de vuelta)
    const g = portalVuelta(ctx, 'grieta');
    g.innerHTML += `
      <a-cylinder position="-0.8 1.1 0" radius="0.12" height="2.3" rotation="0 0 8" material="color: #1a0505; roughness: 1"></a-cylinder>
      <a-cylinder position="0.8 1.1 0" radius="0.12" height="2.3" rotation="0 0 -8" material="color: #1a0505; roughness: 1"></a-cylinder>
      <a-box position="0 2.25 0" width="2.2" height="0.2" depth="0.2" material="color: #3a0000; emissive: #b30000; emissiveIntensity: 0.6"></a-box>
      <a-sphere radius="0.28" position="0 1.1 0.1" material="opacity: 0.85; transparent: true; color: #8a0303; emissive: #ff1a1a; emissiveIntensity: 2.2"
                animation="dir: alternate; dur: 700; loop: true; property: scale; to: 1.4 1.4 1.4"></a-sphere>
      <a-torus position="0 1.1 0.05" radius="0.68" radius-tubular="0.04" material="color: #ff3300; emissive: #ff3300; emissiveIntensity: 1.8"
               animation="dur: 6000; loop: true; property: rotation; to: 0 0 -360; easing: linear"></a-torus>
      <a-entity light="type: point; color: #ff2200; intensity: 1.2; distance: 4" position="0 1.4 0.6"></a-entity>`;
  };

  /* El abecedario de Joyce: letras pintadas y una bombilla sobre cada una.
     Cada pocos segundos las luces deletrean un mensaje. */
  AFRAME.registerComponent('luces-abecedario', {
    schema: { ancho: { default: 3 } },
    init: function () {
      const W = this.data.ancho, H = W * 0.36, filas = ['ABCDEFGH', 'IJKLMNOPQ', 'RSTUVWXYZ'];
      const tex = lienzo(1024, Math.round(1024 * H / W), (c, w, h) => {
        // papel pintado de flores, como en casa de los Byers (se ve sobre cualquier pared)
        c.fillStyle = '#d9cfae'; c.fillRect(0, 0, w, h);
        for (let k = 0; k < 140; k++) {
          const x = (k % 14) * w / 14 + (Math.floor(k / 14) % 2) * w / 28, y = Math.floor(k / 14) * h / 10 + 10;
          c.fillStyle = 'rgba(150,110,80,0.25)'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
          c.fillStyle = 'rgba(90,120,70,0.25)'; c.fillRect(x - 1, y + 7, 2, 10);
        }
        const g = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,20,10,0.35)');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle';
        filas.forEach((f, r) => [...f].forEach((L, i) => {
          const x = w * (i + 0.5) / f.length, y = h * (r + 0.62) / 3;
          c.save(); c.translate(x, y); c.rotate((Math.sin(i * 7.3 + r) * 0.12)); c.font = `bold ${Math.round(h / 5.2)}px "Comic Sans MS", "Chalkboard SE", cursive`;
          c.fillText(L, 0, 0); c.restore();
        }));
      });
      const plano = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.08, H * 1.1), new THREE.MeshBasicMaterial({ map: tex }));
      this.el.object3D.add(plano);
      const colores = [0xff2a2a, 0x33ff66, 0x3399ff, 0xffd23f, 0xff8c1a, 0xff5ce1];
      this.bombillas = {}; const puntosCable = [];
      filas.forEach((f, r) => {
        const fila = [];
        [...f].forEach((L, i) => {
          const x = -W / 2 + W * (i + 0.5) / f.length, y = H / 2 - H * (r + 0.25) / 3;
          const col = colores[(i + r * 3) % colores.length];
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
          b.position.set(x, y, 0.04); b.userData.col = new THREE.Color(col);
          this.el.object3D.add(b); this.bombillas[L] = b; fila.push(new V3(x, y + 0.03, 0.035));
        });
        // cable con caída entre bombillas
        const pts = [];
        for (let k = 0; k < fila.length - 1; k++) for (let s = 0; s <= 6; s++) { const p = fila[k].clone().lerp(fila[k + 1], s / 6); p.y -= Math.sin(s / 6 * Math.PI) * 0.035; pts.push(p); }
        puntosCable.push(pts);
      });
      puntosCable.forEach((pts) => this.el.object3D.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x0d1a0d }))));
      this.mensajes = ['CORRE', 'ESTA AQUI', 'COLOMBINE', 'AYUDA', 'DETRAS DE TI'];
      this.siguiente = performance.now() + 4000; this.deletreo = null;
    },
    tick: function (t) {
      const ahora = performance.now();
      if (!this.deletreo && ahora > this.siguiente) {
        const msg = this.mensajes[Math.floor(Math.random() * this.mensajes.length)].replace(/ /g, '');
        this.deletreo = { msg, t0: ahora };
      }
      let activa = null;
      if (this.deletreo) {
        const k = Math.floor((ahora - this.deletreo.t0) / 900);
        if (k >= this.deletreo.msg.length + 1) { this.deletreo = null; this.siguiente = ahora + 7000 + Math.random() * 6000; }
        else activa = this.deletreo.msg[k];
      }
      Object.entries(this.bombillas).forEach(([L, b], i) => {
        let f;
        if (this.deletreo) f = L === activa ? 1.6 : 0.08;
        else f = 0.55 + Math.sin(t / 140 + i * 1.7) * 0.25 + (Math.random() < 0.02 ? -0.4 : 0);
        b.material.color.copy(b.userData.col).multiplyScalar(Math.max(0.05, f));
        b.scale.setScalar(L === activa ? 1.5 : 1);
      });
    }
  });

  /* Esporas del Mundo del Revés flotando por el aula */
  AFRAME.registerComponent('esporas', {
    init: function () {
      const N = 220, p = new Float32Array(N * 3); this.v = [];
      for (let i = 0; i < N; i++) {
        let x, z, n = 0;
        do { x = SALA.centro[0] + (Math.random() - 0.5) * 12; z = SALA.centro[1] + (Math.random() - 0.5) * 12; } while (!SALA.dentro(x, z) && ++n < 40);
        p.set([x, Math.random() * SALA.techo, z], i * 3);
        this.v.push([(Math.random() - 0.5) * 0.06, 0.02 + Math.random() * 0.05, (Math.random() - 0.5) * 0.06]);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8d8d0, size: 0.025, transparent: true, opacity: 0.8, depthWrite: false }));
      this.pts.frustumCulled = false; this.el.object3D.add(this.pts);
    },
    tick: function (t, dt) {
      const s = Math.min(0.05, (dt || 16) / 1000), a = this.pts.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) + this.v[i][1] * s;
        if (y > SALA.techo) y = 0.05;
        a.setXYZ(i, a.getX(i) + this.v[i][0] * s + Math.sin(t / 1500 + i) * 0.0008, y, a.getZ(i) + this.v[i][2] * s);
      }
      a.needsUpdate = true;
    }
  });

  /* Raíces oscuras que salen del portal y reptan por el suelo */
  AFRAME.registerComponent('zarcillos', {
    schema: { x: { default: 0 }, z: { default: 0 } },
    init: function () {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2a0606, roughness: 1, emissive: 0x200000 });
      for (let k = 0; k < 9; k++) {
        const pts = []; let x = this.data.x, z = this.data.z, a = Math.random() * Math.PI * 2;
        const largo = 1.2 + Math.random() * 2.2;
        for (let s = 0; s <= 8; s++) {
          pts.push(new V3(x, 0.03 + Math.random() * 0.03, z));
          a += (Math.random() - 0.5) * 0.9;
          const nx = x + Math.cos(a) * largo / 8, nz = z + Math.sin(a) * largo / 8;
          if (SALA.dentro(nx, nz)) { x = nx; z = nz; } else a += Math.PI / 2;
        }
        const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018 + Math.random() * 0.02, 6, false), mat);
        this.el.object3D.add(tubo);
      }
    }
  });

  /* ══════════ 🛣️ CARRETERA PERDIDA ══════════ */
  CONSTRUIR['#world_5'] = function (ctx) {
    luces(ctx, '#7b5cff', 0.8, '#ffca82', 0.9);
    // la carretera atraviesa el aula a lo largo
    carretera(ctx);
    // máquina expendedora contra una pared (pellízcala: música)
    const m = sitioPared(ctx, 0.45) || Object.assign(hueco(ctx, 0.5), { n: [0, 1] });
    const maq = ent('a-entity', { position: pos(m.x, 0, m.z), rotation: `0 ${THREE.MathUtils.radToDeg(yawDe(m.n)).toFixed(1)} 0` }, ctx.w);
    ent('a-entity', { 'gltf-model': 'mundos/expendedora.glb', encajar: `alto: ${Math.min(1.85, SALA.techo - 0.3).toFixed(2)}`, class: 'clickable', 'data-net': 'maquina',
      sound: 'src: url(audio/musica_carretera.mp3); autoplay: false; loop: true; volume: 6; refDistance: 2', 'sound-toggle': '',
      'al-apuntar': 'target: #textoMaquina' }, maq);
    ent('a-entity', { id: 'textoMaquina', visible: 'false', position: '0 2.15 0.3', 'etiqueta-viva': "text: It's an abandoned vending machine.; width: 1.1; height: 0.14; bgColor: #333333; textColor: #ffffff" }, maq);
    ent('a-entity', { light: 'type: point; color: #ff0000; intensity: 1.5; distance: 3', position: '0 1.4 0.6' }, maq);
    // vallas de peligro (pellízcalas: alarma)
    const v = hueco(ctx, 0.6, 1.2), ang = Math.random() * Math.PI;
    for (let k = -1; k <= 1; k++) {
      const x = v.x + Math.cos(ang) * k * 0.75, z = v.z + Math.sin(ang) * k * 0.75;
      const e = ent('a-entity', { position: pos(x, 0, z), rotation: `0 ${(-THREE.MathUtils.radToDeg(ang) + k * 10).toFixed(0)} 0` }, ctx.w);
      ent('a-entity', { 'gltf-model': 'mundos/valla.glb', encajar: 'alto: 1.05', class: 'clickable', 'data-net': 'valla' + (k + 2),
        sound: 'src: url(audio/alarma_peligro.mp3); autoplay: false; loop: true; volume: 4; refDistance: 1.5', 'sound-toggle': '',
        'al-apuntar': `target: #textoValla${k + 2}` }, e);
      ent('a-entity', { id: 'textoValla' + (k + 2), visible: 'false', position: '0 1.45 0', 'mira-a-cabeza': '',
        'etiqueta-viva': 'text: DANGER! STAY AWAY!; width: 0.8; height: 0.14; bgColor: #3a0000; textColor: #ffd23f' }, e);
    }
    // rotativos azules flotando bajo el techo
    for (let k = 0; k < 3; k++) {
      const r = hueco(ctx, 0.3, 0.8);
      ent('a-entity', { 'gltf-model': 'mundos/rotativo.glb', 'animation-mixer': '', 'boost-emissive': 'gyroColor: #0033ff; spotIntensity: 6',
        encajar: 'huella: 0.35', position: pos(r.x, Math.max(1.7, SALA.techo - 0.7), r.z) }, ctx.w);
    }
    ent('a-entity', { position: pos(m.x, 1.95, m.z), 'etiqueta-viva': 'text: 🎵 Pellizca la máquina; width: 0.6; height: 0.09; borde: #f0e68c', 'mira-a-cabeza': '' }, ctx.w);
    portalVuelta(ctx, 'anillo');
  };

  /* Carretera: franja de asfalto a lo largo del aula, recortada al suelo */
  function carretera(ctx) {
    const pol = SALA.suelo, cx = SALA.centro[0], cz = SALA.centro[1];
    // eje principal del suelo
    let sxx = 0, szz = 0, sxz = 0;
    pol.forEach(([x, z]) => { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); });
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(ang), uz = Math.sin(ang);
    const ancho = 1.6, dentro = (t, o) => SALA.dentro(cx + ux * t - uz * o, cz + uz * t + ux * o);
    let t0 = 0, t1 = 0;
    while (t0 > -15 && dentro(t0 - 0.1, -ancho / 2) && dentro(t0 - 0.1, ancho / 2)) t0 -= 0.1;
    while (t1 < 15 && dentro(t1 + 0.1, -ancho / 2) && dentro(t1 + 0.1, ancho / 2)) t1 += 0.1;
    const largo = t1 - t0; if (largo < 1) return;
    const tex = lienzo(256, 512, (c, w, h) => {
      c.fillStyle = '#2b2b2f'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      c.fillStyle = '#eeeeee'; c.fillRect(8, 0, 8, h); c.fillRect(w - 16, 0, 8, h);
      c.fillStyle = '#ffd23f'; c.fillRect(w / 2 - 5, 30, 10, h / 2 - 60); c.fillRect(w / 2 - 5, h / 2 + 30, 10, h / 2 - 60);
    });
    tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, largo / 3.2);
    const geo = new THREE.PlaneGeometry(ancho, largo); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, depthWrite: false }));
    const tm = (t0 + t1) / 2;
    m.position.set(cx + ux * tm, 0.01, cz + uz * tm);
    m.rotation.y = -ang + Math.PI / 2;
    m.renderOrder = 1;
    ctx.w.object3D.add(m);
  }

  /* Que un cartel mire siempre a quien lo lee */
  AFRAME.registerComponent('mira-a-cabeza', {
    tick: function () {
      const o = this.el.object3D; if (!o.visible) return;
      const h = MR.cabeza(), p = o.getWorldPosition(new V3());
      o.lookAt(new V3(h.x, p.y, h.z));
    }
  });
})();
