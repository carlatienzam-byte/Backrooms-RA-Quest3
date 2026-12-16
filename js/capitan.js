/* ════════════════════════════════════════════════════════════════════
   BACKROOMS RA · CAPITÁN CLARK PERSEGUIDOR + PISTOLA DE FLORES (en el aula)
   (Versión RA: el capitán recorre TU AULA usando el escaneo del Quest
    (js/ra-sala.js) y todo se mide en coordenadas compartidas del aula.
    Va más despacio que en VR: en clase se esquiva andando, no corriendo.)
   ────────────────────────────────────────────────────────────────────
   · Un único Capitán Clark deambula por el hub. Si te VE (≤ 20 m y sin
     paredes entre medias) suenan sus pasos y, 1,5 s después, te persigue
     esquivando paredes (mapa js/navgrid.js + búsqueda de caminos A*).
   · También te OYE: los disparos (25 m) y los teletransportes (8 m) le
     atraen, y si se activa el micrófono, tu voz (cuanto más alto, desde
     más lejos). Va a mirar al sitio del ruido con un «?» sobre la cabeza.
     El micrófono solo mide el volumen en el casco: no se graba ni se envía.
   · Si te alcanza: fundido rojo, susto y vuelves al punto de inicio.
   · Margen: 20 s sin perseguirte al entrar en el hub o tras pillarte;
     nunca aparece cerca de nadie ni a la vista.
   · La PISTOLA flota en el pasillo de salida. Al pasar por encima se
     coge. Disparo:
       ✋ manos  → «pistola con los dedos» y bajar el pulgar sobre el índice
                   (índice estirado, anular doblado; el corazón da igual).
                   Un láser sale del cañón cuando el gesto se reconoce: amarillo =
                   listo para disparar, gris = sube el pulgar para volver a cargar.
                   ?depurar=1 muestra las medidas de la mano junto a la muñeca.
       🎮 mandos → gatillo derecho
       🖱️ escritorio → clic o tecla F
     Si el proyectil le da, el capitán se convierte en un ramo de flores
     y reaparece a los 60 s en otro sitio.
   · Multiusuario: un solo casco (el de identificador menor que esté en el
     hub) mueve al capitán y se lo envía a los demás.
   · Desactivar: interruptor en la pantalla ENTRAR o ?clark=0.

   MODELOS (se cambian aquí, sin tocar nada más):
     CLARK_CFG.modelo  → GLB del capitán (con «idle»/«walk» si los tiene)
     CLARK_CFG.ramo    → GLB del ramo de flores (null = ramo provisional)
     PISTOLA_CFG.modelo→ GLB de la pistola (null = pistola provisional)
   ════════════════════════════════════════════════════════════════════ */
(function () {
  if (!window.AFRAME || !window.THREE) return;
  const V3 = THREE.Vector3;

  window.CLARK_CFG = {
    modelo: 'models/capitan.glb?v=2',   // con la animación «recibir impacto» (Hit_Reaction)
      // Capitán Clark con esqueleto y la cojera ya incorporada
    escala: 2.6,                   // altura máxima (m); en el aula se ajusta al techo (techo − 25 cm)
    escalaMax: 2.6,
    giro: 0,
    animQuieto: 'idle', animAndar: 'Limping', animCorrer: '',
    animExterna: 'models/anim_cojera.glb',
    ramo: 'models/ramo.glb', alturaRamo: 0.9,
    // En un aula de verdad: SIN correr. Al perseguir va un poco más lento que un paso normal.
    velAndar: 0.45, velCorrer: 0.85,
    vision: 12, alcance: 0.7,
    gracia: 15000, aviso: 2000, reaparicion: 45000,
    distAparicion: 3.5,
    // Seis balazos para convertirlo en flores (como en la app de móvil); a cada uno
    // reacciona y, tras el tambaleo, sigue hacia quien le ha disparado
    vida: 6, animImpacto: 'Hit_Reaction', aturdido: 800
  };
  window.PISTOLA_CFG = {
    modelo: 'models/pistola.glb',
    longitud: 0.28,
    giro: [0, 90, 0],
    empunadura: [0.27, 0.6],
    sitio: null,                   // lo decide ra-mundos.js: sobre la mesa más grande (o en un hueco del suelo)
    velocidad: 14, alcance: 20, cadencia: 350
  };

  const params = new URLSearchParams(location.search);
  const ajustes = () => window.AJUSTES || {};
  const clarkActivo = () => params.get('clark') !== '0' && ajustes().clark !== false;

  /* ═════════════ MAPA DE NAVEGACIÓN ═════════════ */
  const NAV = window.NAV = {};
  // El mapa sale del escaneo del aula (js/ra-sala.js) y se rehace al recalibrar
  NAV.cargar = function (g) { if (g) Object.assign(NAV, { x0: g.x0, z0: g.z0, c: g.c, W: g.W, H: g.H, anda: g.anda, libre: g.libre }); };
  document.addEventListener('sala-lista', () => NAV.cargar(window.SALA && SALA.nav));
  NAV.celda = (x, z) => [Math.floor((x - NAV.x0) / NAV.c), Math.floor((z - NAV.z0) / NAV.c)];
  NAV.centro = (i, j) => [NAV.x0 + (i + 0.5) * NAV.c, NAV.z0 + (j + 0.5) * NAV.c];
  NAV.ok = (capa, i, j) => i >= 0 && j >= 0 && i < NAV.W && j < NAV.H && capa[j * NAV.W + i] === 1;
  NAV.andable = (x, z) => { const [i, j] = NAV.celda(x, z); return NAV.ok(NAV.anda, i, j); };
  NAV.libreEn = (x, z) => { const [i, j] = NAV.celda(x, z); return NAV.ok(NAV.libre, i, j); };
  // ¿Hay línea recta sin paredes? (recorre las celdas en pasos de media celda)
  NAV.linea = function (ax, az, bx, bz, capa) {
    capa = capa || NAV.libre;
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / (NAV.c * 0.5)));
    for (let k = 0; k <= n; k++) {
      const t = k / n, [i, j] = NAV.celda(ax + (bx - ax) * t, az + (bz - az) * t);
      if (!NAV.ok(capa, i, j)) return false;
    }
    return true;
  };
  // Celda andable más cercana (por si el destino cae junto a una pared)
  NAV.cercana = function (i, j) {
    if (NAV.ok(NAV.anda, i, j)) return [i, j];
    for (let r = 1; r < 10; r++)
      for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++)
        if (Math.max(Math.abs(di), Math.abs(dj)) === r && NAV.ok(NAV.anda, i + di, j + dj)) return [i + di, j + dj];
    return null;
  };
  // A* en 8 direcciones, sin cortar esquinas. Devuelve puntos [x,z] ya suavizados.
  NAV.camino = function (ax, az, bx, bz) {
    if (!NAV.anda) return null;
    let a = NAV.cercana(...NAV.celda(ax, az)), b = NAV.cercana(...NAV.celda(bx, bz));
    if (!a || !b) return null;
    const W = NAV.W, N = W * NAV.H, ini = a[1] * W + a[0], fin = b[1] * W + b[0];
    const g = new Float32Array(N).fill(Infinity), de = new Int32Array(N).fill(-1), cerrado = new Uint8Array(N);
    const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    const h = (k) => { const dx = Math.abs((k % W) - b[0]), dz = Math.abs(((k / W) | 0) - b[1]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    g[ini] = 0; push(ini, h(ini));
    let pasos = 0;
    while (heap.length && pasos++ < 60000) {
      const k = pop(); if (cerrado[k]) continue; cerrado[k] = 1;
      if (k === fin) break;
      const i = k % W, j = (k / W) | 0;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (!NAV.ok(NAV.anda, ni, nj)) continue;
        if (di && dj && (!NAV.ok(NAV.anda, i + di, j) || !NAV.ok(NAV.anda, i, j + dj))) continue;
        const nk = nj * W + ni, ng = g[k] + (di && dj ? 1.414 : 1);
        if (ng < g[nk]) { g[nk] = ng; de[nk] = k; push(nk, ng + h(nk)); }
      }
    }
    if (de[fin] === -1 && fin !== ini) return null;
    const celdas = []; for (let k = fin; k !== -1; k = de[k]) celdas.push(NAV.centro(k % W, (k / W) | 0));
    celdas.reverse();
    // suavizado: saltarse puntos mientras haya línea recta andable
    const out = []; let cur = [ax, az], idx = 0;
    while (idx < celdas.length - 1) {
      let lejos = idx + 1;
      for (let m = celdas.length - 1; m > idx + 1; m--) if (NAV.linea(cur[0], cur[1], celdas[m][0], celdas[m][1], NAV.anda)) { lejos = m; break; }
      out.push(celdas[lejos]); cur = celdas[lejos]; idx = lejos;
    }
    if (!out.length) out.push([bx, bz]);
    return out;
  };
  NAV.aleatoria = function () {
    for (let n = 0; n < 500; n++) {
      const i = (Math.random() * NAV.W) | 0, j = (Math.random() * NAV.H) | 0;
      if (NAV.ok(NAV.anda, i, j)) return NAV.centro(i, j);
    }
    return [NAV.x0 + NAV.W * NAV.c / 2, NAV.z0 + NAV.H * NAV.c / 2];
  };

  /* ═════════════ SONIDOS ═════════════ */
  const SFX = {};
  ['susto', 'flores', 'recoger', 'impacto'].forEach((n) => { SFX[n] = 'audio/clark/' + n + '.mp3?v=2'; });
  // Disparos: cinco grabaciones distintas (Freesound 883068, serutonin-deprivd); se elige
  // una al azar sin repetir la anterior y con un pequeño cambio de tono.
  const DISPAROS = [1, 2, 3, 4, 5].map((k) => 'audio/clark/disparo' + k + '.mp3?v=1');
  DISPAROS.forEach((u) => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l); });
  let ultimoDisparo = -1;
  function sonar(n, vol) {
    try {
      let url = SFX[n], ritmo = 1;
      if (n === 'disparo') {
        let k; do { k = Math.floor(Math.random() * DISPAROS.length); } while (k === ultimoDisparo && DISPAROS.length > 1);
        ultimoDisparo = k; url = DISPAROS[k]; ritmo = 0.94 + Math.random() * 0.12;
      }
      const a = new Audio(url); a.volume = vol || 0.9;
      if (ritmo !== 1) { a.preservesPitch = false; a.mozPreservesPitch = false; a.playbackRate = ritmo; }
      a.play().catch(() => {});
    } catch (e) {}
  }

  /* ═════════════ OÍDO: micrófono y ruidos del juego ═════════════ */
  const OIDO = window.OIDO = { activo: false, db: -100, umbral: -32, tAlto: 0, ultimoRuido: 0 };
  // Se llama al pulsar ENTRAR (hace falta un toque para pedir permiso del micrófono)
  OIDO.iniciar = async function () {
    if (OIDO.activo || OIDO.pidiendo || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    OIDO.pidiendo = true;
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      ctx.createMediaStreamSource(st).connect(an);   // solo se analiza: no se graba ni se reproduce
      OIDO.an = an; OIDO.buf = new Float32Array(an.fftSize); OIDO.ctx = ctx; OIDO.activo = true;
      document.addEventListener('click', () => { if (ctx.state === 'suspended') ctx.resume(); });
      console.info('[clark] micrófono activo: el Capitán Clark te oye');
    } catch (e) { console.info('[clark] sin micrófono:', e && e.message); }
    OIDO.pidiendo = false;
  };
  OIDO.medir = function () {
    if (!OIDO.activo) return -100;
    OIDO.an.getFloatTimeDomainData(OIDO.buf);
    let s = 0; for (let i = 0; i < OIDO.buf.length; i++) s += OIDO.buf[i] * OIDO.buf[i];
    return (OIDO.db = 10 * Math.log10(s / OIDO.buf.length + 1e-12));
  };
  // Un ruido en (x,z) que se oye hasta «radio» metros. Lo decide quien mueve al capitán.
  window.CLARK_RUIDO = function (x, z, radio) {
    if (!enHub() || !clarkActivo()) return;
    if (soyAutoridad()) { if (window.CLARK) CLARK.oir(x, z, radio); }
    else if (window.RED) RED.emitir({ t: 'clark-ruido', x: +x.toFixed(2), z: +z.toFixed(2), r: radio });
  };

  /* ═════════════ JUGADORES (yo + los demás en el hub) ═════════════ */
  const YO = { inmuneHasta: 0 };
  window.CLARK_YO = YO;
  function enHub() { return window.MR && MR.mundoActual === '#world_1' && MR.estado !== 'aula'; }
  function objetivos() {
    const lista = [];
    const ahora = Date.now();
    if (enHub() && clarkActivo() && ahora > YO.inmuneHasta) {
      const h = MR.cabezaLocal(); lista.push({ id: RED_ID(), x: h.x, z: h.z, yo: true });
    }
    if (window.RED && RED.pares) Object.values(RED.pares).forEach((p) => {
      const d = p.datos;
      if (d && d.s === '#world_1' && !d.ck && d.id && performance.now() - p.ultimo < 4000)
        lista.push({ id: d.id, x: d.h[0], z: d.h[2], yo: false });
    });
    return lista;
  }
  const RED_ID = () => (window.RED && RED.miId) || 'solo';
  // ¿Me toca mover al capitán? (el identificador menor de los que están en el hub)
  function soyAutoridad() {
    if (!enHub()) return false;
    let min = RED_ID();
    if (window.RED && RED.pares) Object.values(RED.pares).forEach((p) => {
      const d = p.datos;
      if (d && d.s === '#world_1' && d.id && performance.now() - p.ultimo < 4000 && d.id < min) min = d.id;
    });
    return min === RED_ID();
  }

  /* ═════════════ VELO ROJO DEL SUSTO ═════════════ */
  let veloRojo = null;
  function susto() {
    const cam = document.querySelector('#camara'); const co = cam && (cam.getObject3D('camera') || cam.object3D);
    if (!co) return;
    if (!veloRojo) {
      veloRojo = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xaa0000, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      veloRojo.position.set(0, 0, -0.24); veloRojo.renderOrder = 9998; veloRojo.frustumCulled = false; co.add(veloRojo);
    }
    sonar('susto', 1);
    const t0 = performance.now();
    const anim = () => {
      const t = performance.now() - t0;
      veloRojo.material.opacity = t < 250 ? t / 250 * 0.85 : t < 1100 ? 0.85 : Math.max(0, 0.85 - (t - 1100) / 700);
      veloRojo.visible = veloRojo.material.opacity > 0.01;
      if (t < 1900) requestAnimationFrame(anim);
    };
    anim();
    YO.inmuneHasta = Date.now() + CLARK_CFG.gracia;
    setTimeout(() => { if (typeof goWorld === 'function') goWorld('#world_1'); }, 900);
  }

  /* ═════════════ COMPONENTE: CAPITÁN PERSEGUIDOR ═════════════ */
  AFRAME.registerComponent('capitan-perseguidor', {
    init: function () {
      const el = this.el, cfg = CLARK_CFG;
      this.estado = 'espera';           // espera · deambula · aviso · persigue · busca · flores
      this.tEstado = performance.now();
      this.tReaparece = performance.now() + 4000;
      this.pos = new V3(0, 0, 0); this.yaw = 0;
      this.camino = null; this.tCamino = 0; this.objetivo = null; this.ultimoVisto = null;
      this.tEnvio = 0; this.remoto = null;
      el.setAttribute('sin-colision', '');
      el.object3D.visible = false;
      // Modelo (un contenedor gira y escala; el GLB va dentro)
      this.cuerpo = document.createElement('a-entity');
      this.cuerpo.setAttribute('gltf-model', cfg.modelo);
      this.cuerpo.setAttribute('rotation', `0 ${cfg.giro} 0`);
      el.appendChild(this.cuerpo);
      this.cuerpo.addEventListener('model-loaded', () => this.ajustarModelo());
      // Pasos (sonido posicional en bucle)
      el.setAttribute('sound__pasos', 'src: url(audio/clark/pasos.mp3); loop: true; volume: 2.2; refDistance: 2; rolloffFactor: 1.4; poolSize: 1');
      // Ramo
      this.ramo = document.createElement('a-entity');
      this.ramo.setAttribute('ramo-flores', '');
      this.ramo.object3D.visible = false;
      document.querySelector('#world_1').appendChild(this.ramo);   // fuera del capitán: se queda donde cayó
      window.CLARK = this;
      // Aviso sobre la cabeza: «?» cuando oye algo, «!» cuando te ve
      this.lienzo = document.createElement('canvas'); this.lienzo.width = this.lienzo.height = 128;
      this.texAviso = new THREE.CanvasTexture(this.lienzo);
      this.aviso = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texAviso, transparent: true, depthTest: false }));
      this.aviso.scale.set(0.6, 0.6, 0.6); this.aviso.renderOrder = 998; this.aviso.visible = false;
      this.el.object3D.add(this.aviso); this.signo = '';
      // Al entrar en el hub: margen de 20 s
      this.alCambiar = (e) => { if (e.detail && e.detail.mundo === '#world_1') YO.inmuneHasta = Date.now() + cfg.gracia; };
      el.sceneEl.addEventListener('mundo-cambiado', this.alCambiar);
      YO.inmuneHasta = Date.now() + cfg.gracia;
      // En el aula: tan alto como quepa bajo el techo
      this.alSala = () => {
        const nueva = Math.max(1.6, Math.min(cfg.escalaMax, (window.SALA ? SALA.techo : 2.7) - 0.25));
        if (Math.abs(nueva - cfg.escala) > 0.01) { cfg.escala = nueva; if (this.cuerpo.getObject3D('mesh')) this.ajustarModelo(); }
        if (this.estado !== 'flores') { this.cambiar('espera'); this.tReaparece = performance.now() + 3000; this.camino = null; }
      };
      document.addEventListener('sala-lista', this.alSala);
    },
    remove: function () { this.el.sceneEl.removeEventListener('mundo-cambiado', this.alCambiar); document.removeEventListener('sala-lista', this.alSala); },

    ponerSigno: function (signo) {
      if (signo === this.signo) return;
      this.signo = signo;
      this.aviso.visible = !!signo;
      if (!signo) return;
      const c = this.lienzo.getContext('2d'); c.clearRect(0, 0, 128, 128);
      c.fillStyle = signo === '!' ? '#ff3344' : '#ffd23f';
      c.beginPath(); c.arc(64, 64, 58, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#111'; c.font = 'bold 96px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(signo, 64, 70);
      this.texAviso.needsUpdate = true;
    },
    // Ha oído algo: va a mirar (solo si no te está persiguiendo ya)
    oir: function (x, z, radio) {
      if (!['deambula', 'busca', 'quieto'].includes(this.estado)) return;
      if (Math.hypot(x - this.pos.x, z - this.pos.z) > radio) return;
      this.ultimoVisto = [x, z]; this.camino = null;
      if (this.estado === 'busca') this.tEstado = performance.now(); else this.cambiar('busca');
      this.limiteBusca = 20000;
    },

    ajustarModelo: function () {
      const mesh = this.cuerpo.getObject3D('mesh'); if (!mesh) return;
      mesh.position.set(0, 0, 0); mesh.scale.set(1, 1, 1); mesh.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(mesh.parent.matrixWorld).invert();   // caja en coordenadas locales
      const caja = new THREE.Box3().setFromObject(mesh).applyMatrix4(inv), tam = caja.getSize(new V3());
      const s = CLARK_CFG.escala / Math.max(0.01, tam.y);
      mesh.scale.setScalar(s);
      // pies en el suelo y centrado
      const c = caja.getCenter(new V3());
      mesh.position.set(-c.x * s, -caja.min.y * s, -c.z * s);
      // Animaciones (si el GLB las trae)
      this.clips = (mesh.animations || []).map((a) => a.name);
      this.animActual = '';
      this.mixer = null;
      if (CLARK_CFG.animExterna && !this.buscarClip(CLARK_CFG.animAndar)) this.cargarAnimExterna(mesh);
      this.ponerAnim('quieto');
    },
    /* Pasa una animación de otro GLB a este modelo, hueso por hueso (mismo nombre).
       Solo se usan los giros, y el desplazamiento de la cadera se ajusta a la altura del capitán. */
    cargarAnimExterna: function (mesh) {
      const Loader = THREE.GLTFLoader; if (!Loader) return;
      new Loader().load(CLARK_CFG.animExterna, (gltf) => {
        const huesos = {}; let cadera = null;
        mesh.traverse((o) => { if (o.isBone) { huesos[o.name] = o; if (/hips$/i.test(o.name)) cadera = o; } });
        let fuenteCadera = null; gltf.scene.traverse((o) => { if (/hips$/i.test(o.name)) fuenteCadera = o; });
        const k = cadera && fuenteCadera && fuenteCadera.position.y ? cadera.position.y / fuenteCadera.position.y : 1;
        let total = 0, casan = 0;
        const clips = gltf.animations.map((clip) => {
          const pistas = [];
          clip.tracks.forEach((t) => {
            total++;
            const hueso = t.name.slice(0, t.name.lastIndexOf('.'));
            if (!huesos[hueso]) return;
            casan++;
            if (t.name.endsWith('.position')) { const c = t.clone(); for (let i = 0; i < c.values.length; i++) c.values[i] *= k; pistas.push(c); }
            else pistas.push(t);
          });
          return new THREE.AnimationClip(clip.name, clip.duration, pistas);
        });
        // Basta con que casen los huesos principales (cadera, columna y piernas): los dedos pueden faltar
        const clave = ['Hips', 'Spine', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftArm', 'RightArm'];
        const principales = clave.filter((n) => Object.keys(huesos).some((h) => h.endsWith(n))).length;
        if (!clips.length || principales < clave.length || casan < 12) {
          console.info('[clark] el esqueleto del capitán no es de Meshy/Mixamo: la cojera no se puede aplicar (' + casan + '/' + total + ' pistas).');
          return;
        }
        this.mixer = new THREE.AnimationMixer(mesh);
        this.accion = this.mixer.clipAction(clips[0]); this.accion.play();
        this.clips = clips.map((c) => c.name);
        console.info('[clark] cojera aplicada (' + casan + '/' + total + ' pistas, cadera ×' + k.toFixed(2) + ')');
      }, undefined, (e) => console.warn('[clark] no se pudo cargar', CLARK_CFG.animExterna, e));
    },
    buscarClip: function (clave) {
      if (!this.clips || !this.clips.length || !clave) return null;
      return this.clips.find((n) => n.toLowerCase().includes(clave.toLowerCase())) || null;
    },
    ponerAnim: function (tipo) {
      const cfg = CLARK_CFG;
      const quieto = tipo === 'quieto' && this.buscarClip(cfg.animQuieto);
      // sin animación de quieto: la de andar congelada
      const nombre = tipo === 'correr' ? (this.buscarClip(cfg.animCorrer) || this.buscarClip(cfg.animAndar))
        : tipo === 'andar' ? this.buscarClip(cfg.animAndar) : (quieto || this.buscarClip(cfg.animAndar));
      this.tipoAnim = tipo;
      if (this.mixer) return;   // animación externa: el ritmo se ajusta en tick()
      if (performance.now() < (this.aturdidoHasta || 0)) return;   // termina antes la reacción al impacto
      const ritmo = tipo === 'correr' ? 2.2 : (tipo === 'quieto' && !quieto) ? 0 : 1.4;
      const clave = nombre + '@' + ritmo;
      if (!nombre || clave === this.animActual) return;
      this.animActual = clave;
      const cambiaClip = (this.cuerpo.getAttribute('animation-mixer') || {}).clip !== nombre;
      const previas = cambiaClip ? this.accionesVivas() : [];
      this.cuerpo.setAttribute('animation-mixer', { clip: nombre, loop: 'repeat', crossFadeDuration: 0.3, timeScale: ritmo });
      if (cambiaClip) this.rebobinar(0.3, previas);
    },
    // Un impacto de bala: reacción, sonido y, al sexto, flores (sin marcador de vida)
    golpe: function (desdeRed, n, x, z) {
      if (this.estado === 'flores' || this.estado === 'espera') return;
      const ahora = performance.now();
      this.impactos = this.impactos || 0;
      if (desdeRed) { if (!(n > this.impactos)) return; this.impactos = n; }
      else { if (ahora - (this.tGolpe || 0) < 120) return; this.impactos++; }
      this.tGolpe = ahora;
      // quién ha disparado (para ir a por él), en coordenadas compartidas del aula
      if (!desdeRed) { const h = MR.cabezaLocal ? MR.cabezaLocal() : MR.cabeza(); x = h.x; z = h.z; }
      if (!desdeRed && window.RED) RED.emitir({ t: 'clark-golpe', n: this.impactos, x: +x.toFixed(2), z: +z.toFixed(2) });
      if (soyAutoridad() && typeof x === 'number') {
        if (this.estado === 'deambula' || this.estado === 'aviso') this.cambiar('busca');
        this.ultimoVisto = [x, z]; this.camino = null; this.limiteBusca = 15000;
      }
      if (this.impactos >= CLARK_CFG.vida) return this.convertir(desdeRed);
      sonar('impacto', 0.9);
      this.reaccionar();
    },
    /* Fin del tambaleo: vuelve a andar/correr/quieto. OJO: el temporizador puede
       saltar unas décimas de milisegundo ANTES de «aturdidoHasta» y entonces
       ponerAnim() no hacía nada: se quedaba sin animación (en cruz). Ahora se
       borra el aturdimiento primero, y tick() lo vigila por si acaso. */
    volverDeImpacto: function () {
      clearTimeout(this.tReaccion);
      this.aturdidoHasta = 0;
      this.animActual = '';
      this.ponerAnim(this.tipoAnim || 'quieto');
    },
    reaccionar: function () {
      const cfg = CLARK_CFG, clip = this.buscarClip(cfg.animImpacto);
      this.aturdidoHasta = performance.now() + cfg.aturdido;
      clearTimeout(this.tReaccion);
      this.tReaccion = setTimeout(() => this.volverDeImpacto(), cfg.aturdido);
      if (!clip || this.mixer) return;
      // alternar «X» / «X*» obliga a reiniciar la animación aunque ya se esté viendo
      this.alterno = !this.alterno;
      this.animActual = 'impacto';
      const previas = this.accionesVivas();
      this.cuerpo.setAttribute('animation-mixer', { clip: clip + (this.alterno ? '*' : ''), loop: 'once', clampWhenFinished: true, crossFadeDuration: 0.12, timeScale: 1.6 });
      this.rebobinar(0.12, previas);
    },
    /* animation-mixer reutiliza la misma acción de three.js: si ya terminó una vez
       o se apagó al fundirse, el modelo se queda en pose de reposo (en T). Se rebobina. */
    rebobinar: function (fundido, previas) {
      const am = this.cuerpo.components['animation-mixer'];
      if (!am || !am.activeActions) return;
      previas = previas || [];
      // animation-mixer para en seco (o a medias) lo que se veía: se recupera tal cual
      // estaba y se apaga poco a poco mientras entra lo nuevo. Los pesos siempre suman 1:
      // nunca hay un instante «sin animación», que es cuando el modelo se pone en cruz.
      const otras = previas.filter((p) => !am.activeActions.includes(p.accion));
      const misma = previas.some((p) => am.activeActions.includes(p.accion));
      const total = otras.reduce((s, p) => s + p.peso, 0);
      otras.forEach((p) => {
        const v = p.accion; v.enabled = true; v.play(); v.time = p.tiempo;
        v.setEffectiveWeight(p.peso / total); v.fadeOut(fundido);
      });
      am.activeActions.forEach((a) => {
        a.reset(); a.play();
        if (otras.length) a.fadeIn(fundido);
        else a.setEffectiveWeight(1);   // misma animación otra vez (dos balazos seguidos) o recién aparecido
      });
    },
    // animaciones que se están viendo ahora mismo (con su instante y su peso)
    accionesVivas: function () {
      const am = this.cuerpo.components['animation-mixer'];
      if (!am || !am.mixer) return [];
      return am.mixer._actions.filter((a) => a.enabled && a.getEffectiveWeight() > 0.05)
        .sort((a, b) => b.getEffectiveWeight() - a.getEffectiveWeight())
        .map((a) => ({ accion: a, tiempo: a.time, peso: a.getEffectiveWeight() }));
    },

    /* ── cambios de estado ── */
    cambiar: function (e) {
      if (this.estado === e) return;
      this.estado = e; this.tEstado = performance.now();
      if (e === 'busca') this.limiteBusca = 8000;
      const pasos = this.el.components.sound__pasos;
      if (pasos) { if (e === 'aviso' || e === 'persigue' || e === 'busca') pasos.playSound(); else pasos.stopSound(); }
      this.ponerAnim(e === 'persigue' ? 'correr' : (e === 'deambula' || e === 'busca') ? 'andar' : 'quieto');
    },
    aparecer: function (x, z) {
      this.pos.set(x, 0, z); this.camino = null;
      this.impactos = 0; this.aturdidoHasta = 0;
      this.ramo.object3D.visible = false;
      this.cambiar('deambula');
    },
    // Lo llama la pistola al acertar (y la red cuando acierta otro)
    convertir: function (desdeRed) {
      if (this.estado === 'flores' || this.estado === 'espera') return;
      this.cambiar('flores');
      this.tReaparece = performance.now() + CLARK_CFG.reaparicion;
      this.ramo.components['ramo-flores'].brotar(this.pos.x, this.pos.z);
      sonar('flores', 0.9);
      if (!desdeRed && window.RED) RED.emitir({ t: 'clark-flores' });
    },

    /* ── simulación (solo la autoridad) ── */
    elegirAparicion: function (objs) {
      const cand = (typeof sitiosCapitan !== 'undefined' ? sitiosCapitan.map((s) => [s.x, s.z]) : []);
      for (let n = 0; n < 40; n++) cand.push(NAV.aleatoria());
      cand.sort(() => Math.random() - 0.5);
      for (const [x, z] of cand) {
        if (!NAV.andable(x, z)) continue;
        const lejos = objs.every((o) => Math.hypot(o.x - x, o.z - z) > CLARK_CFG.distAparicion && !NAV.linea(x, z, o.x, o.z));
        if (lejos) return [x, z];
      }
      // En un aula abierta casi nunca hay un sitio fuera de la vista: el más lejano de todos (> 2,5 m)
      let mejor = null, dm = 2.5;
      for (const [x, z] of cand) {
        if (!NAV.andable(x, z)) continue;
        const d = Math.min(...objs.map((o) => Math.hypot(o.x - x, o.z - z)));
        if (d > dm) { dm = d; mejor = [x, z]; }
      }
      return mejor;
    },
    verA: function (objs) {
      let mejor = null, dmin = Infinity;
      objs.forEach((o) => {
        const d = Math.hypot(o.x - this.pos.x, o.z - this.pos.z);
        if (d < CLARK_CFG.vision && d < dmin && NAV.linea(this.pos.x, this.pos.z, o.x, o.z)) { mejor = o; dmin = d; }
      });
      return mejor;
    },
    irHacia: function (x, z, vel, dt, ahora) {
      if (!this.camino || ahora - this.tCamino > 500) { this.camino = NAV.camino(this.pos.x, this.pos.z, x, z); this.tCamino = ahora; }
      if (!this.camino || !this.camino.length) return true;
      const [wx, wz] = this.camino[0];
      const dx = wx - this.pos.x, dz = wz - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.15) { this.camino.shift(); return !this.camino.length; }
      const paso = Math.min(d, vel * dt);
      this.pos.x += dx / d * paso; this.pos.z += dz / d * paso;
      const objetivoYaw = Math.atan2(dx, dz);
      let dy = objetivoYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * 8);
      return false;
    },
    simular: function (dt, ahora) {
      const cfg = CLARK_CFG, objs = objetivos();
      // tambaleándose por un balazo: no se mueve hasta que acaba la reacción
      if (ahora < (this.aturdidoHasta || 0) && this.estado !== 'espera' && this.estado !== 'flores') return;
      switch (this.estado) {
        case 'espera':
        case 'flores':
          if (ahora > this.tReaparece && objs.length) {
            const p = this.elegirAparicion(objs);
            if (p) this.aparecer(p[0], p[1]); else this.tReaparece = ahora + 3000;
          }
          return;
        case 'deambula': {
          const v = this.verA(objs);
          if (v) { this.objetivo = v.id; this.ultimoVisto = [v.x, v.z]; this.camino = null; return this.cambiar('aviso'); }
          if (!this.destino || this.irHacia(this.destino[0], this.destino[1], cfg.velAndar, dt, ahora) || ahora - this.tEstado > 25000) {
            this.destino = NAV.aleatoria(); this.camino = null; this.tEstado = ahora;
          }
          return;
        }
        case 'aviso': {   // se oyen los pasos; aún no corre
          const v = this.verA(objs); if (v) this.ultimoVisto = [v.x, v.z];
          const o = this.ultimoVisto; if (o) this.yaw = Math.atan2(o[0] - this.pos.x, o[1] - this.pos.z);
          if (ahora - this.tEstado > cfg.aviso) this.cambiar(v ? 'persigue' : 'deambula');
          return;
        }
        case 'persigue': {
          const v = this.verA(objs);
          if (!v) { this.camino = null; return this.cambiar('busca'); }
          if (v.id !== this.objetivo) { this.objetivo = v.id; this.camino = null; }
          this.ultimoVisto = [v.x, v.z];
          this.irHacia(v.x, v.z, cfg.velCorrer, dt, ahora);
          if (Math.hypot(v.x - this.pos.x, v.z - this.pos.z) < cfg.alcance) this.pillar(v);
          return;
        }
        case 'busca': {
          const v = this.verA(objs);
          if (v) { this.objetivo = v.id; this.camino = null; return this.cambiar('persigue'); }
          const o = this.ultimoVisto;
          if (!o || this.irHacia(o[0], o[1], cfg.velAndar * 1.4, dt, ahora) || ahora - this.tEstado > (this.limiteBusca || 8000)) this.cambiar('deambula');
          return;
        }
      }
    },
    pillar: function (v) {
      this.cambiar('deambula'); this.destino = NAV.aleatoria(); this.camino = null;
      if (v.yo) susto();
      else if (window.RED) RED.emitir({ t: 'clark-pilla', id: v.id });
    },

    /* ── red ── */
    recibir: function (d) {
      if (d.t === 'clark-flores') return this.convertir(true);
      if (d.t === 'clark-golpe') return this.golpe(true, d.n, d.x, d.z);
      if (d.t === 'clark-pilla') { if (d.id === RED_ID() && enHub()) susto(); return; }
      if (d.t === 'clark-ruido') { if (soyAutoridad()) this.oir(d.x, d.z, d.r); return; }
      if (d.t === 'clark' && !soyAutoridad()) this.remoto = d;
    },
    enviar: function (ahora) {
      if (!window.RED || !RED.numero || !RED.numero() || ahora - this.tEnvio < 100) return;
      this.tEnvio = ahora;
      RED.emitir({ t: 'clark', e: this.estado, x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2), y: +this.yaw.toFixed(2),
        r: Math.max(0, Math.round(this.tReaparece - ahora)) });
    },
    aplicarRemoto: function (dt) {
      const d = this.remoto; if (!d) return;
      if (d.e === 'flores' && this.estado !== 'flores') this.convertir(true);
      if (d.e !== 'flores' && this.estado !== d.e) { if (this.estado === 'flores' || this.estado === 'espera') this.pos.set(d.x, 0, d.z); this.cambiar(d.e); }
      this.tReaparece = performance.now() + d.r;
      const k = Math.min(1, dt * 8);
      this.pos.x += (d.x - this.pos.x) * k; this.pos.z += (d.z - this.pos.z) * k;
      let dy = d.y - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * k;
    },

    tick: function (t, dtMs) {
      const dt = Math.min(0.1, (dtMs || 16) / 1000), ahora = performance.now();
      const activo = clarkActivo() && NAV.anda;
      if (!activo) { this.el.object3D.visible = false; const p = this.el.components.sound__pasos; if (p && p.isPlaying) p.stopSound(); return; }
      // red de seguridad: terminado el tambaleo, nunca se queda con la animación del impacto
      if (this.animActual === 'impacto' && ahora >= (this.aturdidoHasta || 0)) this.volverDeImpacto();
      if (soyAutoridad()) { this.simular(dt, ahora); this.enviar(ahora); }
      else this.aplicarRemoto(dt);
      // dibujar
      const vivo = this.estado !== 'espera' && this.estado !== 'flores';
      this.el.object3D.visible = vivo;
      this.el.object3D.position.set(this.pos.x, 0, this.pos.z);
      this.el.object3D.rotation.set(0, this.yaw, 0);
      // signo sobre la cabeza
      this.ponerSigno(!vivo ? '' : (this.estado === 'aviso' || this.estado === 'persigue') ? '!' : this.estado === 'busca' ? '?' : '');
      this.aviso.position.set(0, CLARK_CFG.escala + 0.45, 0);
      // micrófono: si hablas alto, te oye (cuanto más alto, desde más lejos)
      if (OIDO.activo && enHub() && ahora > YO.inmuneHasta) {
        const db = OIDO.medir();
        if (db > OIDO.umbral) { if (!OIDO.tAlto) OIDO.tAlto = ahora; } else OIDO.tAlto = 0;
        if (OIDO.tAlto && ahora - OIDO.tAlto > 150 && ahora - OIDO.ultimoRuido > 1500) {
          OIDO.ultimoRuido = ahora;
          const radio = Math.min(35, 12 + (db - OIDO.umbral) * 1.2);
          const h = MR.cabezaLocal(); window.CLARK_RUIDO(h.x, h.z, radio);
        }
      }
      // animación externa (cojera): quieto = congelada; andar = normal; correr = más deprisa
      if (this.mixer) {
        const ritmo = this.tipoAnim === 'correr' ? 2.2 : this.tipoAnim === 'andar' ? 1.4 : 0;
        if (ritmo) this.mixer.update(dt * ritmo);
      }
      // balanceo de andar si el modelo no tiene animaciones
      else if (this.cuerpo.object3D && (!this.clips || !this.clips.length)) {
        const mov = this.tipoAnim === 'correr' ? 1 : this.tipoAnim === 'andar' ? 0.5 : 0;
        const f = t / 1000 * (mov ? 7 * mov + 3 : 1.2);
        this.cuerpo.object3D.position.y = mov ? Math.abs(Math.sin(f)) * 0.06 * mov : Math.sin(f) * 0.01;
        this.cuerpo.object3D.rotation.z = mov ? Math.sin(f) * 0.06 * mov : 0;
      }
    }
  });

  /* ═════════════ RAMO DE FLORES (provisional o GLB) ═════════════ */
  AFRAME.registerComponent('ramo-flores', {
    init: function () {
      const el = this.el;
      el.setAttribute('sin-colision', '');
      if (CLARK_CFG.ramo) {
        el.innerHTML = `<a-entity gltf-model="${CLARK_CFG.ramo}"></a-entity>`;
        el.firstChild.addEventListener('model-loaded', (e) => {
          const m = e.detail.model; m.position.set(0, 0, 0); m.scale.set(1, 1, 1); m.updateMatrixWorld(true);
          const caja = new THREE.Box3().setFromObject(m).applyMatrix4(new THREE.Matrix4().copy(m.parent.matrixWorld).invert()), tam = caja.getSize(new V3());
          const s = (CLARK_CFG.alturaRamo || 1.1) / Math.max(0.01, tam.y); m.scale.setScalar(s);
          const c = caja.getCenter(new V3()); m.position.set(-c.x * s, -caja.min.y * s, -c.z * s);
        });
      } else {
        // Ramo provisional: cucurucho + flores de colores + hojas (a escala de persona)
        const col = ['#ff5c8a', '#ffd23f', '#ff8c42', '#c46bff', '#ff4d4d', '#7dd3fc', '#ffffff'];
        let h = '<a-cone position="0 0.35 0" radius-bottom="0.06" radius-top="0.3" height="0.7" material="color: #f3e9d2; side: double"></a-cone>';
        for (let k = 0; k < 9; k++) {
          const a = k / 9 * Math.PI * 2, r = k ? 0.17 : 0;
          const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.78 + (k ? Math.random() * 0.1 : 0.14);
          h += `<a-sphere position="${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}" radius="${(0.09 + Math.random() * 0.03).toFixed(2)}" segments-width="10" segments-height="8" material="color: ${col[k % col.length]}; roughness: 0.6"></a-sphere>`;
          h += `<a-sphere position="${(x * 0.9).toFixed(2)} ${(y + 0.02).toFixed(2)} ${(z * 0.9).toFixed(2)}" radius="0.035" material="color: #ffe066; shader: flat"></a-sphere>`;
        }
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; h += `<a-cone position="${(Math.cos(a) * 0.22).toFixed(2)} 0.74 ${(Math.sin(a) * 0.22).toFixed(2)}" rotation="${(Math.sin(a) * 50).toFixed(0)} 0 ${(-Math.cos(a) * 50).toFixed(0)}" radius-bottom="0.05" radius-top="0" height="0.22" material="color: #3fa34d"></a-cone>`; }
        el.innerHTML = `<a-entity class="ramo" scale="1.2 1.2 1.2">${h}</a-entity>`;
      }
      // Partículas (pétalos que salen disparados)
      this.particulas = [];
      const grupo = new THREE.Group(); el.object3D.add(grupo); this.grupo = grupo;
      const colores = [0xff5c8a, 0xffd23f, 0xc46bff, 0x7dd3fc, 0xffffff];
      for (let k = 0; k < 28; k++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: colores[k % colores.length], transparent: true }));
        m.visible = false; grupo.add(m); this.particulas.push({ m, v: new V3() });
      }
      this.t0 = -1;
    },
    brotar: function (x, z) {
      this.el.object3D.position.set(x, 0, z);
      this.el.object3D.visible = true;
      this.t0 = performance.now();
      this.particulas.forEach((p) => {
        p.m.position.set(0, 1.0, 0); p.m.visible = true; p.m.material.opacity = 1;
        p.v.set((Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 4);
      });
    },
    tick: function (t, dtMs) {
      if (this.t0 < 0) return;
      const e = (performance.now() - this.t0) / 1000, dt = Math.min(0.05, (dtMs || 16) / 1000);
      // crece con rebote
      const r = this.el.querySelector('.ramo') || this.el.firstChild;
      if (r && r.object3D) { const s = e < 0.6 ? Math.sin(e / 0.6 * Math.PI * 0.5) * 1.25 : 1.2 + Math.sin(e * 2) * 0.02; r.object3D.scale.setScalar(Math.max(0.01, s)); r.object3D.rotation.y = e * 0.4; }
      this.particulas.forEach((p) => {
        if (!p.m.visible) return;
        p.v.y -= 6 * dt; p.m.position.addScaledVector(p.v, dt);
        p.m.material.opacity = Math.max(0, 1 - e / 1.6); if (e > 1.6) p.m.visible = false;
      });
      if (CLARK && CLARK.estado !== 'flores' && e > 1) { this.el.object3D.visible = false; this.t0 = -1; }
    }
  });

  /* ═════════════ PISTOLA ═════════════ */
  const PISTOLA = window.PISTOLA = { enMano: false, ultimoDisparo: 0, gatillo: false };
  const DEPURAR_MANO = new URLSearchParams(location.search).get('depurar') === '1';
  // distancia de un punto P al segmento AB
  function distSegmento(P, A, B) {
    const ab = new V3().subVectors(B, A), t = Math.max(0, Math.min(1, new V3().subVectors(P, A).dot(ab) / Math.max(ab.lengthSq(), 1e-8)));
    return P.distanceTo(A.clone().addScaledVector(ab, t));
  }
  AFRAME.registerComponent('pistola-flores', {
    init: function () {
      const el = this.el, cfg = PISTOLA_CFG;
      el.setAttribute('sin-colision', '');
      this.arma = document.createElement('a-entity');
      if (cfg.modelo) {
        // El GLB se escala a su longitud real y se coloca para que la empuñadura quede en la mano
        const m = document.createElement('a-entity');
        m.setAttribute('gltf-model', cfg.modelo);
        m.addEventListener('model-loaded', () => {
          const o = m.getObject3D('mesh'); if (!o) return;
          o.position.set(0, 0, 0); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0);
          o.rotation.set(...cfg.giro.map((g) => THREE.MathUtils.degToRad(g)));
          o.updateMatrixWorld(true);
          // caja ya girada, en el sistema del contenedor (cañón hacia -Z)
          const inv = new THREE.Matrix4().copy(m.object3D.matrixWorld).invert();
          const caja = new THREE.Box3().setFromObject(o).applyMatrix4(inv), tam = caja.getSize(new V3());
          const s = cfg.longitud / Math.max(0.001, tam.z);
          o.scale.setScalar(s);
          const agarre = new V3((caja.min.x + caja.max.x) / 2, caja.min.y + tam.y * cfg.empunadura[1], caja.max.z - tam.z * cfg.empunadura[0]);
          o.position.copy(agarre).multiplyScalar(-s);
          // boca del cañón: delante del todo, a la altura del cañón
          this.boca.set(0, (caja.max.y - tam.y * 0.1 - agarre.y) * s, (caja.min.z - agarre.z) * s - 0.01);
        });
        this.arma.appendChild(m);
      } else {
        // Pistola provisional de «rayos»: el cañón apunta a -Z
        this.arma.innerHTML = `
          <a-box position="0 0 -0.06" width="0.045" height="0.06" depth="0.2" material="color: #ff5ca8; metalness: 0.3; roughness: 0.4"></a-box>
          <a-cylinder position="0 0.005 -0.19" rotation="90 0 0" radius="0.018" height="0.08" material="color: #ffd23f; emissive: #ffd23f; emissiveIntensity: 0.6"></a-cylinder>
          <a-torus position="0 0.005 -0.12" radius="0.034" radius-tubular="0.007" material="color: #7dd3fc; emissive: #7dd3fc; emissiveIntensity: 0.5"></a-torus>
          <a-box position="0 -0.07 0.01" rotation="15 0 0" width="0.04" height="0.11" depth="0.05" material="color: #c46bff"></a-box>
          <a-sphere position="0 0.04 -0.02" radius="0.016" material="color: #ffffff; emissive: #7dff6b; emissiveIntensity: 0.8"></a-sphere>`;
      }
      el.appendChild(this.arma);
      this.halo = document.createElement('a-ring');
      this.halo.setAttribute('radius-inner', 0.25); this.halo.setAttribute('radius-outer', 0.32);
      this.halo.setAttribute('rotation', '-90 0 0'); this.halo.setAttribute('material', 'shader: flat; color: #ffd23f; opacity: 0.7; transparent: true; side: double');
      el.appendChild(this.halo);
      this.boca = new V3(0, 0.005, -0.24);
      this.colocarEnSitio();
      this.el.addEventListener('click', () => { if (!PISTOLA.enMano && enHub()) this.coger(); });
      document.addEventListener('disposicion-lista', () => { if (!PISTOLA.enMano) this.colocarEnSitio(); });
      this.proyectiles = [];
      this.alCambiar = (e) => { if (!e.detail || e.detail.mundo !== '#world_1') this.soltar(); };
      el.sceneEl.addEventListener('mundo-cambiado', this.alCambiar);
      // Mando derecho: gatillo
      const mando = document.querySelector('#mandoDer');
      if (mando) mando.addEventListener('triggerdown', () => { if (PISTOLA.enMano) this.disparar('mando'); });
      // Escritorio: clic o F
      el.sceneEl.addEventListener('mousedown', (e) => { if (PISTOLA.enMano && !MR.enXR()) this.disparar('raton'); });
      window.addEventListener('keydown', (e) => { if ((e.key === 'f' || e.key === 'F') && PISTOLA.enMano && !MR.enXR()) this.disparar('raton'); });
    },
    remove: function () { this.el.sceneEl.removeEventListener('mundo-cambiado', this.alCambiar); },
    colocarEnSitio: function () {
      const s = PISTOLA_CFG.sitio || { x: 0, y: -10, z: 0 };
      const w1 = document.querySelector('#world_1');
      if (this.el.parentNode !== w1) w1.appendChild(this.el);
      this.el.object3D.position.set(s.x, s.y, s.z);
      this.el.object3D.visible = !!PISTOLA_CFG.sitio;
      this.el.classList.add('clickable');
      this.el.object3D.quaternion.identity();
      this.arma.object3D.scale.setScalar(2.2);
      this.halo.object3D.visible = true;
      PISTOLA.enMano = false;
    },
    soltar: function () { if (PISTOLA.enMano) { this.colocarEnSitio(); if (this.laser) this.laser.visible = false; } },
    coger: function () {
      PISTOLA.enMano = true;
      this.el.classList.remove('clickable');
      this.el.object3D.visible = true;
      this.arma.object3D.scale.setScalar(1);
      this.arma.object3D.rotation.set(0, 0, 0);
      this.halo.object3D.visible = false;
      sonar('recoger', 0.8);
    },
    // Dónde está la mano / el mando derecho (posición y orientación de la pistola)
    poseMano: function (pos, quat) {
      const mano = document.querySelector('#manoDer'), c = mano && mano.components['mano-puntero'];
      if (c && c.seguida) {
        const j = c.j;
        const dir = j['index-finger-phalanx-proximal'].clone().sub(j['wrist']).normalize();
        const n = c.normalPalma.clone();
        const arriba = new V3().crossVectors(dir, n).normalize();
        const z = dir.clone().negate(), x = new V3().crossVectors(arriba, z).normalize(); arriba.crossVectors(z, x);
        quat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, arriba, z));
        pos.copy(j['index-finger-metacarpal']).lerp(j['middle-finger-metacarpal'], 0.5).addScaledVector(arriba, -0.035);
        return 'mano';
      }
      const mando = document.querySelector('#mandoDer'), tc = mando && mando.components['tracked-controls'];
      if (tc && tc.controller) {
        mando.object3D.updateMatrixWorld(true);
        mando.object3D.getWorldQuaternion(quat);
        pos.set(0, -0.02, -0.03).applyQuaternion(quat).add(mando.object3D.getWorldPosition(new V3()));
        return 'mando';
      }
      // escritorio: abajo a la derecha de la vista
      const cam = document.querySelector('#camara'), co = cam.getObject3D('camera') || cam.object3D;
      co.updateMatrixWorld(true); co.getWorldQuaternion(quat);
      pos.set(0.18, -0.2, -0.45).applyQuaternion(quat).add(co.getWorldPosition(new V3()));
      return 'raton';
    },
    /* Gesto «pistola con los dedos» con la mano derecha:
       · índice ESTIRADO y anular DOBLADO (el corazón puede ir como quiera);
       · disparo al BAJAR el pulgar sobre el lateral del índice; para volver a
         disparar hay que subirlo otra vez.
       Todas las medidas son proporcionales al tamaño de la mano (L = muñeca →
       nudillo del corazón), así vale igual para manos grandes y pequeñas.
       El umbral del pulgar se adapta a cada persona (lo alto que lo sube) y hay
       un margen de 0,35 s para los parpadeos del seguimiento (con la mano en
       pistola, el dorso tapa los dedos a las cámaras del casco). */
    gesto: function () {
      const ahora = performance.now();
      const mano = document.querySelector('#manoDer'), c = mano && mano.components['mano-puntero'];
      const g = this.g || (this.g = { pose: false, hasta: 0, armado: false, max: 0.5, r: 1 });
      let valida = false;
      if (c && c.seguida && c.j['ring-finger-tip'] && c.j['index-finger-phalanx-intermediate']) {
        const j = c.j, L = Math.max(0.05, j['wrist'].distanceTo(j['middle-finger-phalanx-proximal']));
        const indice = j['index-finger-tip'].distanceTo(j['index-finger-phalanx-proximal']) / L;     // estirado ≈ 0,9 · doblado ≈ 0,4
        const anular = j['ring-finger-tip'].distanceTo(j['ring-finger-phalanx-proximal']) / L;       // estirado ≈ 0,9 · doblado ≈ 0,4
        const pulgar = distSegmento(j['thumb-tip'], j['index-finger-phalanx-proximal'], j['index-finger-phalanx-intermediate']) / L;
        valida = indice > 0.62 && anular < 0.62;
        g.r = pulgar;
        if (valida) { g.hasta = ahora + 350; g.L = L; g.indice = indice; g.anular = anular; }
      }
      g.pose = valida || ahora < g.hasta;
      if (!g.pose) { g.armado = false; g.max = 0.5; this.mira(false); return; }
      if (valida) {
        // lo alto que sube el pulgar esta persona (se olvida poco a poco)
        g.max = Math.max(g.max * 0.999, g.r);
        const disparo = Math.min(0.34, Math.max(0.24, g.max * 0.55)), recarga = disparo + 0.08;
        if (g.armado && g.r < disparo) { g.armado = false; this.disparar('mano'); }
        else if (!g.armado && g.r > recarga) g.armado = true;
        g.umbral = disparo;
      }
      this.mira(true, g.armado);
      if (DEPURAR_MANO) this.depurar(c, g);
    },
    // Láser de mira: aparece cuando el gesto se reconoce (amarillo = listo, gris = sube el pulgar)
    mira: function (visible, lista) {
      if (!this.laser) {
        const geo = new THREE.BufferGeometry().setFromPoints([new V3(0, 0, 0), new V3(0, 0, -3)]);
        this.laser = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.7, depthWrite: false }));
        this.laser.frustumCulled = false; this.el.object3D.add(this.laser);
      }
      this.laser.visible = !!visible && PISTOLA.enMano;
      if (!this.laser.visible) return;
      this.laser.position.copy(this.boca);
      const destello = performance.now() - PISTOLA.ultimoDisparo < 120;
      this.laser.material.color.set(destello ? 0xffffff : (lista ? 0xffd23f : 0x888888));
      this.laser.material.opacity = destello ? 1 : (lista ? 0.75 : 0.35);
    },
    depurar: function (c, g) {
      const ahora = performance.now();
      if (ahora - (this.tDep || 0) < 200) return; this.tDep = ahora;
      if (!this.dep) { this.dep = document.createElement('a-entity'); this.dep.setAttribute('etiqueta-viva', 'text: ; width: 0.32; height: 0.12; bgColor: #000000; textColor: #00ff88'); this.el.sceneEl.appendChild(this.dep); }
      const f = (v) => (v == null ? '–' : v.toFixed(2));
      this.dep.setAttribute('etiqueta-viva', 'text', `índice ${f(g.indice)} ${g.indice > 0.62 ? '✓' : '✗'}  anular ${f(g.anular)} ${g.anular < 0.62 ? '✓' : '✗'}\npulgar ${f(g.r)} · dispara < ${f(g.umbral)} · ${g.armado ? 'LISTA' : 'sube el pulgar'}`);
      if (c && c.seguida) { const w = c.j['wrist']; this.dep.object3D.position.set(w.x, w.y + 0.14, w.z); this.dep.object3D.lookAt(MR.cabeza()); }
    },
    disparar: function () {
      const ahora = performance.now();
      if (ahora - PISTOLA.ultimoDisparo < PISTOLA_CFG.cadencia) return;
      PISTOLA.ultimoDisparo = ahora;
      const o = this.el.object3D; o.updateMatrixWorld(true);
      const ini = this.boca.clone().applyMatrix4(o.matrixWorld);
      const q = o.getWorldQuaternion(new THREE.Quaternion());
      const dir = new V3(0, 0, -1).applyQuaternion(q);
      // En escritorio se apunta al centro de la vista
      if (!MR.enXR()) { const co = document.querySelector('#camara').getObject3D('camera'); dir.set(0, 0, -1).applyQuaternion(co.getWorldQuaternion(new THREE.Quaternion())); }
      // todo en coordenadas del aula (#world_1)
      const w1 = document.querySelector('#world_1').object3D; w1.updateMatrixWorld(true);
      const invW = new THREE.Matrix4().copy(w1.matrixWorld).invert();
      ini.applyMatrix4(invW); dir.transformDirection(invW);
      const bala = new THREE.Group();
      const nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const brillo = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5ca8, transparent: true, opacity: 0.45, depthWrite: false }));
      const estela = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.5, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.5, depthWrite: false }));
      estela.rotation.x = Math.PI / 2; estela.position.z = 0.27;
      bala.add(nucleo, brillo, estela);
      bala.position.copy(ini); bala.lookAt(ini.clone().add(dir));
      w1.add(bala);
      this.proyectiles.push({ obj: bala, v: dir.multiplyScalar(PISTOLA_CFG.velocidad), rec: 0 });
      sonar('disparo', 0.85);
      { const h = MR.cabezaLocal(); window.CLARK_RUIDO(h.x, h.z, 12); }   // el disparo se oye
      // retroceso
      this.arma.object3D.position.z = 0.03;
    },
    moverProyectiles: function (dt) {
      const clark = window.CLARK;
      for (let k = this.proyectiles.length - 1; k >= 0; k--) {
        const p = this.proyectiles[k], a = p.obj.position.clone(), paso = p.v.clone().multiplyScalar(dt), b = a.clone().add(paso);
        let fin = false;
        // ¿Le da al capitán? (cápsula vertical de 0,45 m de radio)
        if (clark && clark.el.object3D.visible) {
          const c = clark.pos, n = Math.ceil(paso.length() / 0.1);
          for (let s = 0; s <= n && !fin; s++) {
            const q = a.clone().lerp(b, s / n);
            const radio = 0.45 * CLARK_CFG.escala / 1.85;   // la zona de impacto crece con él
            if (q.y > -0.1 && q.y < CLARK_CFG.escala + 0.1 && Math.hypot(q.x - c.x, q.z - c.z) < radio) { fin = true; clark.golpe(false); this.chispa(q, true); }
          }
        }
        // ¿Choca con una pared o se sale?
        if (!fin) {
          const n = Math.ceil(paso.length() / 0.12);
          for (let s = 1; s <= n; s++) {
            const q = a.clone().lerp(b, s / n);
            if (!NAV.libreEn(q.x, q.z) || q.y < 0 || q.y > (window.SALA ? SALA.techo : 3)) { fin = true; this.chispa(q); break; }
          }
        }
        p.rec += paso.length();
        if (fin || p.rec > PISTOLA_CFG.alcance) { p.obj.parent.remove(p.obj); this.proyectiles.splice(k, 1); continue; }
        p.obj.position.copy(b);
      }
    },
    chispa: function (q, silencio) {
      if (!silencio) sonar('impacto', 0.5);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false }));
      m.position.copy(q); document.querySelector('#world_1').object3D.add(m);
      const t0 = performance.now();
      const anim = () => { const e = (performance.now() - t0) / 300; m.scale.setScalar(1 + e * 2); m.material.opacity = 0.9 * (1 - e); if (e < 1) requestAnimationFrame(anim); else m.parent.remove(m); };
      anim();
    },
    tick: function (t, dtMs) {
      const dt = Math.min(0.05, (dtMs || 16) / 1000);
      this.moverProyectiles(dt);
      if (!enHub()) return;
      if (!PISTOLA.enMano) {
        // flota, gira y se coge al pasar por encima
        this.arma.object3D.rotation.y = t / 1000 * 1.2;
        const s = PISTOLA_CFG.sitio; if (!s) return;
        this.el.object3D.position.y = s.y + Math.sin(t / 500) * 0.04;
        // se coge acercando la cabeza o la mano (o pellizcándola)
        const h = MR.cabezaLocal();
        const mano = document.querySelector('#manoDer'), c = mano && mano.components['mano-puntero'];
        const dedo = c && c.seguida ? c.j['index-finger-tip'].clone().applyMatrix4(SALA.inversa()) : null;
        if (Math.hypot(h.x - s.x, h.z - s.z) < 0.55 || (dedo && dedo.distanceTo(new V3(s.x, s.y, s.z)) < 0.25)) this.coger();
        return;
      }
      // en la mano: seguir la mano/mando/cámara (en coordenadas del mundo)
      const pos = new V3(), q = new THREE.Quaternion();
      this.poseMano(pos, q);
      const padre = this.el.object3D.parent; padre.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(padre.matrixWorld).invert();
      const m = new THREE.Matrix4().compose(pos, q, new V3(1, 1, 1)).premultiply(inv);
      m.decompose(this.el.object3D.position, this.el.object3D.quaternion, new V3());
      this.arma.object3D.position.z *= 0.8;   // vuelve del retroceso
      this.gesto();
      if (this.laser && this.poseMano(new V3(), new THREE.Quaternion()) !== 'mano') this.laser.visible = false;
    }
  });
})();
