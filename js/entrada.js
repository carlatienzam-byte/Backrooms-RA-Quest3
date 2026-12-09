/* ════════════════════════════════════════════════════════════════════
   PANTALLA ENTRAR · nombre, avatar e interruptor del Capitán Clark
   ────────────────────────────────────────────────────────────────────
   Se guarda en el navegador (la próxima vez sale lo mismo).
   También desde la dirección (gana sobre lo guardado):
     ?nombre=Lucía&avatar=chica&clark=0
   Resultado en window.AJUSTES = { nombre, avatar, clark }.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  const params = new URLSearchParams(location.search);
  const CLAVE = 'backroomsRA_ajustes';
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(CLAVE) || '{}'); } catch (e) {}
  const avatares = window.AVATARES || {};
  const tipos = Object.keys(avatares);

  const A = window.AJUSTES = {
    nombre: (params.get('nombre') || guardado.nombre || '').slice(0, 20),
    avatar: params.get('avatar') || guardado.avatar || tipos[0] || 'neutro',
    clark: params.get('clark') === '0' ? false : params.get('clark') === '1' ? true : guardado.clark !== false,
    oido: params.get('oido') === '0' ? false : params.get('oido') === '1' ? true : guardado.oido !== false
  };
  if (!avatares[A.avatar]) A.avatar = tipos[0] || 'neutro';

  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(A)); } catch (e) {}
    if (window.RED) {
      if (A.nombre) RED.nombre = A.nombre;
      RED.avatar = A.avatar;
      if (RED.actualizarContador) RED.actualizarContador();
    }
  }

  const CSS = `
  #ajustes{display:flex;flex-direction:column;gap:14px;align-items:center;width:min(92vw,440px)}
  #ajustes label{font-size:.8rem;letter-spacing:.12em;text-transform:uppercase;opacity:.6;align-self:flex-start}
  #ajustes input[type=text]{width:100%;box-sizing:border-box;background:#111;border:1px solid #f0e68c88;border-radius:6px;
    color:#fff;font-size:1.05rem;padding:11px 14px;outline:none}
  #ajustes input[type=text]:focus{border-color:#f0e68c}
  #ajustes .fila{display:flex;gap:10px;width:100%}
  #ajustes .av{flex:1;background:transparent;border:1px solid #f0e68c66;color:#f0e68c;border-radius:8px;padding:12px 6px;
    font-size:1rem;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px}
  #ajustes .av svg{width:34px;height:34px}
  #ajustes .av.sel{background:#f0e68c;color:#000;border-color:#f0e68c}
  #ajustes .interruptor{display:flex;align-items:center;justify-content:space-between;width:100%;gap:12px;
    border:1px solid #333;border-radius:8px;padding:10px 14px;cursor:pointer;user-select:none}
  #ajustes .interruptor small{display:block;opacity:.55;font-size:.78rem;margin-top:2px}
  #ajustes .sw{width:46px;height:26px;border-radius:13px;background:#444;position:relative;flex:none;transition:background .2s}
  #ajustes .sw::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s}
  #ajustes .interruptor.on .sw{background:#f0e68c}#ajustes .interruptor.on .sw::after{left:23px}
  `;
  const ICONOS = {
    chico: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="6" r="3.4"/><path d="M6 21v-6.5C6 11.5 8 10 12 10s6 1.5 6 4.5V21z"/></svg>',
    chica: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.2 7.4C8.2 4.6 9.8 2.6 12 2.6s3.8 2 3.8 4.8c0 1.6-.4 3.2-.9 4.2H9.1c-.5-1-.9-2.6-.9-4.2z"/><path d="M5.5 21l2-7.5C8.2 11 9.8 10 12 10s3.8 1 4.5 3.5l2 7.5z"/></svg>',
    profe: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="6" r="3.4"/><path d="M8.7 5.2h6.6v1.4H8.7z" fill="#000" opacity=".5"/><path d="M5.5 21l1.5-7C7.6 11.4 9.4 10 12 10s4.4 1.4 5 4l1.5 7z"/><rect x="15.5" y="13" width="5" height="6.5" rx=".6"/></svg>',
    neutro: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="6" r="3.4"/><path d="M6.5 21l1-7C8 11.5 9.6 10 12 10s4 1.5 4.5 4l1 7z"/><path d="M8.4 4.6a3.7 3.7 0 0 1 7.2 0" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="7.4" y="4.8" width="1.8" height="3" rx=".8"/><rect x="14.8" y="4.8" width="1.8" height="3" rx=".8"/></svg>'
  };

  document.addEventListener('DOMContentLoaded', () => {
    const ov = document.getElementById('start-overlay'), btn = document.getElementById('start-btn');
    if (!ov || !btn) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const caja = document.createElement('div'); caja.id = 'ajustes';
    // Sin multiusuario (versión VR) solo sale el interruptor del capitán
    const conPerfil = !!window.RED;
    caja.innerHTML = (conPerfil ? `
      <label for="aj-nombre">Tu nombre</label>
      <input id="aj-nombre" type="text" maxlength="20" placeholder="Escribe tu nombre" autocomplete="off">
      ${tipos.length ? `<label>Tu avatar</label><div class="fila">${tipos.map((t) => `<button type="button" class="av" data-av="${t}">${ICONOS[t] || ICONOS.neutro}${avatares[t].etiqueta || t}</button>`).join('')}</div>` : ''}` : '') + `
      <div class="interruptor" role="switch" tabindex="0" data-aj="clark">
        <div>👻 Capitán Clark perseguidor<small>Recorre el aula. Si te pilla: susto en rojo y 15 s de ventaja. Esquívalo andando, ¡sin correr!</small></div>
        <div class="sw"></div>
      </div>
      <div class="interruptor" role="switch" tabindex="0" data-aj="oido">
        <div>🎤 El capitán te oye<small>Usa el micrófono: si hablas alto, viene. Solo se mide el volumen; no se graba ni se envía.</small></div>
        <div class="sw"></div>
      </div>`;
    ov.insertBefore(caja, btn);
    const inp = caja.querySelector('#aj-nombre'), sws = caja.querySelectorAll('.interruptor');
    if (inp) inp.value = A.nombre;
    const pintar = () => {
      caja.querySelectorAll('.av').forEach((b) => b.classList.toggle('sel', b.dataset.av === A.avatar));
      sws.forEach((sw) => {
        const k = sw.dataset.aj, on = !!A[k] && (k !== 'oido' || A.clark);
        sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on);
        sw.style.opacity = k === 'oido' && !A.clark ? '.45' : '';
      });
    };
    pintar();
    if (inp) inp.addEventListener('input', () => { A.nombre = inp.value.trim().slice(0, 20); guardar(); });
    caja.querySelectorAll('.av').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); A.avatar = b.dataset.av; pintar(); guardar(); }));
    sws.forEach((sw) => {
      const alternar = (e) => { e.stopPropagation(); A[sw.dataset.aj] = !A[sw.dataset.aj]; pintar(); guardar(); };
      sw.addEventListener('click', alternar);
      sw.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); alternar(e); } });
    });
    // En el Quest el teclado virtual tapa la pantalla: Intro = entrar
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { inp.blur(); btn.click(); } });
    // Créditos de los recursos con licencia de atribución (CC BY)
    const cred = document.createElement('div');
    cred.id = 'creditos';
    cred.style.cssText = 'font-size:.72rem;opacity:.55;line-height:1.5;text-align:center;max-width:min(92vw,560px);margin-top:4px';
    cred.innerHTML = 'Créditos: «<a href="https://sketchfab.com/3d-models/deckards-sidearm-from-blade-runner-8c9c778d49864cd1bdc7661cba097b7d" target="_blank" rel="noopener">Deckard\'s Sidearm from Blade Runner</a>» de Glowbox 3D · ' +
      '«<a href="https://sketchfab.com/3d-models/bouquet-a9ee071fef3543a39317ae2368e6f852" target="_blank" rel="noopener">Bouquet</a>» de naira001 ' +
      '(<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, modelos optimizados) · ' +
      'disparos: «<a href="https://freesound.org/s/883068/" target="_blank" rel="noopener">A 1911 handgun being shot 5x times</a>» de serutonin-deprivd (Freesound, recortado en cinco) · ' +
      '<a href="creditos.html" target="_blank" rel="noopener"><b>Todos los créditos de los modelos 3D</b></a>.';
    cred.querySelectorAll('a').forEach((a) => { a.style.color = '#f0e68c'; a.addEventListener('click', (e) => e.stopPropagation()); });
    ov.appendChild(cred);

    btn.addEventListener('click', () => {
      guardar();
      // el permiso del micrófono se pide aquí, con el toque de ENTRAR
      if (A.clark && A.oido && window.OIDO) OIDO.iniciar();
    }, true);
    // cuando la red esté lista, que use ya el nombre y el avatar
    const sc = document.querySelector('a-scene');
    const aplicar = () => setTimeout(guardar, 50);
    if (sc.hasLoaded) aplicar(); else sc.addEventListener('loaded', aplicar);
  });
})();
