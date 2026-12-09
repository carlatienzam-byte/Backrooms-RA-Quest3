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

<!-- creditos-modelos -->
## Créditos de los modelos 3D

Todos los modelos 3D proceden de [Sketchfab](https://sketchfab.com). Casi todos los modelos se han optimizado para la web (menos polígonos y texturas más ligeras), y algunos se han reescalado o animado. Ningún cambio altera su autoría. Lista completa también en [creditos.html](creditos.html).

- «[Aerial Grassy and Rocky Mountain 1](https://sketchfab.com/3d-models/aerial-grassy-and-rocky-mountain-1-6a805845da274a1a9312e19e1a8ad466)» de [Mike.xx](https://sketchfab.com/Mike.xx) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Asian Shrine](https://sketchfab.com/3d-models/asian-shrine-e9c5a53fdb09482ab64ac3024b0e2522)» de [Pikas](https://sketchfab.com/Pikas) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Bouquet](https://sketchfab.com/3d-models/bouquet-a9ee071fef3543a39317ae2368e6f852)» de [naira001](https://sketchfab.com/naira001) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Buda](https://sketchfab.com/3d-models/buda-745e8ae2a77b43d5a45f3bcb8f438164)» de [Horton](https://sketchfab.com/Horton) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Captain Clark FIX](https://sketchfab.com/3d-models/captain-clark-fix-2899dd94e0ca44e88f01fef10c16f5d3)» de [FnafStuff](https://sketchfab.com/FnafStuff) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es) · riggeado de nuevo y con animaciones añadidas (cojera e impacto)
- «[Cerezo floreciendo](https://sketchfab.com/3d-models/cerezo-floreciendo-9f2b66d968fd41f088f32173fe839dfe)» de [Suiteofart](https://sketchfab.com/Suiteofart) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Deckard's Sidearm from Blade Runner](https://sketchfab.com/3d-models/deckards-sidearm-from-blade-runner-8c9c778d49864cd1bdc7661cba097b7d)» de [Glowbox 3D](https://sketchfab.com/ra3id) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es) · optimizado; también se usa su imagen en el botón de disparo
- «[Forest Well](https://sketchfab.com/3d-models/forest-well-36191f7215cc4213a9707c97809c2211)» de [Sam](https://sketchfab.com/rawpuwnzl) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[grass](https://sketchfab.com/3d-models/grass-674d42354f6348a7a85fc06a7f004db5)» de [Georgeous](https://sketchfab.com/intice184) · [Licencia Estándar de Sketchfab](https://sketchfab.com/licenses) · no exige atribución; se cita igualmente
- «[Grass](https://sketchfab.com/3d-models/grass-c572f5724e20413faf9433e6a0a5d83e)» de [Adron](https://sketchfab.com/Adron) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Japanese armor, Edo period (1603-1868)](https://sketchfab.com/3d-models/japanese-armor-edo-period-1603-1868-0480d3d8b5fe4d9dbfdee854ce9f4bcf)» de [Global Digital Heritage and GDH-Afrika](https://sketchfab.com/GlobalDigitalHeritage) · [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es) · solo uso no comercial
- «[Japanese paper lanterns collection](https://sketchfab.com/3d-models/japanese-paper-lanterns-collection-484f311e91514be482f36234aad3934c)» de [patrakeevasveta](https://sketchfab.com/patrakeevasveta) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Japanese Restaurant](https://sketchfab.com/3d-models/japanese-restaurant-9b3c5076541148fca229edeb1a1b07ef)» de [annzep](https://sketchfab.com/annzep) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Japanese Stone Lantern](https://sketchfab.com/3d-models/japanese-stone-lantern-e0417d1e05984727a50f9ab1451d162d)» de [Sahir Virmani](https://sketchfab.com/sahirvirmani) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Japanese Temple](https://sketchfab.com/3d-models/japanese-temple-a210febbec4f454dbd0df1d142be06bc)» de [Jainesh Pathak](https://sketchfab.com/spectraut2) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[low poly mazda mx-5 miata na (UPDATE)](https://sketchfab.com/3d-models/low-poly-mazda-mx-5-miata-na-update-819982eac6944241be32c62343c4d530)» de [SPDWKS](https://sketchfab.com/Speedy-Works) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[POLICE CAR - Belgian VW Transporter](https://sketchfab.com/3d-models/police-car-belgian-vw-transporter-35eaf9505e13464385404402ad865508)» de [Mickael Boitte](https://sketchfab.com/boittemike1) · [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es) · solo uso no comercial
- «[Retro-Futuristic Gas Station](https://sketchfab.com/3d-models/retro-futuristic-gas-station-754a1aa98e284c5c939d180b4cf2dccc)» de [Cazario](https://sketchfab.com/Cazario) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Roadblock](https://sketchfab.com/3d-models/roadblock-cf4cc4280ebb4ab6979f2dac248a436d)» de [MysteryPancake](https://sketchfab.com/mysterypancake) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Steven Universe: The Space Race (VR)](https://sketchfab.com/3d-models/steven-universe-the-space-race-vr-476418e027df4881ac7787f8a739ebf7)» de [ASideOfChidori](https://sketchfab.com/asideofchidori) · [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es) · solo uso no comercial
- «[The Water Shrine](https://sketchfab.com/3d-models/the-water-shrine-9d4cbdea31814a909acc34e0f2236b32)» de [daydev](https://sketchfab.com/daydev) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Torii Gate](https://sketchfab.com/3d-models/torii-gate-25431296891c471a818dd1fcc93434ad)» de [Elite Big Speakerman](https://sketchfab.com/EvesStudio2008) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Truck](https://sketchfab.com/3d-models/truck-eda924f23ba04cd5b1e5160abf2320fa)» de [ROY](https://sketchfab.com/roy.gearloft.in) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «[Vending Machine](https://sketchfab.com/3d-models/vending-machine-d62a741a00e04d84bc45b6ccb039cf8a)» de [RackRibs](https://sketchfab.com/RackRibs) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)

Modelos y animaciones del propio proyecto (generados con Meshy AI y adaptados): `models/anim_cojera.glb`.

_Algunos modelos representan personajes, objetos u obras protegidas (Los Simpson, Hora de Aventuras, Stranger Things, Blade Runner, Steven Universe, el meme de Pepe…). Sus marcas y personajes pertenecen a sus titulares; estos modelos son creaciones de fans publicadas en Sketchfab por sus autores y aquí se usan con fines exclusivamente educativos y sin ánimo de lucro._
<!-- /creditos-modelos -->
