# Backrooms RA · Meta Quest 3

Versión de **realidad aumentada** de los Backrooms del Proyecto Colombine (IES Carmen de Burgos Seguí).
Basada en la versión de realidad mixta ([Backrooms-MR-Quest3](https://github.com/carlatienzam-byte/Backrooms-MR-Quest3)), pero aquí **no hay pasillos virtuales: tu aula es el hub**.

**Abrir:** https://carlatienzam-byte.github.io/Backrooms-RA-Quest3/ en el navegador del Quest 3 → ENTRAR.
**Probar en el ordenador:** botón «Probar en el ordenador» (aula simulada · WASD + ratón) o `?sim=1`.

## Cómo funciona
- El Quest 3 aporta el **escaneo del aula** (Ajustes › Entorno físico › Configuración del espacio): suelo, paredes, techo, mesas y la malla 3D. Si el aula no está escaneada, se usa un círculo de 3 m y el menú de la muñeca ofrece «🔄 Escanear aula».
- **Hub:** el aula se vuelve Backrooms (luz amarillenta, fluorescentes en el techo, zumbido). Cuatro **portales en las paredes reales**.
- **Capitán Clark:** recorre el aula esquivando mesas y armarios. Si te ve, te persigue (despacio: en clase siempre andando). Si te pilla: susto en rojo y 15 s de ventaja. Te oye (disparos y, si lo permites, el micrófono).
- **Pistola de flores:** encima de la mesa más cercana a la marca. Se coge acercando la mano o pellizcándola. Dispara con el gesto de «pistola con los dedos» bajando el pulgar (o el gatillo del mando).
- **Mundos que invaden el aula** (portal o menú de la muñeca para volver):
  - ⛽ Sala Gasolinera: suelo synthwave, el coche, la gasolinera en maqueta sobre una mesa, el camión.
  - ⛩️ Japanese Period: cerezo hasta el techo, lluvia de pétalos, farolillos, el pozo con el mensaje y el torii.
  - 🔦 Strange World: el abecedario de luces que deletrea mensajes, esporas, raíces y la sala teñida de rojo.
  - 🛣️ Carretera Perdida: la carretera cruzando el aula, la máquina expendedora, las vallas y los rotativos.
- **Oclusión:** si el casco da profundidad, los objetos virtuales quedan tapados por personas y muebles reales (`?oclusion=0` la desactiva).

## Multijugador
Sin servidor (WebRTC con Trystero). Sala por defecto `backrooms-ra-iescdb` (`?sala=1DAM` para otra).
Todo se comparte en **coordenadas del aula**: empezad todos desde la **misma marca del suelo mirando a la pizarra** (o usad «📍 Calibrar aquí» en el menú de la muñeca). El capitán, la pistola, los disparos y los interruptores se ven igual para todos; sobre cada compañero sale su nombre y el mundo en el que está.

## Archivos
- `js/ra-sala.js` · lectura del aula y mapa de navegación · `js/ra-core.js` · sesión RA, manos, menú, efectos
- `js/ra-mundos.js` · disposición, portales y mundos · `js/capitan.js` · capitán y pistola · `js/multijugador.js` · red · `js/entrada.js` · pantalla de inicio

## Créditos
- «Deckard's Sidearm from Blade Runner» de Glowbox 3D y «Bouquet» de naira001 (Sketchfab, CC BY 4.0, optimizados).
- Disparos: «A 1911 handgun being shot 5x times» de serutonin-deprivd (Freesound 883068, recortado en cinco).
- Modelos y música de los mundos: los de los proyectos del alumnado del Proyecto Colombine.
