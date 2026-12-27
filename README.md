# Brisa — Clima ES/EN rápido y radio en vivo

Aplicación web del clima **sin dependencias ni bundlers** (HTML, CSS y JS puros) con respaldo automático multi-API, cambio instantáneo entre español e inglés y reproductor de radio en vivo integrado.

## Qué incluye y por qué es eficiente

- **Respaldo multi-API en vivo (sin puntos únicos de fallo):**
  1. [Open-Meteo](https://open-meteo.com/) (si alcanza límite HTTP `429`, solo Open-Meteo entra en pausa temporal)
  2. [MET Norway](https://api.met.no/) (pronóstico real de 7 días con CORS abierto y sin API key)
  3. [wttr.in](https://wttr.in/) (respaldo adicional en vivo)
  4. Caché local SWR o modo local si estás completamente sin conexión
- **Geocodificación independiente:** el buscador de ciudades usa `geocoding-api.open-meteo.com` sin bloquearse cuando el endpoint de pronóstico alcanza su límite diario.
- **Bilingüe ES / EN instantáneo:** interruptor `ES | EN` que traduce toda la interfaz, condiciones WMO, consejos, fechas, telemetría y radio sin volver a pedir datos a la API.
- **Radio en vivo integrada (`preload="none"`):** descarga `0 KB` de audio hasta que pulsas Play. Incluye 9 emisoras HTTPS verificadas, búsqueda y filtros por país/género mediante [Radio Browser API](https://www.radio-browser.info/), volumen/silencio y favoritas guardadas en `localStorage`.
- **Caché SWR en 2 niveles (LRU):** memoria (`Map`) + `localStorage` (10 min fresco / 60 min usable para pronósticos, 24 h para ciudades y 1 h para búsquedas de radio).
- **PWA offline-first:** `sw.js` cachea el shell y respuestas JSON de APIs sin interceptar streams de audio.

## Cómo probarla localmente

```bash
cd /home/antigravity/clima-app
python3 -m http.server 8080
```

Abre `http://localhost:8080` en tu navegador.
