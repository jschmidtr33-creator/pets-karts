# Pets Karts 🐾

**¡La carrera más peluda!** Juego de karts 3D en el navegador con perros, gatos, nutrias y conejos.

## Cómo se juega

| Acción | Teclado | Control | Celular |
|---|---|---|---|
| Acelerar | ↑ / W | A o RT | Automático |
| Frenar / reversa | ↓ / S | LT | Botón FRENO |
| Girar | ← → / A D | Stick izquierdo | ◀ ▶ |
| Saltar y derrapar | Espacio / Shift | LB / RB | DERRAPE |
| Usar premio | E / X / Enter | B / X | PREMIO |
| Pausa | Esc / P | Start | II |
| Silenciar música | M | | |

- **Mini-turbo:** mantén el derrape en una curva. La chispa pasa de azul a naranja y luego a rosa; al soltar, sale el turbo.
- **Salida turbo:** acelera justo cuando aparece el "1".
- **Monedas de patita:** cada una suma un poco de velocidad máxima (hasta 10). Si te golpean, pierdes 3.

## Contenido

- 13 pilotos: Luna, Kiara (San Bernardo), Rocco, Profe Wally, Coco, Otto, Kira, Mishi, Bella, Max, Bruno, Sombra* y Nube*.
- 5 karts: Clásico, Buggy Garra*, Bólido*, Burbuja* y Lowrider*.
- 10 pistas en 4 copas: Croqueta, Hueso*, Estambre* y Arcoíris*.
- 8 premios (Croqueta Turbo, Triple Croqueta, Croqueta Dorada, Hueso Bumerán, Bola de Estambre, Escudo Burbuja, Imán de Patitas y Súper Ladrido) y 4 trampas (Charco de Lodo, Ratón de Cuerda, Caja Falsa y Bola de Pelos).
- Garaje con mejoras de motor, llantas, turbo, derrape y peso, que se pagan con patitas.
- Música y efectos 100% sintetizados con Web Audio, todos originales.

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
src/engine/   modelos 3D (pets.js, engine.js), mundo y pistas (world.js), premios (items.js)
src/game/     datos y progreso (data.js), lógica de carrera, IA y física (race.js)
src/audio/    música y efectos sintetizados (audio.js)
src/ui/       estilos
src/main.js   menús, HUD, controles y flujo del juego
```
