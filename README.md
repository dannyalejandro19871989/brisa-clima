# Brisa — Clima ES/EN, Radio en vivo y Noticias

Aplicación web ligera **sin dependencias ni bundlers** (HTML, CSS y JS puros) con respaldo automático multi-API, cambio instantáneo entre español e inglés, reproductor de radio en vivo y sección de noticias.

## Qué incluye y por qué es eficiente

- **Respaldo multi-API de clima en vivo:** `Open-Meteo` → `MET Norway` → `wttr.in` → caché local SWR.
- **Geocodificación independiente:** el buscador usa `geocoding-api.open-meteo.com` sin bloquearse por límites del pronóstico.
- **Bilingüe ES / EN instantáneo:** traduce toda la interfaz, condiciones WMO, consejos, fechas, radio, noticias y etiquetas de accesibilidad sin recargar la página.
- **Radio en vivo integrada (`preload="none"`):** descarga `0 KB` de audio hasta que pulsas Play, con 9 emisoras HTTPS verificadas, filtros por país/género y búsqueda mediante [Radio Browser API](https://www.radio-browser.info/).
- **Noticias en vivo (carga diferida, 0 miniaturas):** intenta primero BBC Mundo (ES), usa `ok.surf` en **una sola petición** para las 5 categorías (*Mundo, Tecnología, Ciencia, Deportes, Negocios*), y cuenta con respaldo de Hacker News y Spaceflight News API. Guarda solo los 8 titulares principales por categoría (caché de 20 min).
- **Caché SWR en 2 niveles (LRU):** memoria (`Map`) + `localStorage` + Service Worker (`sw.js` v3).

## Despliegue

- **GitHub Pages:** ya publicado en `https://dannyalejandro19871989.github.io/brisa-clima/`
- **Vercel:** incluye `vercel.json` (cabeceras de seguridad y `Cache-Control: no-cache` en `sw.js`).
- **Netlify:** incluye `netlify.toml` (`publish = "."` y cabeceras de seguridad/caché).
