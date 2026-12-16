/* ════════════════════════════════════════════════════════════════════
   BACKROOMS RA · Multiusuario sin servidor (WebRTC con Trystero)
   ────────────────────────────────────────────────────────────────────
   · Cada casco se conecta directamente con los demás (peer-to-peer).
     Para encontrarse usan relés públicos (Nostr): no hace falta servidor
     propio y funciona desde GitHub Pages.
   · Sala: index.html?sala=1DAM  (por defecto "backrooms-iescdb").
     Solo se ven los que estén en la MISMA sala.
   · Nombre: index.html?nombre=Carlos   ·  Desactivar: ?multi=0
   · Se comparte: cabeza, manos, en qué mundo está cada uno, los
     interruptores (sound-toggle / click-toggle) del mundo en que estáis
     el avatar elegido, y el Capitán Clark perseguidor (eventos «clark…»).
   · Todas las posiciones se envían RELATIVAS AL ORIGEN DEL AULA (la marca
     calibrada): si todos calibráis desde la misma marca mirando a la
     pizarra, las etiquetas coinciden con las personas de verdad.
   · En RA ya ves a tus compañeros: solo se dibuja su NOMBRE y un anillo a
     sus pies (con el emoji del mundo en el que está cada uno).
   ════════════════════════════════════════════════════════════════════ */
(function () {
  if (!window.AFRAME || !window.THREE) return;
  const V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, UNO = new V3(1, 1, 1), EJE_Y = new V3(0, 1, 0);
  const params = new URLSearchParams(location.search);
  const SALA_RED = (params.get('sala') || 'backrooms-ra-iescdb').trim();
  const NOMBRE = (params.get('nombre') || ('Visitante ' + Math.floor(10 + Math.random() * 90))).slice(0, 20);
  const COLORES = ['#ff5c5c', '#ffb84d', '#ffe14d', '#7dff6b', '#4dd2ff', '#6b8cff', '#c46bff', '#ff6bd6'];
  const COLOR = COLORES[Math.floor(Math.random() * COLORES.length)];
  const ACTIVO = params.get('multi') !== '0';

  const RED = window.RED = {
    sala: SALA_RED, nombre: NOMBRE, color: COLOR,
    miId: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),   // identificador propio
    avatar: 'neutro',
    conectado: false, pares: {},
    numero: () => Object.keys(RED.pares).length,
    emitir: function () {}          // se sustituye al conectar
  };

  let room = null, accPose = null, accEvento = null;

  /* ───────── conversión de coordenadas (aula ⇄ relativa a la puerta) ───────── */
  function matrizPuerta() { return window.SALA ? SALA.matriz() : new M4(); }
  const r3 = (n) => Math.round(n * 1000) / 1000;

  function espacioActual() { return MR.mundoActual; }

  function posMano(idMano, idMando) {
    const mano = document.querySelector(idMano);
    const c = mano && mano.components['mano-puntero'];
    if (c && c.seguida) return c.j['middle-finger-metacarpal'].clone().lerp(c.j['wrist'], 0.4);
    const mando = document.querySelector(idMando);
    const tc = mando && mando.components['tracked-controls'];
    if (tc && tc.controller) return mando.object3D.getWorldPosition(new V3());
    return null;
  }

  function construirPose() {
    const espacio = espacioActual();
    const camObj = document.querySelector('#camara').getObject3D('camera');
    camObj.updateMatrixWorld(true);
    let Mh = camObj.matrixWorld.clone();
    let l = posMano('#manoIzq', '#mandoIzq'), r = posMano('#manoDer', '#mandoDer');
    {
      const inv = matrizPuerta().invert();
      Mh = inv.clone().multiply(Mh);
      if (l) l.applyMatrix4(inv);
      if (r) r.applyMatrix4(inv);
    }
    const p = new V3(), q = new Q(), s = new V3();
    Mh.decompose(p, q, s);
    return {
      s: espacio, n: RED.nombre, c: COLOR, id: RED.miId, a: RED.avatar,
      // ck = 1 → el Capitán Clark no me persigue (margen tras entrar/pillarme o lo tengo desactivado)
      ck: (window.CLARK_YO && Date.now() < CLARK_YO.inmuneHasta) || (window.AJUSTES && AJUSTES.clark === false) ? 1 : 0,
      h: [r3(p.x), r3(p.y), r3(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w)],
      // o = altura real de mis ojos sobre el suelo (alguien de 1,90 → ~1,78)
      o: r3(document.querySelector('#camara').object3D.position.y),
      l: l ? [r3(l.x), r3(l.y), r3(l.z)] : 0,
      r: r ? [r3(r.x), r3(r.y), r3(r.z)] : 0
    };
  }

  /* ───────── avatares de los demás ───────── */
  function crearAvatar(id) {
    if (RED.pares[id]) return RED.pares[id];
    const cont = document.querySelector('#avatares');
    const el = document.createElement('a-entity');
    el.setAttribute('avatar-remoto', '');
    el.setAttribute('sin-colision', '');
    cont.appendChild(el);
    RED.pares[id] = { el: el, datos: null, ultimo: performance.now() };
    actualizarContador();
    return RED.pares[id];
  }
  function borrarAvatar(id) {
    const p = RED.pares[id];
    if (p && p.el.parentNode) p.el.parentNode.removeChild(p.el);
    delete RED.pares[id];
    actualizarContador();
  }

  AFRAME.registerComponent('avatar-remoto', {
    init: function () {
      const e = this.el;
      e.innerHTML =
        '<a-entity class="av-cabeza">' +
        '  <a-sphere radius="0.13" segments-width="16" segments-height="12" material="shader: flat; color: #fff"></a-sphere>' +
        '  <a-box width="0.2" height="0.07" depth="0.06" position="0 0.01 -0.11" material="shader: flat; color: #111"></a-box>' +
        '</a-entity>' +
        '<a-entity class="av-nombre" etiqueta-viva="text: ...; width: 0.5; height: 0.1"></a-entity>' +
        '<a-sphere class="av-izq" radius="0.045" segments-width="10" segments-height="8" material="shader: flat; color: #fff"></a-sphere>' +
        '<a-sphere class="av-der" radius="0.045" segments-width="10" segments-height="8" material="shader: flat; color: #fff"></a-sphere>' +
        '<a-ring class="av-anillo" radius-inner="0.25" radius-outer="0.3" rotation="-90 0 0" material="shader: flat; color: #fff; side: double"></a-ring>';
      this.cabeza = e.querySelector('.av-cabeza');
      this.nombre = e.querySelector('.av-nombre');
      this.izq = e.querySelector('.av-izq');
      this.der = e.querySelector('.av-der');
      this.anillo = e.querySelector('.av-anillo');
      this.tH = new V3(); this.tQ = new Q(); this.tL = new V3(); this.tR = new V3();
      // Cuerpo (según el avatar elegido en la pantalla ENTRAR, ver js/avatares.js)
      this.cuerpo = document.createElement('a-entity');
      this.cuerpo.setAttribute('sin-colision', '');
      e.appendChild(this.cuerpo);
      this.tipo = null; this.prevPos = new V3(); this.vel = 0; this.clips = null; this.animActual = '';
      this.color = null; this.textoNombre = null; this.primera = true;
    },
    /* Cuerpo provisional de formas sencillas, o el GLB de js/avatares.js */
    construirCuerpo: function (tipo, color) {
      const cfg = (window.AVATARES || {})[tipo] || {};
      this.tipo = tipo; this.clips = null; this.animActual = ''; this.glb = !!cfg.archivo;
      const c = this.cuerpo;
      c.removeAttribute('animation-mixer');
      c.removeAttribute('gltf-model');
      c.innerHTML = '';
      if (cfg.archivo) {
        const m = document.createElement('a-entity');
        m.setAttribute('gltf-model', cfg.archivo);
        m.setAttribute('rotation', `0 ${cfg.giro || 0} 0`);
        m.addEventListener('model-loaded', () => {
          const o = m.getObject3D('mesh'); if (!o) return;
          o.scale.set(1, 1, 1); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
          // caja en el sistema del contenedor (no en el del mundo: el avatar puede estar lejos del origen)
          const inv = new THREE.Matrix4().copy(o.parent.matrixWorld).invert();
          const caja = new THREE.Box3().setFromObject(o).applyMatrix4(inv), tam = caja.getSize(new V3()), cen = caja.getCenter(new V3());
          const s = (cfg.altura || 1.72) / Math.max(0.01, tam.y);
          o.scale.setScalar(s); o.position.set(-cen.x * s, -caja.min.y * s, -cen.z * s);
          this.clips = (o.animations || []).map((a) => a.name); this.modelo = m;
          this.ponerAnim(false, true);
        });
        c.appendChild(m);
        return;
      }
      const tela = `material="color: ${color}; roughness: 0.8"`, osc = 'material="color: #2b2b2b; roughness: 0.9"';
      let h = '';
      if (tipo === 'neutro') {        // robot / maniquí
        h = `<a-box class="torso" position="0 1.12 0" width="0.42" height="0.56" depth="0.24" ${tela}></a-box>
             <a-box position="0 0.78 0" width="0.34" height="0.14" depth="0.2" ${osc}></a-box>
             <a-box class="piernaI" position="-0.1 0.38 0" width="0.12" height="0.7" depth="0.14" ${osc}></a-box>
             <a-box class="piernaD" position="0.1 0.38 0" width="0.12" height="0.7" depth="0.14" ${osc}></a-box>
             <a-sphere position="0 1.24 -0.125" radius="0.05" material="color: #7dff6b; emissive: #7dff6b; emissiveIntensity: 0.7"></a-sphere>`;
      } else if (tipo === 'chica') {
        h = `<a-cylinder class="torso" position="0 1.13 0" radius="0.16" height="0.52" ${tela}></a-cylinder>
             <a-cone position="0 0.74 0" radius-bottom="0.26" radius-top="0.16" height="0.32" ${tela}></a-cone>
             <a-cylinder class="piernaI" position="-0.08 0.33 0" radius="0.055" height="0.62" ${osc}></a-cylinder>
             <a-cylinder class="piernaD" position="0.08 0.33 0" radius="0.055" height="0.62" ${osc}></a-cylinder>`;
      } else {
        h = `<a-box class="torso" position="0 1.12 0" width="0.44" height="0.56" depth="0.22" ${tela}></a-box>
             <a-box position="0 0.8 0" width="0.38" height="0.12" depth="0.2" ${osc}></a-box>
             <a-cylinder class="piernaI" position="-0.1 0.38 0" radius="0.07" height="0.72" ${osc}></a-cylinder>
             <a-cylinder class="piernaD" position="0.1 0.38 0" radius="0.07" height="0.72" ${osc}></a-cylinder>`;
      }
      c.innerHTML = h;
      // pelo largo (chica) sobre la cabeza provisional
      const pelo = this.cabeza.querySelector('.pelo');
      if (pelo) pelo.parentNode.removeChild(pelo);
      if (tipo === 'chica') {
        const p = document.createElement('a-box');
        p.className = 'pelo';
        p.setAttribute('position', '0 -0.06 0.05'); p.setAttribute('width', 0.3); p.setAttribute('height', 0.34); p.setAttribute('depth', 0.12);
        p.setAttribute('material', 'color: #3b2618; roughness: 1');
        this.cabeza.appendChild(p);
      }
      const antena = this.cabeza.querySelector('.antena');
      if (antena) antena.parentNode.removeChild(antena);
      if (tipo === 'neutro') {
        const a = document.createElement('a-cylinder');
        a.className = 'antena'; a.setAttribute('position', '0 0.2 0'); a.setAttribute('radius', 0.012); a.setAttribute('height', 0.14);
        a.setAttribute('material', 'color: #aaa');
        this.cabeza.appendChild(a);
      }
    },
    ponerAnim: function (andando, forzar) {
      if (!this.modelo || !this.clips || !this.clips.length) return;
      const cfg = (window.AVATARES || {})[this.tipo] || {};
      const busca = (k) => k && this.clips.find((n) => n.toLowerCase().includes(String(k).toLowerCase()));
      const quieto = !andando && busca(cfg.animQuieto);
      // sin animación de quieto: la de andar, congelada en su primer fotograma
      const clip = (andando ? busca(cfg.animAndar) : quieto || busca(cfg.animAndar)) || this.clips[0];
      const congelar = !andando && !quieto;
      const clave = clip + (congelar ? '#0' : '');
      if (clave === this.animActual && !forzar) return;
      this.animActual = clave;
      this.modelo.setAttribute('animation-mixer', { clip: clip, crossFadeDuration: 0.3, timeScale: congelar ? 0 : 1 });
    },
    aplicarDatos: function (d) {
      const tipo = d.a && (window.AVATARES || {})[d.a] ? d.a : 'neutro';
      if (tipo !== this.tipo || d.c !== this.color) { this.color = null; }
      if (d.c !== this.color) {
        this.color = d.c;
        this.construirCuerpo(tipo, d.c);
        this.cabeza.querySelector('a-sphere').setAttribute('material', 'color', d.c);
        this.izq.setAttribute('material', 'color', d.c);
        this.der.setAttribute('material', 'color', d.c);
        this.anillo.setAttribute('material', 'color', d.c);
      }
      const emoji = (window.RA_EMOJI || {})[d.s] || '';
      const texto = d.n + (emoji ? ' ' + emoji : '');
      if (texto !== this.textoNombre) {
        this.textoNombre = texto;
        this.nombre.setAttribute('etiqueta-viva', { text: texto, textColor: d.c });
      }
    },
    tick: function (t, dt) {
      const par = Object.values(RED.pares).find((p) => p.el === this.el);
      const d = par && par.datos;
      // en RA todos estáis en la misma aula, aunque cada uno vea otro mundo
      const mismoSitio = d && (performance.now() - par.ultimo) < 8000;
      this.el.object3D.visible = !!mismoSitio;
      if (!mismoSitio) { this.primera = true; return; }
      this.aplicarDatos(d);

      // destino en coordenadas del mundo
      const M = new M4().compose(new V3(d.h[0], d.h[1], d.h[2]), new Q(d.h[3], d.h[4], d.h[5], d.h[6]), UNO);
      let Mp = null;
      Mp = matrizPuerta(); M.premultiply(Mp);
      const s = new V3(); M.decompose(this.tH, this.tQ, s);
      const enAula = true;

      const k = this.primera ? 1 : Math.min(1, (dt || 16) / 90);
      this.primera = false;
      const ch = this.cabeza.object3D;
      ch.position.lerp(this.tH, k);
      ch.quaternion.slerp(this.tQ, k);
      // en el aula ya ves a la persona real: solo nombre + anillo en el suelo
      ch.visible = !enAula;
      this.nombre.object3D.position.set(ch.position.x, ch.position.y + 0.3, ch.position.z);
      this.nombre.object3D.lookAt(MR.cabeza());
      this.anillo.object3D.visible = enAula;
      // altura de los ojos de esa persona (si no llega, la de una persona media)
      const ojosReal = d.o > 1.0 && d.o < 2.3 ? d.o : 0;
      this.anillo.object3D.position.set(ch.position.x, (enAula ? 0.01 : ch.position.y - (ojosReal || 1.55)), ch.position.z);

      // Cuerpo: sigue a la cabeza (posición y giro horizontal); pies en el suelo
      const cu = this.cuerpo.object3D;
      cu.visible = !enAula;
      if (!enAula) {
        const cfgA = (window.AVATARES || {})[this.tipo] || {};
        const ojosAvatar = (cfgA.altura || 1.72) * 0.93;
        // el avatar crece o encoge hasta la altura de la persona: pies siempre en el suelo
        const ojos = ojosReal || ojosAvatar;
        cu.scale.setScalar(ojos / ojosAvatar);
        const eul = new THREE.Euler().setFromQuaternion(ch.quaternion, 'YXZ');
        cu.position.set(ch.position.x, ch.position.y - ojos, ch.position.z);
        cu.rotation.set(0, eul.y, 0);
        // velocidad horizontal → andar / quieto
        const v = Math.hypot(cu.position.x - this.prevPos.x, cu.position.z - this.prevPos.z) / Math.max(0.001, (dt || 16) / 1000);
        this.prevPos.copy(cu.position);
        this.vel += (Math.min(v, 6) - this.vel) * 0.15;
        const andando = this.vel > 0.35;
        if (this.glb) {
          this.ponerAnim(andando);
          ch.visible = false;                         // el GLB ya tiene cabeza
        } else {
          const f = t / 1000 * 8, amp = andando ? 0.45 : 0;
          const pI = this.cuerpo.querySelector('.piernaI'), pD = this.cuerpo.querySelector('.piernaD');
          if (pI && pI.object3D) pI.object3D.rotation.x = Math.sin(f) * amp;
          if (pD && pD.object3D) pD.object3D.rotation.x = -Math.sin(f) * amp;
        }
      }

      const manos = [[this.izq, d.l, this.tL], [this.der, d.r, this.tR]];
      manos.forEach(([el, v, tgt]) => {
        if (!v || enAula) { el.object3D.visible = false; return; }
        tgt.set(v[0], v[1], v[2]);
        if (Mp) tgt.applyMatrix4(Mp);
        if (!el.object3D.visible) el.object3D.position.copy(tgt);
        el.object3D.visible = true;
        el.object3D.position.lerp(tgt, k);
      });
    }
  });

  /* ───────── estado compartido de los interruptores ───────── */
  function asignarIdsRed() {
    document.querySelectorAll('[sound-toggle], [click-toggle]').forEach((el, i) => {
      if (!el.dataset.net) el.dataset.net = el.id || ('net' + i);
    });
  }
  function recibirEvento(d) {
    if (d && typeof d.t === 'string' && d.t.indexOf('clark') === 0) { if (window.CLARK) CLARK.recibir(d); return; }
    if (!d || d.t !== 'toggle') return;
    const el = document.querySelector('[data-net="' + d.id + '"]');
    if (!el || !MR.visible3D(el.object3D)) return;    // solo si estoy en ese mundo
    const st = el.components['sound-toggle'], ct = el.components['click-toggle'];
    if (d.k === 'sound' && st && st.setEstado) st.setEstado(d.v, true);
    if (d.k === 'click' && ct && ct.setEstado) ct.setEstado(d.v, true);
  }

  /* ───────── contador e interfaz ───────── */
  function actualizarContador() {
    const n = RED.numero() + 1;
    const txt = (RED.conectado ? '👥 ' + n : '⚪ sin red') + ' · sala ' + SALA_RED;
    RED.actualizarContador = actualizarContador;
    const info = document.querySelector('#infoRed');
    if (info) info.setAttribute('etiqueta-viva', 'text', txt);
    const hud = document.getElementById('hud-red');
    if (hud) hud.textContent = txt + ' · ' + RED.nombre;
  }

  /* ───────── conexión ───────── */
  function conectar() {
    asignarIdsRed();
    actualizarContador();
    if (!ACTIVO) return;
    if (!window.Trystero || !Trystero.joinRoom) { console.warn('[red] Trystero no está cargado'); return; }
    try {
      room = Trystero.joinRoom({ appId: 'colombine-backrooms-ra-quest3' }, SALA_RED);
    } catch (e) { console.warn('[red] no se pudo entrar en la sala', e); return; }
    RED.conectado = true;
    accPose = room.makeAction('pose');
    accEvento = room.makeAction('evento');

    room.onPeerJoin(({ peerId }) => {
      crearAvatar(peerId);
      try { accPose.send(construirPose(), { target: peerId }); } catch (e) {}
    });
    room.onPeerLeave(({ peerId }) => borrarAvatar(peerId));
    accPose.onMessage((d, ctx) => {
      const p = crearAvatar(ctx.peerId);
      p.datos = d; p.ultimo = performance.now();
    });
    accEvento.onMessage((d) => recibirEvento(d));

    RED.emitir = function (d) { try { accEvento.send(d); } catch (e) {} };

    setInterval(() => {
      if (!RED.numero()) return;
      try { accPose.send(construirPose()); } catch (e) {}
    }, 80);
    // limpiar pares que dejaron de responder
    setInterval(() => {
      const ahora = performance.now();
      Object.keys(RED.pares).forEach((id) => { if (ahora - RED.pares[id].ultimo > 30000) borrarAvatar(id); });
    }, 5000);
    actualizarContador();
    window.addEventListener('beforeunload', () => { try { room.leave(); } catch (e) {} });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const sc = document.querySelector('a-scene');
    if (sc.hasLoaded) conectar(); else sc.addEventListener('loaded', conectar);
  });
})();
