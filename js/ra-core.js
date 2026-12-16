/* ════════════════════════════════════════════════════════════════════
   BACKROOMS RA · Meta Quest 3 — núcleo de realidad aumentada
   ────────────────────────────────────────────────────────────────────
   · Todo ocurre en TU AULA (passthrough): no hay pasillos virtuales.
     El aula hace de hub: los portales se cuelgan en las paredes reales y
     el Capitán Clark recorre la clase esquivando mesas y armarios.
   · El Quest 3 aporta el escaneo del aula (Configuración del espacio):
     planos y malla (js/ra-sala.js) y, si está disponible, la profundidad
     en tiempo real: los objetos virtuales quedan TAPADOS por las personas
     y los muebles de verdad (oclusión).
   · ORIGEN COMPARTIDO: para que varios cascos vean todo en el mismo sitio,
     cada uno se pone sobre la misma marca del suelo mirando a la pizarra
     y elige «📍 Calibrar aquí» en el menú de la muñeca. (Si todos empiezan
     la sesión desde esa marca, ya están calibrados.)

   Manos (sin mandos):
   · Mano derecha o izquierda: rayo + PELLIZCO (pulgar-índice) = clic.
   · Palma IZQUIERDA mirando a la cara → menú de muñeca (se toca con el
     índice derecho o con rayo + pellizco).
   · Pistola: gesto de «pistola con los dedos» con la mano derecha.

   Prueba en el ordenador:  index.html?sim=1  (aula simulada, WASD + ratón)
   ════════════════════════════════════════════════════════════════════ */
(function () {
  if (!window.AFRAME || !window.THREE) return;

  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  const params = new URLSearchParams(location.search);

  /* ═════════════ PROFUNDIDAD (oclusión) ═════════════
     A-Frame no sabe pedir la configuración de profundidad: se añade aquí.
     Si el casco no la admite, se vuelve a pedir la sesión sin ella. */
  if (navigator.xr && navigator.xr.requestSession && !navigator.xr._raParche) {
    const original = navigator.xr.requestSession.bind(navigator.xr);
    navigator.xr._raParche = true;
    navigator.xr.requestSession = function (modo, init) {
      init = Object.assign({}, init || {});
      const pide = [].concat(init.requiredFeatures || [], init.optionalFeatures || []).includes('depth-sensing');
      if (modo === 'immersive-ar' && pide && !init.depthSensing && params.get('oclusion') !== '0')
        init.depthSensing = { usagePreference: ['gpu-optimized'], dataFormatPreference: ['luminance-alpha', 'float32', 'unsigned-short'] };
      return original(modo, init).catch((e) => {
        if (!init.depthSensing) throw e;
        console.warn('[ra] sin profundidad (oclusión); se reintenta sin ella', e);
        const sin = Object.assign({}, init); delete sin.depthSensing;
        sin.optionalFeatures = (sin.optionalFeatures || []).filter((f) => f !== 'depth-sensing');
        return original(modo, sin);
      });
    };
  }

  /* ═════════════ MR: lo que esperan los componentes compartidos ═════════════
     (capitan.js, multijugador.js y entrada.js vienen de la versión RM) */
  const escena = () => document.querySelector('a-scene');
  const rigEl = () => document.querySelector('#playerRig');
  const camEl = () => document.querySelector('#camara');
  const camObj = () => { const c = camEl(); return c && (c.getObject3D('camera') || c.object3D); };
  const _q = new Q(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

  const MR = window.MR = {
    estado: 'ra',
    mundoActual: '#world_1',
    menuVisible: false,
    portal: { pos: new V3(), yaw: 0 }
  };
  const RA = window.RA = {
    sim: params.get('sim') === '1',
    activo: false,            // ya se pulsó ENTRAR (gafas o simulación)
    verSala: false,
    disposicion: null         // dónde va cada cosa (lo calcula ra-mundos.js)
  };

  MR.enXR = () => { const s = escena(); return !!(s && s.renderer && s.renderer.xr.isPresenting); };
  MR.enAR = () => { const s = escena(); return !!(s && s.is('ar-mode')); };
  MR.cabeza = function (out) {
    const c = camObj(); out = out || new V3();
    if (!c) return out.set(0, 1.6, 0);
    c.updateMatrixWorld(true);
    return c.getWorldPosition(out);
  };
  // La cabeza en coordenadas COMPARTIDAS (las del aula calibrada)
  MR.cabezaLocal = function (out) { return MR.cabeza(out).applyMatrix4(SALA.inversa()); };
  MR.yawCabeza = function () {
    const c = camObj(); if (!c) return 0;
    c.getWorldQuaternion(_q); _e.setFromQuaternion(_q, 'YXZ');
    return _e.y;
  };
  MR.adelante = function (out) { const y = MR.yawCabeza(); return (out || new V3()).set(-Math.sin(y), 0, -Math.cos(y)); };
  MR.visible3D = function (o) { for (; o; o = o.parent) if (o.visible === false) return false; return true; };
  // En RA no hay teletransporte: la persona es la que camina por el aula
  MR.teleportRig = function () {};
  MR.girar = function () {};

  /* ───────── fundido (velo pegado a la cámara) ───────── */
  let velo = null, veloObjetivo = 0;
  MR.fundido = function (fn) {
    const c = camObj();
    if (!velo && c) {
      velo = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      velo.position.set(0, 0, -0.25); velo.renderOrder = 9999; velo.frustumCulled = false; velo.visible = false; c.add(velo);
    }
    veloObjetivo = 0.85;
    setTimeout(() => { try { fn && fn(); } catch (e) { console.error('[ra] error en la transición', e); } veloObjetivo = 0; }, 260);
  };
  function tickVelo(dt) {
    if (!velo) return;
    const m = velo.material, paso = (dt || 16) / 220;
    if (m.opacity < veloObjetivo) m.opacity = Math.min(veloObjetivo, m.opacity + paso);
    else if (m.opacity > veloObjetivo) m.opacity = Math.max(veloObjetivo, m.opacity - paso * 0.5);
    velo.visible = m.opacity > 0.001;
  }

  /* ───────── TINTE del aula (colorea lo que ves de la sala real) ─────────
     Un velo de color muy suave que se dibuja ANTES que todo lo virtual:
     tiñe el passthrough sin teñir los objetos. */
  let tinte = null;
  RA.tinte = function (color, opacidad, parpadeo) {
    const c = camObj(); if (!c) return;
    if (!tinte) {
      tinte = new THREE.Mesh(new THREE.PlaneGeometry(6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      tinte.position.set(0, 0, -0.3); tinte.frustumCulled = false; c.add(tinte);
    }
    tinte.renderOrder = MR.enAR() ? -100 : 9000;
    tinte.material.color.set(color || '#000');
    tinte.userData = { base: opacidad || 0, parpadeo: parpadeo || 0 };
    tinte.material.opacity = opacidad || 0;
    tinte.visible = !!opacidad;
  };
  function tickTinte(t) {
    if (!tinte || !tinte.visible) return;
    const u = tinte.userData;
    let o = u.base;
    if (u.parpadeo) o *= 1 + Math.sin(t / 90) * 0.15 * u.parpadeo + (Math.random() < 0.01 * u.parpadeo ? 0.8 : 0);
    tinte.material.opacity = Math.min(0.6, o);
  }

  /* ───────── música de fondo y ambiente (sin sonido 3D) ───────── */
  const pistas = {};
  RA.sonar = function (canal, src, volumen) {
    let a = pistas[canal];
    if (!src) { if (a) { a.pause(); a.removeAttribute('src'); a.load(); } delete pistas[canal]; return; }
    if (a && a.dataset.src === src) { a.volume = volumen; if (a.paused) a.play().catch(() => {}); return; }
    if (a) a.pause();
    a = pistas[canal] = new Audio(src);
    a.dataset.src = src; a.loop = true; a.volume = volumen == null ? 0.5 : volumen; a.preload = 'auto';
    a.play().catch(() => {});
  };
  RA.sonido = function (src, volumen) {
    try { const a = new Audio(src); a.volume = volumen == null ? 0.8 : volumen; a.play().catch(() => {}); } catch (e) {}
  };

  /* ───────── avisos flotantes delante de la cara ───────── */
  let aviso = null, tAviso = 0;
  RA.aviso = function (texto, ms) {
    const s = escena(); if (!s) return;
    if (!aviso) {
      aviso = document.createElement('a-entity');
      aviso.setAttribute('etiqueta-viva', 'text: ; width: 0.9; height: 0.12; borde: #f0e68c');
      s.appendChild(aviso);
    }
    aviso.setAttribute('etiqueta-viva', 'text', texto);
    aviso.object3D.visible = true;
    tAviso = performance.now() + (ms || 3500);
    const h = MR.cabeza(), f = MR.adelante();
    aviso.object3D.position.set(h.x + f.x * 1.1, h.y - 0.15, h.z + f.z * 1.1);
    aviso.object3D.lookAt(h);
    const hud = document.getElementById('hud-aviso');
    if (hud) { hud.textContent = texto; hud.style.opacity = 1; clearTimeout(hud._t); hud._t = setTimeout(() => { hud.style.opacity = 0; }, ms || 3500); }
  };
  function tickAviso() {
    if (!aviso || !aviso.object3D.visible) return;
    if (performance.now() > tAviso) { aviso.object3D.visible = false; return; }
    const h = MR.cabeza(), f = MR.adelante(), o = aviso.object3D;
    o.position.lerp(new V3(h.x + f.x * 1.1, h.y - 0.15, h.z + f.z * 1.1), 0.08);
    o.lookAt(h);
  }

  /* ═════════════ ORIGEN COMPARTIDO (calibración) ═════════════ */
  RA.aplicarOrigen = function () {
    const s = document.querySelector('#sala'); if (!s) return;
    s.object3D.position.copy(SALA.origen.pos);
    s.object3D.rotation.set(0, SALA.origen.yaw, 0);
    s.object3D.updateMatrixWorld(true);
    MR.portal.pos.copy(SALA.origen.pos); MR.portal.yaw = SALA.origen.yaw;
  };
  RA.calibrar = function () {
    const h = MR.cabeza();
    SALA.origen.pos.set(h.x, SALA.sueloOrig || 0, h.z);
    SALA.origen.yaw = MR.yawCabeza();
    RA.aplicarOrigen();
    SALA.construir();
    RA.aviso('📍 Calibrado: esta marca y esta dirección son el origen del aula', 3500);
  };

  /* ═════════════ ESCANEO del aula ═════════════ */
  const escaneo = { t0: 0, ultimo: 0, construida: false, avisado: false };
  function tickEscaneo(t) {
    if (!RA.activo || RA.sim) return;
    const s = escena(); if (!MR.enXR() || !s.frame) return;
    const desde = t - escaneo.t0, cada = desde < 30000 ? 1000 : 5000;
    if (t - escaneo.ultimo < cada) return;
    escaneo.ultimo = t;
    const ref = s.renderer.xr.getReferenceSpace();
    if (SALA.leer(s.frame, ref)) { SALA.construir(); escaneo.construida = true; return; }
    // a los 4 s sin escaneo: aula provisional (círculo de 3 m) y aviso
    if (!escaneo.construida && desde > 4000) {
      SALA.construir(); escaneo.construida = true;
      if (!escaneo.avisado) {
        escaneo.avisado = true;
        RA.aviso('⚠ No encuentro el escaneo del aula. Menú de la muñeca › 🔄 Escanear aula', 7000);
      }
    }
  }
  RA.escanear = function () {
    const s = escena(), ses = s && s.renderer.xr.getSession();
    if (ses && ses.initiateRoomCapture) {
      ses.initiateRoomCapture().then(() => { SALA.bruto.firma = ''; escaneo.t0 = performance.now(); })
        .catch((e) => RA.aviso('No se pudo abrir el escaneo: ' + (e && e.message), 4000));
    } else RA.aviso('Escanea el aula en Ajustes › Entorno físico › Configuración del espacio', 6000);
  };

  RA.alternarVerSala = function () {
    RA.verSala = !RA.verSala;
    pintarSala();
  };
  function pintarSala() {
    const s = document.querySelector('#sala'); if (!s) return;
    const viejo = s.object3D.getObjectByName('verSala'); if (viejo) viejo.parent.remove(viejo);
    if (RA.verSala) SALA.dibujarRejilla(s.object3D);
  }
  document.addEventListener('sala-lista', pintarSala);

  /* ═════════════ ARRANQUE ═════════════ */
  RA.empezar = function () {
    if (RA.activo) return;
    RA.activo = true;
    const s = escena();
    escaneo.t0 = performance.now();
    if (RA.sim) {
      document.body.classList.add('simulando');
      SALA.simular();
      SALA.dibujarSimulada(s.object3D);
      SALA.construir();
      const r = rigEl(); if (r && r.hasAttribute('movement-controls')) r.setAttribute('movement-controls', 'enabled', true);
    }
    s.emit('ra-empieza');
  };

  AFRAME.registerSystem('ra', {
    init: function () {
      const sc = this.el;
      sc.addEventListener('enter-vr', () => {
        document.body.classList.add('en-xr');
        if (sc.is('ar-mode')) {
          const r = rigEl(); if (r) { r.object3D.position.set(0, 0, 0); r.object3D.rotation.set(0, 0, 0); if (r.hasAttribute('movement-controls')) r.setAttribute('movement-controls', 'enabled', false); }
          RA.sim = false;
          RA.empezar();
          if (tinte) tinte.renderOrder = -100;
        }
      });
      sc.addEventListener('exit-vr', () => document.body.classList.remove('en-xr'));
    },
    tick: function (t, dt) {
      tickVelo(dt); tickTinte(t); tickAviso(); tickEscaneo(t);
    }
  });

  /* ════════════════════════════════════════════════════════════════
     COMPONENTES
     ════════════════════════════════════════════════════════════════ */

  /* Texto en un lienzo (sin fuentes de red) que se puede cambiar en vivo */
  AFRAME.registerComponent('etiqueta-viva', {
    schema: {
      text: { type: 'string', default: '' },
      width: { type: 'number', default: 0.3 },
      height: { type: 'number', default: 0.08 },
      bgColor: { type: 'color', default: '#1b1b1b' },
      textColor: { type: 'color', default: '#f0e68c' },
      borde: { type: 'color', default: '' },
      opacidad: { type: 'number', default: 1 }
    },
    init: function () {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 512;
      this.canvas.height = Math.max(32, Math.round(512 * this.data.height / this.data.width));
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.data.width, this.data.height), mat);
      this.mesh.renderOrder = 50;
      this.el.setObject3D('mesh', this.mesh);
    },
    update: function () {
      const c = this.canvas, ctx = c.getContext('2d'), d = this.data;
      ctx.clearRect(0, 0, c.width, c.height);
      const r = Math.min(c.height * 0.25, 28);
      ctx.globalAlpha = d.opacidad;
      ctx.fillStyle = d.bgColor;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(2, 2, c.width - 4, c.height - 4, r); else ctx.rect(2, 2, c.width - 4, c.height - 4);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (d.borde) { ctx.lineWidth = 4; ctx.strokeStyle = d.borde; ctx.stroke(); }
      const lineas = String(d.text).split('\n');
      let fs = Math.round(c.height * 0.55 / lineas.length);
      ctx.fillStyle = d.textColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const ancho = () => Math.max(...lineas.map((l) => ctx.measureText(l).width));
      do { ctx.font = `bold ${fs}px sans-serif`; fs -= 2; } while (ancho() > c.width * 0.9 && fs > 10);
      const alto = c.height / lineas.length;
      lineas.forEach((l, i) => ctx.fillText(l, c.width / 2, alto * (i + 0.5) + 2));
      this.tex.needsUpdate = true;
    },
    remove: function () { this.el.removeObject3D('mesh'); }
  });

  /* 🔊 Interruptor de sonido (clic / pellizco), compartido en red */
  AFRAME.registerComponent('sound-toggle', {
    init: function () {
      this.playing = false;
      this.el.addEventListener('click', () => this.setEstado(!this.playing, false));
    },
    setEstado: function (encender, remoto) {
      const s = this.el.components.sound; if (!s || encender === this.playing) return;
      if (encender) s.playSound(); else s.stopSound();
      this.playing = encender;
      if (!remoto && window.RED) RED.emitir({ t: 'toggle', k: 'sound', id: this.el.dataset.net, v: encender });
    }
  });
  /* 👆 Mostrar/ocultar algo con un clic, compartido en red */
  AFRAME.registerComponent('click-toggle', {
    schema: { target: { type: 'selector' } },
    init: function () {
      this.el.addEventListener('click', () => { const t = this.data.target; if (t) this.setEstado(!t.object3D.visible, false); });
    },
    setEstado: function (visible, remoto) {
      const t = this.data.target; if (!t) return;
      t.setAttribute('visible', visible);
      if (!remoto && window.RED) RED.emitir({ t: 'toggle', k: 'click', id: this.el.dataset.net, v: visible });
    }
  });
  /* Mostrar algo mientras se apunta (rayo de la mano o ratón) */
  AFRAME.registerComponent('al-apuntar', {
    schema: { target: { type: 'selector' }, sonido: { default: '' } },
    init: function () {
      this.el.addEventListener('mouseenter', () => {
        if (this.data.target) this.data.target.setAttribute('visible', true);
        if (this.data.sonido) RA.sonido(this.data.sonido, 0.5);
      });
      this.el.addEventListener('mouseleave', () => { if (this.data.target) this.data.target.setAttribute('visible', false); });
    }
  });

  /* ───────── MANO con seguimiento: rayo + pellizco ───────── */
  const ARTIC = ['wrist', 'thumb-tip', 'index-finger-tip', 'index-finger-phalanx-proximal',
    'index-finger-metacarpal', 'pinky-finger-metacarpal', 'middle-finger-metacarpal', 'middle-finger-tip',
    // para el gesto de la pistola (js/capitan.js)
    'index-finger-phalanx-intermediate', 'middle-finger-phalanx-proximal', 'ring-finger-tip', 'ring-finger-phalanx-proximal',
    // para saber hacia dónde mira la palma (nudillo del meñique)
    'pinky-finger-phalanx-proximal'];

  AFRAME.registerComponent('mano-puntero', {
    schema: { hand: { default: 'right', oneOf: ['left', 'right'] }, alcance: { default: 12 } },
    init: function () {
      this.j = {}; ARTIC.forEach((n) => { this.j[n] = new V3(); });
      this.seguida = false; this.pinzado = false; this.palma = false;
      this.hover = null; this.ultimoToque = 0;
      this.normalPalma = new V3();
      this.rc = new THREE.Raycaster();
      this.origen = new V3(); this.dir = new V3();
      this.linea = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3(0, 0, -1)]),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
      this.linea.frustumCulled = false;
      this.punto = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
      this.punto.renderOrder = 999;
      [this.linea, this.punto].forEach((o) => { o.visible = false; this.el.sceneEl.object3D.add(o); });
    },
    remove: function () { [this.linea, this.punto].forEach((o) => o.parent && o.parent.remove(o)); },
    leerArticulaciones: function () {
      const sc = this.el.sceneEl;
      if (!sc.renderer || !sc.renderer.xr.isPresenting || !sc.frame) return false;
      const session = sc.renderer.xr.getSession(), ref = sc.renderer.xr.getReferenceSpace();
      if (!session || !ref) return false;
      let src = null;
      for (const s of session.inputSources) if (s.hand && s.handedness === this.data.hand) { src = s; break; }
      if (!src) return false;
      const r = rigEl().object3D; r.updateMatrixWorld(true);
      for (const n of ARTIC) {
        const jt = src.hand.get(n), p = jt && sc.frame.getJointPose(jt, ref);
        if (!p) return false;
        const t = p.transform.position;
        this.j[n].set(t.x, t.y, t.z).applyMatrix4(r.matrixWorld);
      }
      return true;
    },
    ocultar: function () { this.linea.visible = this.punto.visible = false; this.cambiarHover(null); },
    cambiarHover: function (el, inter) {
      if (el === this.hover) return;
      if (this.hover) { this.hover.emit('mouseleave', { cursorEl: this.el }); this.hover.emit('raycaster-intersected-cleared', { el: this.el }); }
      if (el) { el.emit('mouseenter', { cursorEl: this.el, intersection: inter }); el.emit('raycaster-intersected', { el: this.el, intersection: inter }); }
      this.hover = el;
    },
    lanzarRayo: function () {
      const els = [];
      document.querySelectorAll('.clickable').forEach((el) => {
        if (!el.object3D || !MR.visible3D(el.object3D)) return;
        if (this.data.hand === 'left' && el.classList.contains('boton-menu')) return;
        els.push(el);
      });
      if (!els.length) return null;
      this.rc.set(this.origen, this.dir); this.rc.far = this.data.alcance;
      const hits = this.rc.intersectObjects(els.map((e) => e.object3D), true);
      for (const h of hits) {
        if (!MR.visible3D(h.object)) continue;
        let o = h.object;
        while (o && !(o.el && els.includes(o.el))) o = o.parent;
        if (o) return { el: o.el, inter: h };
      }
      return null;
    },
    comprobarPalma: function () {
      const w = this.j['wrist'];
      // Con los NUDILLOS (índice y meñique): los metacarpianos están casi pegados a
      // la muñeca y la dirección de la palma salía temblorosa.
      const a = this.j['index-finger-phalanx-proximal'].clone().sub(w), b = this.j['pinky-finger-phalanx-proximal'].clone().sub(w);
      if (this.data.hand === 'left') this.normalPalma.crossVectors(b, a); else this.normalPalma.crossVectors(a, b);
      this.normalPalma.normalize();
      const d = this.normalPalma.dot(MR.cabeza().sub(w).normalize());
      // con margen: se abre al mirar la palma de frente y no se cierra por girarla un poco
      this.palma = this.palma ? d > 0.3 : d > 0.6;
    },
    tick: function (t) {
      if (!this.leerArticulaciones()) {
        if (this.seguida) { this.ocultar(); this.pinzado = false; }
        this.seguida = false; this.palma = false;
        return;
      }
      this.seguida = true;
      const d = this.j['thumb-tip'].distanceTo(this.j['index-finger-tip']), antes = this.pinzado;
      if (!this.pinzado && d < 0.022) this.pinzado = true;
      else if (this.pinzado && d > 0.045) this.pinzado = false;
      this.comprobarPalma();
      if (this.data.hand === 'left' && MR.menuVisible) { this.ocultar(); return; }
      // (el toque directo con el índice derecho sobre el menú lo gestiona menu-muneca)
      // con la pistola en la mano derecha, esa mano no tiene rayo
      if (this.data.hand === 'right' && window.PISTOLA && PISTOLA.enMano) { this.ocultar(); return; }
      const H = MR.cabeza(), yaw = MR.yawCabeza(), lado = this.data.hand === 'right' ? 1 : -1;
      const hombro = new V3(H.x + Math.cos(yaw) * 0.17 * lado, H.y - 0.2, H.z - Math.sin(yaw) * 0.17 * lado);
      this.origen.copy(this.j['index-finger-phalanx-proximal']);
      this.dir.subVectors(this.origen, hombro).normalize();
      const hit = this.lanzarRayo();
      this.cambiarHover(hit ? hit.el : null, hit && hit.inter);
      if (this.pinzado && !antes && hit) hit.el.emit('click', { cursorEl: this.el, intersection: hit.inter });
      const fin = hit ? hit.inter.point : this.origen.clone().addScaledVector(this.dir, 1.5);
      const color = this.pinzado ? 0x00ffff : (hit ? 0xf0e68c : 0xffffff);
      const pos = this.linea.geometry.attributes.position;
      pos.setXYZ(0, this.origen.x, this.origen.y, this.origen.z); pos.setXYZ(1, fin.x, fin.y, fin.z); pos.needsUpdate = true;
      this.linea.material.color.set(color); this.linea.material.opacity = hit ? 0.7 : 0.25; this.linea.visible = true;
      this.punto.position.copy(fin); this.punto.material.color.set(color); this.punto.visible = !!hit;
    }
  });

  /* ───────── MENÚ de la muñeca izquierda ───────── */
  // Un «clic» corto al pulsar un botón del menú con el dedo
  let ctxPitido = null;
  function pitido() {
    try {
      ctxPitido = ctxPitido || new (window.AudioContext || window.webkitAudioContext)();
      const o = ctxPitido.createOscillator(), g = ctxPitido.createGain(), t = ctxPitido.currentTime;
      o.frequency.value = 1400; g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g).connect(ctxPitido.destination); o.start(t); o.stop(t + 0.08);
    } catch (e) {}
  }

  AFRAME.registerComponent('menu-muneca', {
    init: function () {
      this.botones = {};
      this.el.querySelectorAll('[data-boton]').forEach((b) => {
        this.botones[b.dataset.boton] = b;
        b.classList.add('clickable', 'boton-menu');
        b.addEventListener('click', () => this.accion(b.dataset.boton));
      });
      this.el.object3D.visible = false;
    },
    accion: function (nombre) {
      switch (nombre) {
        case 'hub': MR.fundido(() => goWorld('#world_1')); break;
        case 'calibrar': RA.calibrar(); break;
        case 'sala': RA.alternarVerSala(); break;
        case 'escanear': RA.escanear(); break;
      }
    },
    tick: function () {
      const ahora = performance.now();
      const izq = document.querySelector('#manoIzq'), m = izq && izq.components['mano-puntero'];
      const ve = !!(m && m.seguida && m.palma);
      // Al acercar el índice derecho, esa mano tapa a la izquierda y el seguimiento
      // parpadea: el menú aguanta 0,6 s quieto en su sitio.
      if (ve) this.hasta = ahora + 600;
      const visible = ve || (this.el.object3D.visible && ahora < (this.hasta || 0));
      MR.menuVisible = visible;
      this.el.object3D.visible = visible;
      if (!visible) { this.resaltar(null); return; }
      const b = this.botones;
      if (b.hub) b.hub.object3D.visible = MR.mundoActual !== '#world_1';
      if (b.sala) b.sala.setAttribute('etiqueta-viva', 'text', RA.verSala ? '🧱 Ocultar sala' : '🧱 Ver sala');
      if (ve) {
        // sobre el centro de la palma, mirando a la cara
        const p = m.j['middle-finger-phalanx-proximal'].clone().lerp(m.j['wrist'], 0.5).addScaledVector(m.normalPalma, 0.09);
        this.el.object3D.position.copy(p);
        this.el.object3D.lookAt(MR.cabeza());
      }
      this.tocarConIndice(ahora);
    },    // El índice derecho pulsa en CUALQUIER punto del botón (antes solo en su centro)
    tocarConIndice: function (ahora) {
      const der = document.querySelector('#manoDer'), md = der && der.components['mano-puntero'];
      if (!md || !md.seguida) { this.resaltar(null); return; }
      const punta = md.j['index-finger-tip'];
      let sobre = null, z = 1;
      for (const b of Object.values(this.botones)) {
        if (!b.object3D.visible) continue;
        const et = b.getAttribute('etiqueta-viva') || {};
        b.object3D.updateMatrixWorld(true);
        const loc = b.object3D.worldToLocal(punta.clone());
        if (Math.abs(loc.x) < (et.width || 0.17) / 2 + 0.006 && Math.abs(loc.y) < (et.height || 0.045) / 2 + 0.008 && loc.z > -0.04 && loc.z < 0.06) { sobre = b; z = loc.z; break; }
      }
      this.resaltar(sobre);
      // se pulsa al llegar el dedo al botón; para volver a pulsar hay que retirarlo
      if (sobre && z < 0.015 && !this.pulsado && ahora - (this.tPulsar || 0) > 500) {
        this.pulsado = true; this.tPulsar = ahora;
        pitido();
        sobre.emit('click', { cursorEl: der });
      }
      if (!sobre || z > 0.03) this.pulsado = false;
    },
    resaltar: function (b) {
      if (b === this.resaltado) return;
      if (this.resaltado) this.resaltado.setAttribute('etiqueta-viva', 'bgColor', '#1b1b1b');
      if (b) b.setAttribute('etiqueta-viva', 'bgColor', '#5a5212');
      this.resaltado = b;
    }
  });

  /* 🚨 Rotativos de la Carretera Perdida: brillo y luz giratoria (de la versión RM) */
  AFRAME.registerComponent('boost-emissive', {
    schema: { intensity: { default: 90 }, gyroColor: { type: 'color', default: '#ff0000' }, flashSpeed: { default: 6 }, spotIntensity: { default: 40 }, rotSpeed: { default: 1.2 } },
    init: function () {
      this.mats = [];
      this.el.addEventListener('model-loaded', () => {
        const mesh = this.el.getObject3D('mesh'); if (!mesh) return;
        let gyro = null;
        mesh.traverse((n) => {
          if (n.isMesh && n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach((mat) => {
            const nombre = (mat.name || '').toLowerCase();
            if (nombre === 'mat.' || nombre.startsWith('mat._')) {
              mat.emissive = new THREE.Color(this.data.gyroColor); mat.emissiveIntensity = this.data.intensity; mat.toneMapped = false; mat.needsUpdate = true; this.mats.push(mat);
            } else if (mat.emissive && (mat.emissive.r || mat.emissive.g || mat.emissive.b)) { mat.emissiveIntensity = this.data.intensity * 0.3; mat.toneMapped = false; }
          });
          if (!gyro && n.name && /gyro/i.test(n.name) && !/interieur/i.test(n.name)) gyro = n;
        });
        if (gyro) {
          const wp = gyro.getWorldPosition(new V3());
          this.rig = new THREE.Group(); this.rig.position.copy(this.el.object3D.worldToLocal(wp)); this.el.object3D.add(this.rig);
          const obj = new THREE.Object3D(); obj.position.set(3, -1, 0); this.rig.add(obj);
          const luz = new THREE.SpotLight(new THREE.Color(this.data.gyroColor), this.data.spotIntensity, 8, Math.PI / 6, 0.5, 1.5);
          luz.target = obj; this.rig.add(luz);
        }
      });
    },
    tick: function (t, dt) {
      if (this.mats.length) { const per = 1000 / this.data.flashSpeed, on = (t % per) / per < 0.5; this.mats.forEach((m) => { m.emissiveIntensity = on ? this.data.intensity : this.data.intensity * 0.05; }); }
      if (this.rig) this.rig.rotation.y += (dt / 1000) * this.data.rotSpeed * Math.PI * 2;
    }
  });
})();
