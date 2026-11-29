# Rush & Run

Juego de carreras de karts 3D en el navegador: derrapes, turbos, premios y trampas.

## Cómo se juega

| Acción | Teclado | Control | Celular |
|---|---|---|---|
| Acelerar | Espacio / ↑ / W | A o RT | Automático |
| Frenar / reversa | ↓ / S | LT | Botón FRENO |
| Girar | ← → / A D | Stick izquierdo | ◀ ▶ |
| Saltar y derrapar | Shift | LB / RB | DERRAPE |
| Usar premio | E / X / Enter | B / X | PREMIO |
| Pausa | Esc / P | Start | II |

En celular vertical: desliza para girar, desliza fuerte para derrapar y toca la pantalla para usar el premio (aceleración automática).
| Silenciar música | M | | |

- **Mini-turbo:** mantén el derrape en una curva. La chispa pasa de azul a naranja y luego a rosa; al soltar, sale el turbo.
- **Salida turbo:** acelera justo cuando aparece el "1".
- **Monedas:** cada una suma un poco de velocidad máxima (hasta 10). Si te golpean, pierdes 3.

## Contenido

- 11 pilotos: Kiara (San Bernardo), Michi (gato callejero), Volt (robot), Zorg (alienígena), Nova (astronauta), Draco (dragón), Ronin (ninja), Tibu (tiburón), Bao (panda), Catrina* (calavera) y Yeti*.
- 5 karts: Clásico, Buggy Garra*, Bólido*, Burbuja* y Lowrider*.
- 11 pistas largas (2.700-3.000 m por vuelta) en 4 copas: Turbo, Nitro*, Rayo* y Leyenda*. La Copa Leyenda trae dos pistas espaciales: Ruta Estelar y Estación Orbital.
- Rampas turbo con acrobacias y rampas de cometa para planear sobre huecos.
- 8 premios (Nitro, Triple Nitro, Nitro Dorado, Bumerán, Misil Rastreador, Escudo, Imán y Onda Sónica) y 4 trampas (Mancha de Aceite, Mina Rodante, Caja Falsa y Abrojos).
- Garaje con mejoras de motor, llantas, turbo, derrape y peso, que se pagan con monedas.
- Música estilo videojuego (funk, calipso, disco, rock) y efectos 100% sintetizados con Web Audio, todos originales.

\* Se desbloquean en el Modo Aventura. Las estrellas por pista son 3 por ganar, 2 por podio y 1 por quedar entre los 5 primeros.

## Desarrollo

```bash
npm install
npm run dev        # servidor de desarrollo con Vite
npm run build      # compila a dist/
npm start          # sirve dist/ con Express (puerto $PORT o 3000)
```

Parámetros útiles en la URL:
- `?auto=parque`: carrera de prueba donde la IA maneja por ti.
- `?thumb=parque`: genera la imagen de una pista (se usan en `public/thumbs`).

## Despliegue en Railway

El repo ya trae `railway.json`: compila con `npm ci && npm run build`, arranca con `npm start` y usa `/health` como chequeo de salud. Solo hay que crear un servicio desde este repo de GitHub y generar un dominio público.

## Estructura

```
src/engine/   modelos 3D: pilotos (pets.js), karts (engine.js), efectos (fx.js), mundo y pistas (world.js), premios (items.js)
src/game/     datos y progreso (data.js), lógica de carrera, IA y física (race.js)
src/audio/    música y efectos sintetizados (audio.js)
src/ui/       estilos
src/main.js   menús, HUD, controles y flujo del juego
```

## Premios y trampas (nuevos)
- **Rayo**: encoge y frena a todos los rivales. **Bala**: piloto automático a máxima velocidad, invencible.
- **Fantasma**: invisible e intocable, roba el premio de un rival. **Bomba**: se lanza en arco y explota.
- **Triple Misil**: tres misiles teledirigidos. **Pegamento**, **Barril explosivo** y **Tornado**: trampas nuevas.
- Más rampas turbo (5 por pista, también en las espaciales), 7 filas de cajas de premio, y conos y cajas en la pista que salen volando (las cajas a veces dan un Nitro).

## Monedas, tienda y perfiles
- Al entrar se pide el nombre: cada nombre es un perfil con su progreso guardado (monedas, carros, pilotos, mejoras y estrellas). Al volver, se escribe el mismo nombre o se toca en "Continúa como".
- Monedas por carrera: cada moneda recogida vale 10, más un premio según el puesto (150 al 1º).
- Garaje y tienda: comprar carros (incluye Cohete y Monstruo) y mejorar cada carro por separado (Motor, Llantas, Turbo, Derrape, Peso).
- Pilotos de pago, incluidos 5 premium originales: Tito, Bruno, Octavia, Fénix y Lumi.

## Retos, logros y premio diario
- 3 retos diarios (cambian a medianoche) y 3 semanales (cambian cada lunes), con monedas al cobrarlos.
- 21 logros permanentes con premio en monedas.
- Premio diario por entrar, que crece con la racha de días seguidos (50 → 300 al día 7).

## Personalización
- En el Garaje, pestañas Pintura (14), Rines (7) y Estela de turbo (7), compradas con monedas y con vista previa antes de comprar.

## Contrarreloj
- Corres solo con 3 Nitros. Tu mejor carrera por pista se graba como fantasma (translúcido, también en el minimapa) y se guarda en tu perfil. Récord nuevo: +40 monedas.

## Nube, ranking mundial y online
- Cuenta con nombre + clave de 4 números: el progreso se guarda en el servidor y se recupera en cualquier dispositivo.
- Contrarreloj: ranking mundial por pista (top 20) y mejor tiempo mundial en cada pista.
- Online: salas con código de 4 letras, hasta 8 pilotos, el anfitrión elige la pista.
- Almacenamiento: usa Postgres si existe la variable DATABASE_URL (recomendado en Railway); si no, un archivo JSON en /data (volumen) o ./data.

## Modo Arcade (plataformas a pie, estilo Crash)
- 4 mundos × 3 niveles: Jungla Esmeralda, Costa Dorada, Picos Nevados y Cráter de Fuego.
- El personaje corre, salta y gira (tornado). Cajas de madera, de rebote, de vida, TNT y de punto de control; cangrejos y escarabajos; púas; plataformas móviles y abismos.
- 4 misiones por nivel (gemas): llegar a la meta, romper todas las cajas, ganarle al reloj y no perder vidas. Cada gema da 50 monedas.
- Computador: barra espaciadora correr, flecha ↑ saltar, flechas ← → moverse, flecha ↓ retroceder, X o Shift dar la vuelta. Celular: mantener el dedo para correr, deslizar a los lados para moverse, deslizar arriba para saltar, tocar rápido para dar la vuelta.
