/* ==========================================================================
   Brisa v2 — Clima rápido + Multi-API + Bilingüe ES/EN + Radio en vivo
   - Cadena real sin bloqueo: Open-Meteo -> MET Norway -> wttr.in -> caché/demo
   - Geocodificación independiente del cooldown de pronóstico
   - Caché L1 (Memoria) + L2 (localStorage LRU) con SWR (10 min / 60 min)
   - Cambio instantáneo ES/EN y °C/°F en cliente (0 peticiones extra)
   - Radio HTML5 preload="none" (0 KB audio hasta pulsar Play) + Radio Browser API
   ========================================================================== */

(() => {
  'use strict';

  /* ---------- Configuración ---------- */
  const CACHE_KEY = 'brisa.cache.v3';
  const PREFS_KEY = 'brisa.prefs.v2';
  const OM_COOLDOWN_KEY = 'brisa.om_cooldown.v2';

  const FORECAST_TTL_MS = 10 * 60 * 1000;
  const FORECAST_STALE_MS = 60 * 60 * 1000;
  const GEO_TTL_MS = 24 * 60 * 60 * 1000;
  const RADIO_TTL_MS = 60 * 60 * 1000;
  const NEWS_TTL_MS = 20 * 60 * 1000;
  const OM_COOLDOWN_MS = 15 * 60 * 1000;
  const MAX_FORECAST_ENTRIES = 25;
  const MAX_GEO_ENTRIES = 40;
  const MAX_RADIO_ENTRIES = 20;
  const MAX_NEWS_ENTRIES = 12;
  const MAX_FAVORITES = 8;

  /* ---------- Diccionario bilingüe ES / EN ---------- */
  const I18N = {
    es: {
      title: 'Brisa — App del clima rápida y radio en vivo',
      skip: 'Saltar al pronóstico',
      searchLabel: 'Buscar ciudad',
      searchPlaceholder: 'Buscar ciudad… (/)',
      locateTitle: 'Usar mi ubicación',
      refreshTitle: 'Actualizar datos',
      themeTitle: 'Cambiar tema claro/oscuro',
      favoritesAria: 'Ciudades guardadas',
      pinAdd: 'Guardar en favoritos',
      pinRemove: 'Quitar de favoritos',
      loadingLoc: 'Cargando ubicación…',
      starting: 'Iniciando…',
      humidity: 'Humedad',
      wind: 'Viento',
      uvIndex: 'Índice UV',
      pressure: 'Presión',
      feels: 'Sensación',
      high: 'Máx',
      low: 'Mín',
      hourlyTitle: 'Próximas 24 horas',
      hourlyHint: 'Pasa el cursor o toca la gráfica para inspeccionar',
      metricTemp: 'Temp',
      metricRain: 'Lluvia',
      metricWind: 'Viento',
      dailyTitle: 'Pronóstico 7 días',
      dailySub: 'Toca un día para ver más detalles',
      detailsTitle: 'Detalles atmosféricos',
      sunrise: 'Amanecer',
      daylight: 'Luz solar',
      sunset: 'Atardecer',
      dewPoint: 'Punto de rocío',
      gusts: 'Ráfagas máx.',
      clouds: 'Nubosidad',
      visibility: 'Visibilidad',
      precipToday: 'Precipitación hoy',
      windDir: 'Dirección del viento',
      condition: 'Condición',
      precip: 'Precipitación',
      windMax: 'Viento máx.',
      uvMax: 'UV máx.',
      now: 'Ahora',
      today: 'Hoy',
      tomorrow: 'Mañana',
      quickTag: 'Rápida',
      noCityFound: 'No encontramos esa ciudad.',
      searchOffline: 'Sin conexión al buscador. Prueba una ciudad rápida.',
      telEntries: 'Entradas en caché',
      telHits: 'Aciertos de caché',
      telNetwork: 'Peticiones de red',
      telSize: 'Tamaño de caché',
      telStrategy: 'Estrategia',
      telSource: 'Fuente actual',
      clearCache: 'Limpiar caché',
      telNote: 'Respaldo automático en vivo: Open-Meteo → MET Norway → wttr.in. Incluye debounce de 300 ms, cancelación con <code>AbortController</code>, caché SWR y radio con <code>preload="none"</code>.',
      telSummary: (e, h, l) => `Caché: ${e} · Ahorradas: ${h} peticiones · Latencia: ${l}`,
      cacheCleared: 'Caché local limpiado.',
      updatedLive: (p) => `Actualizado en vivo (${p})`,
      offlineBackup: 'Sin conexión a APIs en vivo. Mostrando respaldo local.',
      statusLive: (p, ms) => `En vivo · ${p} · ${ms} ms`,
      statusCache: (age) => `En caché · ${age} · 0 ms`,
      statusCacheUpdating: (age) => `Actualizando desde caché (${age})…`,
      statusCacheFallback: (age) => `Caché local (${age})`,
      statusDemo: 'Modo local (sin red)',
      srcCache: 'Caché local',
      srcDemo: 'Modo local',
      timeNow: 'ahora mismo',
      timeSec: (s) => `hace ${s} s`,
      timeMin: (m) => `hace ${m} min`,
      timeHr: (h) => `hace ${h} h`,
      uvLevels: ['Bajo', 'Moderado', 'Alto', 'Muy alto', 'Extremo'],
      compass: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
      keepOneCity: 'Conserva al menos una ciudad guardada.',
      maxFavs: (n) => `Máximo ${n} ciudades favoritas.`,
      addedFav: (n) => `${n} guardada en favoritos`,
      removedFav: (n) => `${n} quitada de favoritos`,
      geoUnsupported: 'Tu navegador no admite geolocalización.',
      geoGetting: 'Obteniendo ubicación…',
      geoFail: 'No se pudo obtener tu ubicación. Usa el buscador.',
      myLocation: 'Mi ubicación',
      radioStations: 'Emisoras',
      radioPrev: 'Emisora anterior',
      radioNext: 'Siguiente emisora',
      radioPlay: 'Reproducir radio',
      radioPause: 'Pausar radio',
      radioMute: 'Silenciar',
      radioSearchPh: 'Buscar emisora o género…',
      rfFeatured: 'Destacadas',
      rfLocal: 'País actual',
      rfChill: 'Chill',
      rfNews: 'Noticias',
      rfPop: 'Pop',
      rfFavs: 'Favoritas',
      radioReady: 'Lista para reproducir',
      radioConnecting: 'Conectando…',
      radioPlaying: 'En vivo',
      radioPaused: 'Pausada',
      radioError: 'No se pudo abrir esta emisora. Prueba otra.',
      radioNoFavs: 'Todavía no guardas emisoras favoritas.',
      radioNoResults: 'No encontramos emisoras con ese filtro.',
      radioLoading: 'Buscando emisoras…',
      radioFavAdd: 'Guardar emisora',
      radioFavRem: 'Quitar emisora',
      radioNoStreamHint: 'Si el audio está bloqueado en esta vista, ábrela en un navegador.',
      adviceStorm: 'Hay tormenta activa: evita zonas despejadas y planifica traslados bajo techo.',
      adviceRain: (p, w) => `Alta probabilidad de lluvia (${p}%) ${w}. Conviene llevar paraguas.`,
      adviceWinRange: (a, b) => `entre ${a} y ${b}`,
      adviceWinAt: (a) => `alrededor de las ${a}`,
      adviceWind: (s) => `Viento fuerte con ráfagas de ${s}. Asegura objetos ligeros en exteriores.`,
      adviceUv: (u) => `Índice UV alto hoy (${u}). Usa protector solar, gorra y gafas al mediodía.`,
      adviceSwing: (d, min, max) => `Amplitud térmica de ${d}° hoy (${min}° / ${max}°). Vístete en capas.`,
      adviceCold: 'Ambiente frío hoy. Recomendable abrigo grueso y protección contra el viento.',
      adviceHot: 'Calor intenso: hidrátate con frecuencia y evita exposición prolongada al sol.',
      adviceCalm: 'Condiciones estables durante las próximas horas. Buen momento para actividades al aire libre.',
      ariaToolbar: 'Controles rápidos',
      ariaUnits: 'Unidades de temperatura',
      ariaLang: 'Idioma',
      ariaMetric: 'Variable por hora',
      ariaVolume: 'Volumen',
      ariaRadioFilters: 'Filtros de radio',
      ariaChart: 'Gráfica de pronóstico por hora',
      ariaHourlyStrip: 'Resumen por horas',
      ariaSolar: 'Progreso solar del día',
      ariaNewsFilters: 'Categorías de noticias',
      newsTitle: 'Noticias',
      newsRefresh: 'Actualizar noticias',
      newsLoading: 'Cargando titulares…',
      newsEmpty: 'No hay titulares disponibles ahora mismo.',
      newsLive: (src) => `En vivo · ${src}`,
      newsLiveEn: (src) => `En vivo · ${src} (EN)`,
      newsCache: (age, src) => `Caché · ${age} · ${src}`,
      newsOffline: 'Sin conexión a noticias. Intenta actualizar.',
      ncWorld: 'Mundo',
      ncTech: 'Tecnología',
      ncScience: 'Ciencia',
      ncSports: 'Deportes',
      ncBusiness: 'Negocios'
    },
    en: {
      title: 'Brisa — Fast weather app & live radio',
      skip: 'Skip to forecast',
      searchLabel: 'Search city',
      searchPlaceholder: 'Search city… (/)',
      locateTitle: 'Use my location',
      refreshTitle: 'Refresh data',
      themeTitle: 'Toggle light/dark theme',
      favoritesAria: 'Saved cities',
      pinAdd: 'Save to favorites',
      pinRemove: 'Remove from favorites',
      loadingLoc: 'Loading location…',
      starting: 'Starting…',
      humidity: 'Humidity',
      wind: 'Wind',
      uvIndex: 'UV Index',
      pressure: 'Pressure',
      feels: 'Feels like',
      high: 'High',
      low: 'Low',
      hourlyTitle: 'Next 24 hours',
      hourlyHint: 'Hover or tap the chart to inspect',
      metricTemp: 'Temp',
      metricRain: 'Rain',
      metricWind: 'Wind',
      dailyTitle: '7-day forecast',
      dailySub: 'Tap any day for more details',
      detailsTitle: 'Atmospheric details',
      sunrise: 'Sunrise',
      daylight: 'Daylight',
      sunset: 'Sunset',
      dewPoint: 'Dew point',
      gusts: 'Max gusts',
      clouds: 'Cloud cover',
      visibility: 'Visibility',
      precipToday: "Today's precip",
      windDir: 'Wind direction',
      condition: 'Condition',
      precip: 'Precipitation',
      windMax: 'Max wind',
      uvMax: 'Max UV',
      now: 'Now',
      today: 'Today',
      tomorrow: 'Tomorrow',
      quickTag: 'Quick',
      noCityFound: 'No matching city found.',
      searchOffline: 'Search offline. Try a quick city.',
      telEntries: 'Cache entries',
      telHits: 'Cache hits',
      telNetwork: 'Network requests',
      telSize: 'Cache size',
      telStrategy: 'Strategy',
      telSource: 'Current source',
      clearCache: 'Clear cache',
      telNote: 'Automatic live fallback: Open-Meteo → MET Norway → wttr.in. Includes 300 ms debounce, <code>AbortController</code>, SWR caching, and <code>preload="none"</code> radio.',
      telSummary: (e, h, l) => `Cache: ${e} · Saved: ${h} requests · Latency: ${l}`,
      cacheCleared: 'Local cache cleared.',
      updatedLive: (p) => `Updated live (${p})`,
      offlineBackup: 'Live weather APIs unreachable. Showing local backup.',
      statusLive: (p, ms) => `Live · ${p} · ${ms} ms`,
      statusCache: (age) => `Cached · ${age} · 0 ms`,
      statusCacheUpdating: (age) => `Refreshing from cache (${age})…`,
      statusCacheFallback: (age) => `Local cache (${age})`,
      statusDemo: 'Local mode (offline)',
      srcCache: 'Local cache',
      srcDemo: 'Local mode',
      timeNow: 'just now',
      timeSec: (s) => `${s}s ago`,
      timeMin: (m) => `${m}m ago`,
      timeHr: (h) => `${h}h ago`,
      uvLevels: ['Low', 'Moderate', 'High', 'Very high', 'Extreme'],
      compass: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
      keepOneCity: 'Keep at least one saved city.',
      maxFavs: (n) => `Maximum ${n} favorite cities.`,
      addedFav: (n) => `${n} saved to favorites`,
      removedFav: (n) => `${n} removed from favorites`,
      geoUnsupported: 'Geolocation is not supported in your browser.',
      geoGetting: 'Getting location…',
      geoFail: 'Could not get your location. Use search instead.',
      myLocation: 'My location',
      radioStations: 'Stations',
      radioPrev: 'Previous station',
      radioNext: 'Next station',
      radioPlay: 'Play radio',
      radioPause: 'Pause radio',
      radioMute: 'Mute',
      radioSearchPh: 'Search station or genre…',
      rfFeatured: 'Featured',
      rfLocal: 'Local',
      rfChill: 'Chill',
      rfNews: 'News',
      rfPop: 'Pop',
      rfFavs: 'Favorites',
      radioReady: 'Ready to play',
      radioConnecting: 'Connecting…',
      radioPlaying: 'Live',
      radioPaused: 'Paused',
      radioError: 'Could not play this station. Try another.',
      radioNoFavs: 'No favorite stations saved yet.',
      radioNoResults: 'No stations match this filter.',
      radioLoading: 'Searching stations…',
      radioFavAdd: 'Save station',
      radioFavRem: 'Remove station',
      radioNoStreamHint: 'If live audio is blocked in this view, open in a browser.',
      adviceStorm: 'Active thunderstorm: avoid open areas and plan indoor transit.',
      adviceRain: (p, w) => `High chance of rain (${p}%) ${w}. Bring an umbrella.`,
      adviceWinRange: (a, b) => `between ${a} and ${b}`,
      adviceWinAt: (a) => `around ${a}`,
      adviceWind: (s) => `Strong wind with gusts up to ${s}. Secure lightweight outdoor items.`,
      adviceUv: (u) => `High UV index today (${u}). Wear sunscreen and sunglasses around midday.`,
      adviceSwing: (d, min, max) => `Temperature swing of ${d}° today (${min}° / ${max}°). Dress in layers.`,
      adviceCold: 'Cold weather today. A warm coat and wind protection are recommended.',
      adviceHot: 'Intense heat: stay hydrated and avoid prolonged midday sun.',
      adviceCalm: 'Steady conditions ahead. Great window for outdoor activities.',
      ariaToolbar: 'Quick controls',
      ariaUnits: 'Temperature units',
      ariaLang: 'Language',
      ariaMetric: 'Hourly variable',
      ariaVolume: 'Volume',
      ariaRadioFilters: 'Radio filters',
      ariaChart: 'Hourly forecast chart',
      ariaHourlyStrip: 'Hourly summary',
      ariaSolar: 'Daylight solar progress',
      ariaNewsFilters: 'News categories',
      newsTitle: 'News',
      newsRefresh: 'Refresh news',
      newsLoading: 'Loading headlines…',
      newsEmpty: 'No headlines available right now.',
      newsLive: (src) => `Live · ${src}`,
      newsLiveEn: (src) => `Live · ${src}`,
      newsCache: (age, src) => `Cached · ${age} · ${src}`,
      newsOffline: 'News unavailable offline. Try refreshing.',
      ncWorld: 'World',
      ncTech: 'Tech',
      ncScience: 'Science',
      ncSports: 'Sports',
      ncBusiness: 'Business'
    }
  };

  /* ---------- Ciudades rápidas bilingües ---------- */
  const PRESET_CITIES = [
    { id: 'cdmx', es: 'Ciudad de México', en: 'Mexico City', regEs: 'CDMX, México', regEn: 'CDMX, Mexico', cc: 'MX', lat: 19.4326, lon: -99.1332, tz: 'America/Mexico_City', base: 17, amp: 8, hum: 44, wind: 11, rainChance: 10, code: 1, pressure: 1021, uv: 7 },
    { id: 'madrid', es: 'Madrid', en: 'Madrid', regEs: 'España', regEn: 'Spain', cc: 'ES', lat: 40.4168, lon: -3.7038, tz: 'Europe/Madrid', base: 8, amp: 6, hum: 64, wind: 13, rainChance: 20, code: 2, pressure: 1024, uv: 2 },
    { id: 'buenos-aires', es: 'Buenos Aires', en: 'Buenos Aires', regEs: 'Argentina', regEn: 'Argentina', cc: 'AR', lat: -34.6037, lon: -58.3816, tz: 'America/Argentina/Buenos_Aires', base: 27, amp: 7, hum: 58, wind: 19, rainChance: 45, code: 80, pressure: 1011, uv: 9 },
    { id: 'bogota', es: 'Bogotá', en: 'Bogotá', regEs: 'Colombia', regEn: 'Colombia', cc: 'CO', lat: 4.711, lon: -74.0721, tz: 'America/Bogota', base: 14, amp: 7, hum: 76, wind: 9, rainChance: 65, code: 61, pressure: 1019, uv: 8 },
    { id: 'miami', es: 'Miami', en: 'Miami', regEs: 'Florida, EE. UU.', regEn: 'Florida, USA', cc: 'US', lat: 25.7617, lon: -80.1918, tz: 'America/New_York', base: 24, amp: 4, hum: 70, wind: 18, rainChance: 25, code: 2, pressure: 1018, uv: 5 },
    { id: 'lima', es: 'Lima', en: 'Lima', regEs: 'Perú', regEn: 'Peru', cc: 'PE', lat: -12.0464, lon: -77.0428, tz: 'America/Lima', base: 23, amp: 4, hum: 74, wind: 15, rainChance: 5, code: 3, pressure: 1013, uv: 8 },
    { id: 'santiago', es: 'Santiago', en: 'Santiago', regEs: 'Chile', regEn: 'Chile', cc: 'CL', lat: -33.4489, lon: -70.6693, tz: 'America/Santiago', base: 26, amp: 10, hum: 34, wind: 14, rainChance: 0, code: 0, pressure: 1015, uv: 10 },
    { id: 'barcelona', es: 'Barcelona', en: 'Barcelona', regEs: 'España', regEn: 'Spain', cc: 'ES', lat: 41.3874, lon: 2.1686, tz: 'Europe/Madrid', base: 12, amp: 5, hum: 66, wind: 16, rainChance: 15, code: 1, pressure: 1022, uv: 2 },
    { id: 'medellin', es: 'Medellín', en: 'Medellín', regEs: 'Antioquia, Colombia', regEn: 'Antioquia, Colombia', cc: 'CO', lat: 6.2442, lon: -75.5812, tz: 'America/Bogota', base: 22, amp: 6, hum: 68, wind: 8, rainChance: 50, code: 2, pressure: 1016, uv: 9 },
    { id: 'nyc', es: 'Nueva York', en: 'New York', regEs: 'Nueva York, EE. UU.', regEn: 'New York, USA', cc: 'US', lat: 40.7128, lon: -74.006, tz: 'America/New_York', base: 2, amp: 4, hum: 62, wind: 22, rainChance: 40, code: 71, pressure: 1014, uv: 2 },
    { id: 'tokyo', es: 'Tokio', en: 'Tokyo', regEs: 'Japón', regEn: 'Japan', cc: 'JP', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo', base: 9, amp: 6, hum: 50, wind: 12, rainChance: 5, code: 0, pressure: 1023, uv: 3 },
    { id: 'london', es: 'Londres', en: 'London', regEs: 'Reino Unido', regEn: 'United Kingdom', cc: 'GB', lat: 51.5072, lon: -0.1276, tz: 'Europe/London', base: 7, amp: 3, hum: 84, wind: 21, rainChance: 70, code: 61, pressure: 1006, uv: 1 }
  ];

  /* ---------- Emisoras de radio HTTPS verificadas ---------- */
  const PRESET_STATIONS = [
    { id: 'los40classic', name: 'LOS40 Classic', cc: 'ES', genre: 'Pop / Classic', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_CLASSIC.mp3', tags: ['pop', 'featured'] },
    { id: 'copemadrid', name: 'COPE Madrid FM', cc: 'ES', genre: 'News / Talk', url: 'https://net1-cope-rrcast.flumotion.com/cope/net1-low.mp3', tags: ['news', 'featured'] },
    { id: 'lakebuena', name: 'La Ke Buena 92.9 FM', cc: 'MX', genre: 'Latin / Hits', url: 'https://streaming.servicioswebmx.com/8218/stream', tags: ['pop', 'featured'] },
    { id: 'elfonografo', name: 'El Fonógrafo CDMX', cc: 'MX', genre: 'Classic / Latin', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/XEJP_AM_SC', tags: ['chill', 'featured'] },
    { id: 'la100', name: 'La 100 · 99.9 FM', cc: 'AR', genre: 'Pop / Hits', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/FM999_56.mp3', tags: ['pop', 'featured'] },
    { id: 'aspen', name: 'Aspen 102.3 FM', cc: 'AR', genre: 'Classic / Rock', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/ASPEN.mp3', tags: ['chill', 'featured'] },
    { id: 'newsradiouk', name: 'News Radio UK', cc: 'GB', genre: 'News / Talk', url: 'https://stream.aiir.com/clcb6m0k9shvv', tags: ['news', 'featured'] },
    { id: 'bbcws', name: 'BBC World Service', cc: 'GB', genre: 'World News', url: 'https://stream.live.vc.bbcmedia.co.uk/bbc_world_service_australasia', tags: ['news', 'featured'] },
    { id: 'rivadavia', name: 'Radio Rivadavia', cc: 'AR', genre: 'News / Talk', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/RIVADAVIA.mp3', tags: ['news'] }
  ];

  /* ---------- WMO bilingüe + Iconos SVG ---------- */
  const WMO = {
    0: { es: 'Despejado', en: 'Clear', cond: 'clear', icon: 'sun' },
    1: { es: 'Mayormente despejado', en: 'Mostly clear', cond: 'clear', icon: 'partly' },
    2: { es: 'Parcialmente nublado', en: 'Partly cloudy', cond: 'cloud', icon: 'partly' },
    3: { es: 'Nublado', en: 'Overcast', cond: 'cloud', icon: 'cloud' },
    45: { es: 'Niebla', en: 'Fog', cond: 'cloud', icon: 'fog' },
    48: { es: 'Niebla con escarcha', en: 'Rime fog', cond: 'cloud', icon: 'fog' },
    51: { es: 'Llovizna ligera', en: 'Light drizzle', cond: 'rain', icon: 'drizzle' },
    53: { es: 'Llovizna moderada', en: 'Moderate drizzle', cond: 'rain', icon: 'drizzle' },
    55: { es: 'Llovizna intensa', en: 'Heavy drizzle', cond: 'rain', icon: 'rain' },
    56: { es: 'Llovizna helada', en: 'Freezing drizzle', cond: 'rain', icon: 'drizzle' },
    57: { es: 'Llovizna helada fuerte', en: 'Heavy freezing drizzle', cond: 'rain', icon: 'rain' },
    61: { es: 'Lluvia ligera', en: 'Light rain', cond: 'rain', icon: 'rain' },
    63: { es: 'Lluvia moderada', en: 'Moderate rain', cond: 'rain', icon: 'rain' },
    65: { es: 'Lluvia intensa', en: 'Heavy rain', cond: 'rain', icon: 'heavy-rain' },
    66: { es: 'Lluvia helada', en: 'Freezing rain', cond: 'rain', icon: 'rain' },
    67: { es: 'Lluvia helada fuerte', en: 'Heavy freezing rain', cond: 'rain', icon: 'heavy-rain' },
    71: { es: 'Nevada ligera', en: 'Light snow', cond: 'snow', icon: 'snow' },
    73: { es: 'Nevada moderada', en: 'Moderate snow', cond: 'snow', icon: 'snow' },
    75: { es: 'Nevada intensa', en: 'Heavy snow', cond: 'snow', icon: 'snow' },
    77: { es: 'Granizo fino', en: 'Snow grains', cond: 'snow', icon: 'snow' },
    80: { es: 'Chubascos ligeros', en: 'Light showers', cond: 'rain', icon: 'drizzle' },
    81: { es: 'Chubascos moderados', en: 'Moderate showers', cond: 'rain', icon: 'rain' },
    82: { es: 'Chubascos fuertes', en: 'Heavy showers', cond: 'rain', icon: 'heavy-rain' },
    85: { es: 'Chubascos de nieve', en: 'Snow showers', cond: 'snow', icon: 'snow' },
    86: { es: 'Nieve fuerte', en: 'Heavy snow showers', cond: 'snow', icon: 'snow' },
    95: { es: 'Tormenta eléctrica', en: 'Thunderstorm', cond: 'storm', icon: 'storm' },
    96: { es: 'Tormenta con granizo', en: 'Thunderstorm with hail', cond: 'storm', icon: 'storm' },
    99: { es: 'Tormenta severa', en: 'Severe thunderstorm', cond: 'storm', icon: 'storm' }
  };

  function getWmo(code) {
    const entry = WMO[code] || { es: 'Variable', en: 'Variable', cond: 'cloud', icon: 'cloud' };
    return { label: entry[state.lang] || entry.es, cond: entry.cond, icon: entry.icon };
  }

  function weatherSvg(code, isDay = true) {
    const type = getWmo(code).icon;
    const sunFill = '#f59e0b';
    const moonFill = '#94a3b8';
    const cloudFill = isDay ? '#cbd5e1' : '#64748b';
    const cloudStroke = isDay ? '#64748b' : '#94a3b8';
    const rainStroke = '#3b82f6';
    const snowStroke = '#60a5fa';
    const cloudPath = `<path d="M18 42h28a9 9 0 0 0 1-17.9A13 13 0 0 0 22 21a10.5 10.5 0 0 0-4 21Z" fill="${cloudFill}" stroke="${cloudStroke}" stroke-width="2" stroke-linejoin="round"/>`;
    if (type === 'sun') {
      if (!isDay) return `<svg viewBox="0 0 64 64" fill="none"><path d="M40 16a18 18 0 1 0 10 31.6A14 14 0 1 1 40 16Z" fill="${moonFill}" stroke="#475569" stroke-width="2" stroke-linejoin="round"/><circle cx="46" cy="20" r="2" fill="#cbd5e1"/><circle cx="51" cy="29" r="1.4" fill="#cbd5e1"/></svg>`;
      return `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="12" fill="${sunFill}" stroke="#d97706" stroke-width="2"/><g stroke="${sunFill}" stroke-width="3" stroke-linecap="round"><path d="M32 9v6M32 49v6M9 32h6M49 32h6M15.7 15.7l4.2 4.2M44.1 44.1l4.2 4.2M48.3 15.7l-4.2 4.2M19.9 44.1l-4.2 4.2"/></g></svg>`;
    }
    if (type === 'partly') {
      const orb = isDay
        ? `<circle cx="24" cy="22" r="9" fill="${sunFill}" stroke="#d97706" stroke-width="1.8"/><g stroke="${sunFill}" stroke-width="2.4" stroke-linecap="round"><path d="M24 7v3.5M10 22h3.5M14 12l2.5 2.5M34 12l-2.5 2.5"/></g>`
        : `<path d="M27 12a10 10 0 1 0 5.5 17.5A8 8 0 1 1 27 12Z" fill="${moonFill}" stroke="#475569" stroke-width="1.8"/>`;
      return `<svg viewBox="0 0 64 64" fill="none">${orb}<path d="M21 47h26a8.5 8.5 0 0 0 .9-16.9A12 12 0 0 0 25 27.5 9.8 9.8 0 0 0 21 47Z" fill="${cloudFill}" stroke="${cloudStroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    }
    if (type === 'fog') return `<svg viewBox="0 0 64 64" fill="none"><path d="M18 36h28a8 8 0 0 0 1-15.9A11.5 11.5 0 0 0 24.5 18 9 9 0 0 0 18 36Z" fill="${cloudFill}" stroke="${cloudStroke}" stroke-width="2"/><g stroke="${cloudStroke}" stroke-width="3" stroke-linecap="round"><path d="M15 44h34M20 51h24"/></g></svg>`;
    if (type === 'drizzle') return `<svg viewBox="0 0 64 64" fill="none">${cloudPath}<g stroke="${rainStroke}" stroke-width="2.8" stroke-linecap="round"><path d="M24 48l-2 5M34 48l-2 5M44 48l-2 5"/></g></svg>`;
    if (type === 'rain' || type === 'heavy-rain') {
      const extra = type === 'heavy-rain' ? '<path d="M19 47l-3 9M47 47l-3 9"/>' : '';
      return `<svg viewBox="0 0 64 64" fill="none">${cloudPath}<g stroke="${rainStroke}" stroke-width="3" stroke-linecap="round"><path d="M24 47l-3 9M33 47l-3 9M42 47l-3 9"/>${extra}</g></svg>`;
    }
    if (type === 'snow') return `<svg viewBox="0 0 64 64" fill="none">${cloudPath}<g fill="${snowStroke}"><circle cx="23" cy="50" r="2.8"/><circle cx="33" cy="53" r="2.8"/><circle cx="43" cy="49" r="2.8"/><circle cx="28" cy="45" r="2"/><circle cx="38" cy="45" r="2"/></g></svg>`;
    if (type === 'storm') return `<svg viewBox="0 0 64 64" fill="none">${cloudPath}<path d="M35 39l-8 12h7l-2 9 10-13h-7l3-8h-3Z" fill="${sunFill}" stroke="#b45309" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
    return `<svg viewBox="0 0 64 64" fill="none">${cloudPath}</svg>`;
  }

  /* ---------- Utilidades puras ---------- */
  const $ = (id) => document.getElementById(id);
  const tr = () => I18N[state.lang] || I18N.es;
  const locale = () => state.lang === 'en' ? 'en-US' : 'es-ES';

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  }
  function normStr(s) {
    return String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function coordKey(lat, lon) {
    return `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
  }
  function round(n) {
    return Math.round(Number(n));
  }
  function toDisplayTemp(c) {
    return state.unit === 'F' ? round((c * 9) / 5 + 32) : round(c);
  }
  function toDisplaySpeed(kmh) {
    return state.unit === 'F' ? `${round(kmh * 0.621371)} mph` : `${round(kmh)} km/h`;
  }
  function toDisplayPrecip(mm) {
    return state.unit === 'F' ? `${(mm * 0.03937).toFixed(2)} in` : `${Number(mm).toFixed(1).replace(/\.0$/, '')} mm`;
  }
  function cityDisplay(city) {
    const p = PRESET_CITIES.find((c) => c.id === city.id || coordKey(c.lat, c.lon) === coordKey(city.lat, city.lon));
    if (p) return { name: p[state.lang], region: state.lang === 'en' ? p.regEn : p.regEs, cc: p.cc };
    if (city.id && city.id.startsWith('gps-')) return { name: tr().myLocation, region: city.region || '', cc: city.cc || '' };
    return { name: city.name, region: city.region || '', cc: city.cc || '' };
  }
  function stripCity(c) {
    return {
      id: c.id || coordKey(c.lat, c.lon),
      name: c.name || c.es || '',
      region: c.region || c.regEs || '',
      cc: c.cc || '',
      lat: Number(c.lat),
      lon: Number(c.lon),
      tz: c.tz || 'auto'
    };
  }
  function windCompass(deg) {
    const dirs = tr().compass;
    const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
    return `${dirs[idx]} (${round(deg)}°)`;
  }
  function uvLabel(uv) {
    const v = round(uv);
    const l = tr().uvLevels;
    if (v <= 2) return `${v} · ${l[0]}`;
    if (v <= 5) return `${v} · ${l[1]}`;
    if (v <= 7) return `${v} · ${l[2]}`;
    if (v <= 10) return `${v} · ${l[3]}`;
    return `${v} · ${l[4]}`;
  }
  function formatRelativeTime(ts) {
    const t = tr();
    if (!ts) return t.timeNow;
    const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (sec < 30) return t.timeNow;
    if (sec < 60) return t.timeSec(sec);
    const min = Math.floor(sec / 60);
    if (min < 60) return t.timeMin(min);
    return t.timeHr(Math.floor(min / 60));
  }
  function safeTz(tz) {
    if (!tz || tz === 'auto') return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz; } catch { return 'UTC'; }
  }
  function getLocalParts(tz, dateObj = new Date()) {
    const zone = safeTz(tz);
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false }).format(dateObj);
    const dateRaw = new Intl.DateTimeFormat(locale(), { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(dateObj);
    const hRaw = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hour12: false }).format(dateObj));
    const iso = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(dateObj);
    return {
      time: time.replace(/^24:/, '00:'),
      date: dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1),
      hour: hRaw === 24 ? 0 : hRaw,
      iso
    };
  }
  function parseMinutes(hhmm) {
    const [h, m] = String(hhmm).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }
  function formatDayName(isoDate, idx) {
    if (idx === 0) return tr().today;
    if (idx === 1) return tr().tomorrow;
    try {
      const [y, m, d] = isoDate.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d, 12));
      const str = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(dt);
      return str.replace('.', '').replace(/^./, (c) => c.toUpperCase());
    } catch {
      return isoDate.slice(5);
    }
  }
  function extractHHMM(iso) {
    if (!iso) return '06:00';
    return (iso.split('T')[1] || iso).slice(0, 5);
  }
  function dewPointMagnus(t, rh) {
    const a = 17.625, b = 243.04;
    const alpha = Math.log(Math.max(1, rh) / 100) + (a * t) / (b + t);
    return +((b * alpha) / (a - alpha)).toFixed(1);
  }
  function apparentTemp(t, rh, windKmh) {
    const ws = windKmh / 3.6;
    if (t <= 10 && windKmh > 4.8) {
      return +(13.12 + 0.6215 * t - 11.37 * Math.pow(windKmh, 0.16) + 0.3965 * t * Math.pow(windKmh, 0.16)).toFixed(1);
    }
    const e = (rh / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t));
    return +(t + 0.33 * e - 0.7 * ws - 4.0).toFixed(1);
  }

  /* ---------- Cálculo solar NOAA aproximado (amanecer/atardecer real para cualquier lat/lon) ---------- */
  function estimateSunTimes(lat, lon, dateObj, tz) {
    const start = new Date(Date.UTC(dateObj.getUTCFullYear(), 0, 0));
    const doy = Math.floor((dateObj - start) / 86400000);
    const rad = Math.PI / 180;
    const gamma = (2 * Math.PI / 365) * (doy - 1);
    const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    const cosH = (Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl))) - Math.tan(lat * rad) * Math.tan(decl);
    if (cosH > 1) return { sunrise: '00:00', sunset: '00:00' };
    if (cosH < -1) return { sunrise: '00:00', sunset: '23:59' };
    const ha = Math.acos(cosH) / rad;
    const riseUtcMin = 720 - 4 * (lon + ha) - eqtime;
    const setUtcMin = 720 - 4 * (lon - ha) - eqtime;
    const baseUtc = Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate());
    const fmt = (mins) => getLocalParts(tz, new Date(baseUtc + mins * 60000)).time;
    return { sunrise: fmt(riseUtcMin), sunset: fmt(setUtcMin) };
  }

  /* ---------- Mapeos de APIs de respaldo ---------- */
  function metSymbolToWmo(sym = '') {
    const s = sym.toLowerCase();
    if (s.includes('thunder')) return 95;
    if (s.includes('heavysnow')) return 75;
    if (s.includes('lightsnow')) return 71;
    if (s.includes('snow') || s.includes('sleet')) return 73;
    if (s.includes('heavyrain')) return 65;
    if (s.includes('lightrainshowers')) return 80;
    if (s.includes('rainshowers')) return 81;
    if (s.includes('lightrain')) return 61;
    if (s.includes('rain')) return 63;
    if (s.includes('fog')) return 45;
    if (s.includes('cloudy') && !s.includes('partly')) return 3;
    if (s.includes('partlycloudy')) return 2;
    if (s.includes('fair')) return 1;
    if (s.includes('clearsky')) return 0;
    return 2;
  }

  function wwoToWmo(code) {
    const c = Number(code);
    if (c === 113) return 0;
    if (c === 116) return 2;
    if (c === 119 || c === 122) return 3;
    if (c === 143 || c === 248 || c === 260) return 45;
    if (c === 176 || c === 263 || c === 266 || c === 293) return 51;
    if (c === 296 || c === 299 || c === 353) return 61;
    if (c === 302 || c === 305 || c === 356) return 63;
    if (c === 308 || c === 359) return 65;
    if ([179, 227, 230, 323, 326].includes(c)) return 71;
    if ([329, 332, 335, 338].includes(c)) return 73;
    if ([200, 386, 389, 392, 395].includes(c)) return 95;
    return 2;
  }

  function estimateRainProb(precip, sym, clouds) {
    if (precip >= 2.0) return 90;
    if (precip >= 0.5) return 75;
    if (precip >= 0.1) return 55;
    const s = String(sym).toLowerCase();
    if (s.includes('thunder')) return 70;
    if (s.includes('rain') || s.includes('snow') || s.includes('sleet')) return 45;
    return Math.min(20, Math.round((clouds || 0) * 0.18));
  }

  function estimateUv(lat, clouds, timeMin, riseMin, setMin) {
    if (timeMin < riseMin || timeMin > setMin) return 0;
    const solarPos = Math.sin(((timeMin - riseMin) / Math.max(1, setMin - riseMin)) * Math.PI);
    const latFactor = Math.max(1.5, 11 - Math.abs(lat) * 0.16);
    const cloudFactor = 1 - (Math.min(100, clouds || 0) / 100) * 0.55;
    return Math.max(0, Math.round(latFactor * solarPos * cloudFactor));
  }

  /* ---------- Normalizadores ---------- */
  function normalizeOpenMeteo(data, latencyMs) {
    const c = data.current, h = data.hourly, d = data.daily;
    const curHourPrefix = String(c.time || '').slice(0, 13);
    let startIdx = h.time.findIndex((t) => t.startsWith(curHourPrefix));
    if (startIdx < 0) startIdx = 0;

    const hourly = [];
    for (let i = 0; i < 24 && startIdx + i < h.time.length; i++) {
      const idx = startIdx + i;
      const hhmm = extractHHMM(h.time[idx]);
      hourly.push({
        time: hhmm,
        label: i === 0 ? '__NOW__' : hhmm,
        temp: h.temperature_2m[idx] ?? c.temperature_2m,
        apparent: h.apparent_temperature?.[idx] ?? c.apparent_temperature,
        humidity: h.relative_humidity_2m?.[idx] ?? c.relative_humidity_2m,
        precipProb: h.precipitation_probability?.[idx] ?? 0,
        precip: h.precipitation?.[idx] ?? 0,
        wind: h.wind_speed_10m?.[idx] ?? c.wind_speed_10m,
        windDir: h.wind_direction_10m?.[idx] ?? c.wind_direction_10m ?? 0,
        code: h.weather_code?.[idx] ?? c.weather_code,
        isDay: (h.is_day?.[idx] ?? c.is_day) === 1
      });
    }

    const daily = d.time.slice(0, 7).map((date, idx) => ({
      date,
      code: d.weather_code[idx],
      min: d.temperature_2m_min[idx],
      max: d.temperature_2m_max[idx],
      precipProb: d.precipitation_probability_max?.[idx] ?? 0,
      precipSum: d.precipitation_sum?.[idx] ?? 0,
      windMax: d.wind_speed_10m_max?.[idx] ?? 0,
      uvMax: d.uv_index_max?.[idx] ?? 0,
      sunrise: extractHHMM(d.sunrise[idx]),
      sunset: extractHHMM(d.sunset[idx])
    }));

    return {
      source: 'live',
      provider: 'Open-Meteo',
      fetchedAt: Date.now(),
      latencyMs,
      timezone: data.timezone || 'UTC',
      current: {
        temp: c.temperature_2m,
        apparent: c.apparent_temperature,
        humidity: c.relative_humidity_2m,
        dewPoint: h.dew_point_2m?.[startIdx] ?? dewPointMagnus(c.temperature_2m, c.relative_humidity_2m),
        precip: c.precipitation ?? 0,
        code: c.weather_code,
        isDay: c.is_day === 1,
        clouds: c.cloud_cover ?? 0,
        pressure: round(c.pressure_msl ?? c.surface_pressure ?? 1013),
        wind: c.wind_speed_10m,
        windDir: c.wind_direction_10m ?? 0,
        gusts: c.wind_gusts_10m ?? c.wind_speed_10m,
        visibility: +((h.visibility?.[startIdx] ?? 10000) / 1000).toFixed(1),
        uv: h.uv_index?.[startIdx] ?? (c.is_day ? Math.min(8, daily[0]?.uvMax ?? 0) : 0)
      },
      hourly,
      daily
    };
  }

  function normalizeMetNo(json, city, latencyMs) {
    const series = json.properties?.timeseries || [];
    if (!series.length) throw new Error('Empty MET Norway series');
    const tz = safeTz(city.tz);
    const nowMs = Date.now();
    let startIdx = series.findIndex((s) => new Date(s.time).getTime() >= nowMs - 30 * 60 * 1000);
    if (startIdx < 0) startIdx = 0;

    const todaySun = estimateSunTimes(city.lat, city.lon, new Date(series[startIdx].time), tz);
    const rMin = parseMinutes(todaySun.sunrise);
    const sMin = parseMinutes(todaySun.sunset);

    const hourly = [];
    for (let i = 0; i < 24 && startIdx + i < series.length; i++) {
      const item = series[startIdx + i];
      const dt = new Date(item.time);
      const lp = getLocalParts(tz, dt);
      const det = item.data.instant.details;
      const n1 = item.data.next_1_hours || item.data.next_6_hours || {};
      const sym = n1.summary?.symbol_code || '';
      const precip = n1.details?.precipitation_amount ?? 0;
      const windKmh = +((det.wind_speed ?? 0) * 3.6).toFixed(1);
      const clouds = det.cloud_area_fraction ?? 0;
      const hm = parseMinutes(lp.time);
      const isDay = sym.includes('_day') || (!sym.includes('_night') && hm >= rMin && hm <= sMin);
      hourly.push({
        time: lp.time,
        label: i === 0 ? '__NOW__' : lp.time,
        temp: det.air_temperature,
        apparent: apparentTemp(det.air_temperature, det.relative_humidity ?? 50, windKmh),
        humidity: round(det.relative_humidity ?? 50),
        precipProb: estimateRainProb(precip, sym, clouds),
        precip,
        wind: windKmh,
        windDir: det.wind_from_direction ?? 0,
        code: metSymbolToWmo(sym),
        isDay
      });
    }

    // Agrupar serie completa por fecha local para obtener 7 días reales
    const byDay = new Map();
    for (let i = startIdx; i < series.length; i++) {
      const item = series[i];
      const dt = new Date(item.time);
      const lp = getLocalParts(tz, dt);
      const det = item.data.instant.details;
      const n1 = item.data.next_1_hours || item.data.next_6_hours || {};
      const sym = n1.summary?.symbol_code || '';
      const precip = item.data.next_1_hours?.details?.precipitation_amount
        ?? (item.data.next_6_hours ? (item.data.next_6_hours.details?.precipitation_amount ?? 0) / 2 : 0);
      const windKmh = (det.wind_speed ?? 0) * 3.6;
      const clouds = det.cloud_area_fraction ?? 0;

      if (!byDay.has(lp.iso)) {
        const sun = estimateSunTimes(city.lat, city.lon, dt, tz);
        byDay.set(lp.iso, {
          date: lp.iso,
          min: det.air_temperature,
          max: det.air_temperature,
          precipSum: 0,
          precipProb: 0,
          windMax: windKmh,
          cloudsSum: 0,
          count: 0,
          bestCode: metSymbolToWmo(sym),
          hasNoon: false,
          sunrise: sun.sunrise,
          sunset: sun.sunset
        });
      }
      const g = byDay.get(lp.iso);
      g.min = Math.min(g.min, det.air_temperature);
      g.max = Math.max(g.max, det.air_temperature);
      g.precipSum += precip;
      g.precipProb = Math.max(g.precipProb, estimateRainProb(precip, sym, clouds));
      g.windMax = Math.max(g.windMax, windKmh);
      g.cloudsSum += clouds;
      g.count += 1;
      if (!g.hasNoon && lp.hour >= 11 && lp.hour <= 15) {
        g.bestCode = metSymbolToWmo(sym);
        g.hasNoon = true;
      }
    }

    const daily = [...byDay.values()].slice(0, 7).map((g) => {
      const avgClouds = g.count ? g.cloudsSum / g.count : 30;
      const sr = parseMinutes(g.sunrise), ss = parseMinutes(g.sunset);
      return {
        date: g.date,
        code: g.bestCode,
        min: +g.min.toFixed(1),
        max: +g.max.toFixed(1),
        precipProb: round(g.precipProb),
        precipSum: +g.precipSum.toFixed(1),
        windMax: round(g.windMax),
        uvMax: estimateUv(city.lat, avgClouds, (sr + ss) / 2, sr, ss),
        sunrise: g.sunrise,
        sunset: g.sunset
      };
    });

    const curItem = series[startIdx];
    const det = curItem.data.instant.details;
    const curHour = hourly[0];
    const nowLocal = getLocalParts(tz);
    const nowMin = parseMinutes(nowLocal.time);
    const clouds = det.cloud_area_fraction ?? 0;

    return {
      source: 'live',
      provider: 'MET Norway',
      fetchedAt: Date.now(),
      latencyMs,
      timezone: tz,
      current: {
        temp: det.air_temperature,
        apparent: curHour.apparent,
        humidity: round(det.relative_humidity ?? 50),
        dewPoint: dewPointMagnus(det.air_temperature, det.relative_humidity ?? 50),
        precip: curHour.precip,
        code: curHour.code,
        isDay: curHour.isDay,
        clouds: round(clouds),
        pressure: round(det.air_pressure_at_sea_level ?? 1013),
        wind: curHour.wind,
        windDir: det.wind_from_direction ?? 0,
        gusts: +(curHour.wind * 1.4).toFixed(1),
        visibility: curHour.code === 45 ? 2.5 : (curHour.precip > 0.5 ? 7.5 : 16.0),
        uv: estimateUv(city.lat, clouds, nowMin, rMin, sMin)
      },
      hourly,
      daily
    };
  }

  function parse12hTo24h(str) {
    const m = String(str || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m) return '06:30';
    let h = Number(m[1]);
    const min = m[2];
    const ap = m[3].toUpperCase();
    if (ap === 'PM' && h !== 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${min}`;
  }

  function normalizeWttr(json, city, latencyMs) {
    const c = json.current_condition?.[0];
    const days = json.weather || [];
    if (!c || !days.length) throw new Error('Empty wttr response');
    const tz = safeTz(city.tz);
    const localNow = getLocalParts(tz);
    const rise0 = parse12hTo24h(days[0].astronomy?.[0]?.sunrise);
    const set0 = parse12hTo24h(days[0].astronomy?.[0]?.sunset);
    const rMin = parseMinutes(rise0), sMin = parseMinutes(set0);
    const nowMin = parseMinutes(localNow.time);

    // Interpolar bloques de 3h de wttr.in a 24 horas
    const slots = [];
    days.slice(0, 2).forEach((day) => {
      (day.hourly || []).forEach((h) => {
        const hr = Math.floor(Number(h.time) / 100);
        slots.push({
          hr,
          temp: Number(h.tempC),
          apparent: Number(h.FeelsLikeC),
          humidity: Number(h.humidity),
          precipProb: Number(h.chanceofrain),
          precip: Number(h.precipMM),
          wind: Number(h.windspeedKmph),
          windDir: Number(h.winddirDegree),
          code: wwoToWmo(h.weatherCode)
        });
      });
    });

    const hourly = [];
    for (let i = 0; i < 24; i++) {
      const h = (localNow.hour + i) % 24;
      const slotIdx = Math.min(slots.length - 1, Math.floor((localNow.hour + i) / 3));
      const s = slots[slotIdx] || slots[0];
      const hm = h * 60 + 30;
      hourly.push({
        time: `${String(h).padStart(2, '0')}:00`,
        label: i === 0 ? '__NOW__' : `${String(h).padStart(2, '0')}:00`,
        temp: s.temp,
        apparent: s.apparent,
        humidity: s.humidity,
        precipProb: s.precipProb,
        precip: s.precip,
        wind: s.wind,
        windDir: s.windDir,
        code: s.code,
        isDay: hm >= rMin && hm <= sMin
      });
    }

    const daily = days.map((d) => {
      const mid = d.hourly?.[4] || d.hourly?.[0] || {};
      return {
        date: d.date,
        code: wwoToWmo(mid.weatherCode),
        min: Number(d.mintempC),
        max: Number(d.maxtempC),
        precipProb: Math.max(...(d.hourly || []).map((x) => Number(x.chanceofrain || 0))),
        precipSum: +((d.hourly || []).reduce((acc, x) => acc + Number(x.precipMM || 0), 0)).toFixed(1),
        windMax: Math.max(...(d.hourly || []).map((x) => Number(x.windspeedKmph || 0))),
        uvMax: Number(d.uvIndex || 0),
        sunrise: parse12hTo24h(d.astronomy?.[0]?.sunrise),
        sunset: parse12hTo24h(d.astronomy?.[0]?.sunset)
      };
    });

    return {
      source: 'live',
      provider: 'wttr.in',
      fetchedAt: Date.now(),
      latencyMs,
      timezone: tz,
      current: {
        temp: Number(c.temp_C),
        apparent: Number(c.FeelsLikeC),
        humidity: Number(c.humidity),
        dewPoint: dewPointMagnus(Number(c.temp_C), Number(c.humidity)),
        precip: Number(c.precipMM),
        code: wwoToWmo(c.weatherCode),
        isDay: nowMin >= rMin && nowMin <= sMin,
        clouds: Number(c.cloudcover),
        pressure: Number(c.pressure),
        wind: Number(c.windspeedKmph),
        windDir: Number(c.winddirDegree),
        gusts: +(Number(c.windspeedKmph) * 1.4).toFixed(1),
        visibility: Number(c.visibility),
        uv: Number(c.uvIndex)
      },
      hourly,
      daily
    };
  }

  /* ---------- Generador local de respaldo (solo si las 3 APIs fallan) ---------- */
  function hashNum(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function buildDemoWeather(city) {
    const p = PRESET_CITIES.find((c) => c.id === city.id || coordKey(c.lat, c.lon) === coordKey(city.lat, city.lon));
    const seed = hashNum(city.name + coordKey(city.lat, city.lon));
    const tz = safeTz(city.tz);
    const local = getLocalParts(tz);
    const sun = estimateSunTimes(city.lat, city.lon, new Date(), tz);
    const rMin = parseMinutes(sun.sunrise), sMin = parseMinutes(sun.sunset), nMin = parseMinutes(local.time);
    const isLatSouth = city.lat < 0;
    const baseTemp = p ? p.base : (isLatSouth ? 25 : Math.max(2, Math.round(28 - Math.abs(city.lat) * 0.45)));
    const amp = p ? p.amp : 5;
    const baseHum = p ? p.hum : 58;
    const baseWind = p ? p.wind : 12 + (seed % 10);
    const rainBase = p ? p.rainChance : (seed % 40);
    const mainCode = p ? p.code : (rainBase > 30 ? 61 : 2);
    const uvPeak = p ? p.uv : (isLatSouth ? 9 : 4);

    const hourly = Array.from({ length: 24 }, (_, i) => {
      const h = (local.hour + i) % 24;
      const wave = Math.sin(((h - 9) / 24) * Math.PI * 2);
      const temp = +(baseTemp + amp * 0.55 * wave + Math.sin(seed + i * 1.37) * 0.6).toFixed(1);
      const rp = Math.max(0, Math.min(95, Math.round(rainBase + Math.sin((h + seed) / 3.8) * 20)));
      const wind = Math.max(3, +(baseWind + Math.sin((h - 14) / 4) * 5).toFixed(1));
      const hm = h * 60 + 30;
      return {
        time: `${String(h).padStart(2, '0')}:00`,
        label: i === 0 ? '__NOW__' : `${String(h).padStart(2, '0')}:00`,
        temp,
        apparent: apparentTemp(temp, baseHum, wind),
        humidity: Math.max(20, Math.min(98, Math.round(baseHum - wave * 12))),
        precipProb: rp,
        precip: rp >= 45 ? +((rp - 30) / 30).toFixed(1) : 0,
        wind,
        windDir: (seed + h * 11) % 360,
        code: rp >= 55 ? (mainCode === 71 ? 71 : 61) : (rp >= 35 ? 3 : mainCode),
        isDay: hm >= rMin && hm <= sMin
      };
    });

    const shiftSeq = [0, -1, 1, 2, 0, -2, 1];
    const daily = Array.from({ length: 7 }, (_, d) => {
      const dt = new Date(Date.now() + d * 86400000);
      const shift = shiftSeq[(d + seed) % shiftSeq.length];
      const rp = d === 0 ? Math.max(...hourly.slice(0, 12).map((x) => x.precipProb)) : Math.max(0, Math.min(95, Math.round(rainBase + Math.sin(d * 1.4 + seed) * 28)));
      return {
        date: dt.toISOString().slice(0, 10),
        code: rp >= 60 ? (mainCode === 71 ? 71 : 61) : (rp >= 35 ? 3 : mainCode),
        min: +(baseTemp - amp * 0.65 + shift * 0.6).toFixed(1),
        max: +(baseTemp + amp * 0.55 + shift).toFixed(1),
        precipProb: rp,
        precipSum: rp >= 40 ? +(rp / 18).toFixed(1) : 0,
        windMax: round(baseWind + 7 + (d % 4) * 3),
        uvMax: Math.max(1, uvPeak - (rp > 55 ? 2 : 0)),
        sunrise: sun.sunrise,
        sunset: sun.sunset
      };
    });
    const hTemps = hourly.map((x) => x.temp);
    daily[0].min = Math.min(daily[0].min, ...hTemps);
    daily[0].max = Math.max(daily[0].max, ...hTemps);
    const cur = hourly[0];
    return {
      source: 'demo',
      provider: 'Local',
      fetchedAt: Date.now(),
      latencyMs: 0,
      timezone: tz,
      current: {
        temp: cur.temp,
        apparent: cur.apparent,
        humidity: cur.humidity,
        dewPoint: dewPointMagnus(cur.temp, cur.humidity),
        precip: cur.precip,
        code: cur.code,
        isDay: nMin >= rMin && nMin <= sMin,
        clouds: cur.code === 0 ? 8 : (cur.code === 1 ? 24 : 60),
        pressure: p ? p.pressure : 1015,
        wind: cur.wind,
        windDir: cur.windDir,
        gusts: +(cur.wind * 1.4).toFixed(1),
        visibility: cur.precip > 0.5 ? 7.8 : 16.0,
        uv: estimateUv(city.lat, 30, nMin, rMin, sMin)
      },
      hourly,
      daily
    };
  }

  /* ---------- Caché L1/L2 LRU ---------- */
  const memForecast = new Map();
  const memGeo = new Map();
  const memRadio = new Map();
  const memNews = new Map();
  const inFlightForecasts = new Map();
  let store = { forecast: {}, geo: {}, radio: {}, news: {} };
  let telemetry = { hits: 0, network: 0, lastLatencyMs: null };
  let omCooldownUntil = 0;

  function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
  function safeDel(k) { try { localStorage.removeItem(k); } catch {} }

  function loadStorage() {
    try {
      const raw = safeGet(CACHE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        store.forecast = p.forecast || {};
        store.geo = p.geo || {};
        store.radio = p.radio || {};
        store.news = p.news || {};
      }
      const cd = Number(safeGet(OM_COOLDOWN_KEY) || 0);
      if (cd > Date.now()) omCooldownUntil = cd;
    } catch {
      store = { forecast: {}, geo: {}, radio: {}, news: {} };
    }
  }
  function prune(obj, max) {
    const keys = Object.keys(obj);
    if (keys.length <= max) return;
    keys.sort((a, b) => (obj[a].ts || 0) - (obj[b].ts || 0)).slice(0, keys.length - max).forEach((k) => delete obj[k]);
  }
  function persistStorage() {
    prune(store.forecast, MAX_FORECAST_ENTRIES);
    prune(store.geo, MAX_GEO_ENTRIES);
    prune(store.radio, MAX_RADIO_ENTRIES);
    prune(store.news, MAX_NEWS_ENTRIES);
    safeSet(CACHE_KEY, JSON.stringify(store));
  }
  function getCachedForecast(key) {
    const entry = memForecast.get(key) || store.forecast[key];
    if (!entry || !entry.data) return null;
    if (!memForecast.has(key)) memForecast.set(key, entry);
    const age = Date.now() - entry.ts;
    return { data: entry.data, ts: entry.ts, fresh: age < FORECAST_TTL_MS, usable: age < FORECAST_STALE_MS };
  }
  function setCachedForecast(key, data) {
    if (data.source !== 'live') return;
    const entry = { ts: Date.now(), data };
    memForecast.set(key, entry);
    store.forecast[key] = entry;
    persistStorage();
  }
  function cacheStats() {
    const entries = Object.keys(store.forecast).length + Object.keys(store.geo).length + Object.keys(store.radio).length + Object.keys(store.news).length;
    const bytes = (safeGet(CACHE_KEY) || '').length * 2;
    return { entries, kb: (bytes / 1024).toFixed(1) };
  }

  /* ---------- Preferencias ---------- */
  function loadPrefs() {
    const def = {
      lang: 'es',
      unit: 'C',
      theme: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      favorites: PRESET_CITIES.slice(0, 5).map(stripCity),
      activeCity: stripCity(PRESET_CITIES[0]),
      radioStation: PRESET_STATIONS[0],
      radioFavs: [PRESET_STATIONS[0], PRESET_STATIONS[2]],
      radioVolume: 0.7
    };
    try {
      const p = JSON.parse(safeGet(PREFS_KEY) || 'null');
      if (!p) return def;
      return {
        lang: p.lang === 'en' ? 'en' : 'es',
        unit: p.unit === 'F' ? 'F' : 'C',
        theme: p.theme === 'dark' || p.theme === 'light' ? p.theme : def.theme,
        favorites: Array.isArray(p.favorites) && p.favorites.length ? p.favorites.slice(0, MAX_FAVORITES) : def.favorites,
        activeCity: p.activeCity?.lat != null ? p.activeCity : def.activeCity,
        radioStation: p.radioStation?.url ? p.radioStation : def.radioStation,
        radioFavs: Array.isArray(p.radioFavs) ? p.radioFavs : def.radioFavs,
        radioVolume: typeof p.radioVolume === 'number' ? Math.max(0, Math.min(1, p.radioVolume)) : 0.7
      };
    } catch { return def; }
  }
  function savePrefs() {
    safeSet(PREFS_KEY, JSON.stringify({
      lang: state.lang,
      unit: state.unit,
      theme: state.theme,
      favorites: state.favorites,
      activeCity: state.activeCity,
      radioStation: state.radio.current,
      radioFavs: state.radio.favs,
      radioVolume: state.radio.volume
    }));
  }

  /* ---------- Estado ---------- */
  loadStorage();
  const prefs = loadPrefs();
  const state = {
    lang: prefs.lang,
    unit: prefs.unit,
    theme: prefs.theme,
    favorites: prefs.favorites,
    activeCity: prefs.activeCity,
    weather: null,
    chartMetric: 'temp',
    selectedHour: 0,
    expandedDay: null,
    lastStatus: 'init',
    lastStatusMeta: null,
    searchItems: [],
    searchActiveIdx: -1,
    radio: {
      current: prefs.radioStation,
      favs: prefs.radioFavs,
      list: [...PRESET_STATIONS],
      filter: 'featured',
      status: 'ready', // ready | connecting | playing | paused | error
      volume: prefs.radioVolume,
      muted: false,
      drawerOpen: false
    },
    news: {
      category: 'world',
      items: [],
      status: 'loading', // loading | live | cache | offline
      source: '',
      isEnglishFallback: false,
      ts: 0
    }
  };

  /* ---------- Fetch con respaldo multi-API (sin "API en pausa") ---------- */
  async function fetchJson(url, timeoutMs = 6000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    telemetry.network += 1;
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function tryOpenMeteo(city) {
    if (Date.now() < omCooldownUntil) throw new Error('OM_COOLDOWN');
    const params = new URLSearchParams({
      latitude: city.lat.toFixed(4),
      longitude: city.lon.toFixed(4),
      timezone: 'auto',
      forecast_days: '7',
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      hourly: 'temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,visibility,wind_speed_10m,wind_direction_10m,uv_index,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'
    });
    const t0 = performance.now();
    try {
      const json = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`);
      if (json.error) {
        omCooldownUntil = Date.now() + OM_COOLDOWN_MS;
        safeSet(OM_COOLDOWN_KEY, String(omCooldownUntil));
        throw new Error(json.reason || 'OM error');
      }
      omCooldownUntil = 0;
      safeDel(OM_COOLDOWN_KEY);
      return normalizeOpenMeteo(json, Math.round(performance.now() - t0));
    } catch (err) {
      if (err.status === 429) {
        omCooldownUntil = Date.now() + OM_COOLDOWN_MS;
        safeSet(OM_COOLDOWN_KEY, String(omCooldownUntil));
      }
      throw err;
    }
  }

  async function tryMetNo(city) {
    const t0 = performance.now();
    const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${city.lat.toFixed(4)}&lon=${city.lon.toFixed(4)}`;
    const json = await fetchJson(url, 6500);
    return normalizeMetNo(json, city, Math.round(performance.now() - t0));
  }

  async function tryWttr(city) {
    const t0 = performance.now();
    const url = `https://wttr.in/${city.lat.toFixed(2)},${city.lon.toFixed(2)}?format=j1`;
    const json = await fetchJson(url, 6500);
    return normalizeWttr(json, city, Math.round(performance.now() - t0));
  }

  async function fetchForecastChain(city) {
    const key = coordKey(city.lat, city.lon);
    if (inFlightForecasts.has(key)) return inFlightForecasts.get(key);

    const p = (async () => {
      try {
        const providers = [tryOpenMeteo, tryMetNo, tryWttr];
        let lastErr = null;
        for (const fn of providers) {
          try {
            const norm = await fn(city);
            telemetry.lastLatencyMs = norm.latencyMs;
            setCachedForecast(key, norm);
            return norm;
          } catch (err) {
            lastErr = err;
          }
        }
        throw lastErr || new Error('All weather providers failed');
      } finally {
        inFlightForecasts.delete(key);
      }
    })();

    inFlightForecasts.set(key, p);
    return p;
  }

  async function loadCityWeather(city, { force = false } = {}) {
    state.activeCity = stripCity(city);
    state.selectedHour = 0;
    state.expandedDay = null;
    savePrefs();
    renderFavorites();

    const key = coordKey(city.lat, city.lon);
    const cached = getCachedForecast(key);
    const btnRefresh = $('btn-refresh');
    if (force) { omCooldownUntil = 0; safeDel(OM_COOLDOWN_KEY); }

    if (!force && cached && cached.fresh) {
      telemetry.hits += 1;
      telemetry.lastLatencyMs = 0;
      state.weather = cached.data;
      state.lastStatus = 'cache';
      state.lastStatusMeta = { ts: cached.ts };
      renderAll();
      return;
    }

    if (cached && cached.usable) {
      telemetry.hits += 1;
      state.weather = cached.data;
      state.lastStatus = 'cacheUpdating';
      state.lastStatusMeta = { ts: cached.ts };
      renderAll();
    }

    btnRefresh.classList.add('is-spinning');
    try {
      const live = await fetchForecastChain(city);
      if (coordKey(state.activeCity.lat, state.activeCity.lon) !== key) return;
      state.activeCity.tz = live.timezone;
      state.weather = live;
      state.lastStatus = 'live';
      state.lastStatusMeta = { provider: live.provider, ms: live.latencyMs };
      renderAll();
      if (force) showToast(tr().updatedLive(live.provider));
    } catch {
      if (coordKey(state.activeCity.lat, state.activeCity.lon) !== key) return;
      if (cached) {
        state.weather = cached.data;
        state.lastStatus = 'cacheFallback';
        state.lastStatusMeta = { ts: cached.ts };
      } else {
        state.weather = buildDemoWeather(city);
        state.lastStatus = 'demo';
        state.lastStatusMeta = null;
      }
      renderAll();
      if (force) showToast(tr().offlineBackup);
    } finally {
      btnRefresh.classList.remove('is-spinning');
    }

    // Si el cajón de radio está abierto en filtro "local", refrescar emisoras del país
    if (state.radio.drawerOpen && state.radio.filter === 'local') {
      loadRadioFilter('local');
    }
  }

  /* ---------- Buscador de ciudades (100% desacoplado de Open-Meteo forecast cooldown) ---------- */
  let searchTimer = null;
  let searchAbort = null;

  function searchLocal(query) {
    const q = normStr(query);
    return PRESET_CITIES.filter((c) => normStr(`${c.es} ${c.en} ${c.regEs} ${c.regEn}`).includes(q))
      .slice(0, 6)
      .map((c) => ({ ...stripCity(c), tag: tr().quickTag }));
  }

  function mergeUniqueCities(a, b) {
    const out = [], seen = new Set();
    for (const c of [...a, ...b]) {
      const k = coordKey(c.lat, c.lon);
      if (seen.has(k)) continue;
      seen.add(k); out.push(c);
      if (out.length >= 7) break;
    }
    return out;
  }

  async function runCitySearch(query) {
    const q = query.trim();
    if (q.length < 2) return closeSearchDropdown();
    const normKey = `${state.lang}:${q.toLowerCase()}`;
    const localMatches = searchLocal(q);
    if (localMatches.length) {
      state.searchItems = localMatches;
      state.searchActiveIdx = 0;
      renderSearchDropdown(localMatches);
    }

    const hit = memGeo.get(normKey) || store.geo[normKey];
    if (hit && Date.now() - hit.ts < GEO_TTL_MS) {
      telemetry.hits += 1;
      const merged = mergeUniqueCities(hit.items, localMatches);
      state.searchItems = merged;
      state.searchActiveIdx = merged.length ? 0 : -1;
      renderSearchDropdown(merged);
      updateTelemetry();
      return;
    }

    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();
    try {
      telemetry.network += 1;
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=${state.lang}&format=json`;
      const res = await fetch(url, { signal: searchAbort.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const apiItems = (json.results || []).map((r) => ({
        id: `${r.id || coordKey(r.latitude, r.longitude)}`,
        name: r.name,
        region: [r.admin1, r.country].filter(Boolean).join(', '),
        cc: r.country_code || '',
        lat: r.latitude,
        lon: r.longitude,
        tz: r.timezone || 'auto',
        tag: r.country_code || ''
      }));
      const entry = { ts: Date.now(), items: apiItems };
      memGeo.set(normKey, entry);
      store.geo[normKey] = entry;
      persistStorage();

      const merged = mergeUniqueCities(apiItems, localMatches);
      state.searchItems = merged;
      state.searchActiveIdx = merged.length ? 0 : -1;
      merged.length ? renderSearchDropdown(merged) : renderSearchEmpty(tr().noCityFound);
      updateTelemetry();
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!localMatches.length) renderSearchEmpty(tr().searchOffline);
    }
  }

  function renderSearchDropdown(items) {
    const box = $('search-results');
    if (!items.length) return closeSearchDropdown();
    box.innerHTML = items.map((c, idx) => {
      const disp = cityDisplay(c);
      return `<button type="button" class="search-option" role="option" data-idx="${idx}" aria-selected="${idx === state.searchActiveIdx}">
        <div><div class="search-opt-name">${escapeHtml(disp.name)}</div><div class="search-opt-sub">${escapeHtml(disp.region)}</div></div>
        <span class="search-opt-tag">${escapeHtml(c.tag || c.cc || '')}</span>
      </button>`;
    }).join('');
    box.hidden = false;
    $('city-search').setAttribute('aria-expanded', 'true');
  }
  function renderSearchEmpty(msg) {
    const box = $('search-results');
    box.innerHTML = `<div class="search-empty">${escapeHtml(msg)}</div>`;
    box.hidden = false;
    $('city-search').setAttribute('aria-expanded', 'true');
  }
  function closeSearchDropdown() {
    const box = $('search-results');
    box.hidden = true; box.innerHTML = '';
    $('city-search').setAttribute('aria-expanded', 'false');
    state.searchItems = []; state.searchActiveIdx = -1;
  }
  function pickSearchCity(idx) {
    const item = state.searchItems[idx];
    if (!item) return;
    $('city-search').value = '';
    closeSearchDropdown();
    $('city-search').blur();
    loadCityWeather(item);
  }

  /* ---------- Radio integrada (preload="none" + Radio Browser API) ---------- */
  const audioEl = $('radio-audio');
  let radioTimer = null;
  let radioAbort = null;

  function setRadioStatus(status) {
    state.radio.status = status;
    renderRadioBar();
  }

  function renderRadioBar() {
    const t = tr();
    const st = state.radio.current;
    const isPlaying = state.radio.status === 'playing' || state.radio.status === 'connecting';
    const statusMap = {
      ready: t.radioReady,
      connecting: t.radioConnecting,
      playing: t.radioPlaying,
      paused: t.radioPaused,
      error: t.radioError
    };
    const dot = $('radio-dot');
    dot.className = 'status-dot';
    if (state.radio.status === 'playing') dot.classList.add('is-live');
    else if (state.radio.status === 'connecting') dot.classList.add('is-demo');
    else if (state.radio.status === 'error') dot.classList.add('is-error');

    $('radio-station-name').textContent = st?.name || '—';
    $('radio-station-meta').textContent = `${st?.cc ? st.cc + ' · ' : ''}${st?.genre ? st.genre + ' · ' : ''}${statusMap[state.radio.status] || ''}`;

    const playBtn = $('radio-play');
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.title = isPlaying ? t.radioPause : t.radioPlay;
    playBtn.setAttribute('aria-label', playBtn.title);
    playBtn.classList.toggle('is-loading', state.radio.status === 'connecting');

    $('radio-play-icon').innerHTML = state.radio.status === 'connecting'
      ? '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="28 18"/>'
      : (state.radio.status === 'playing'
        ? '<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>'
        : '<path d="M8 5.5v13l11-6.5z"/>');

    $('radio-vol-icon').innerHTML = state.radio.muted || state.radio.volume === 0
      ? '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>'
      : '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9 9 0 0 1 0 13"/>';
  }

  function playStation(station) {
    if (!station?.url) return;
    state.radio.current = station;
    savePrefs();
    audioEl.volume = state.radio.muted ? 0 : state.radio.volume;
    audioEl.src = station.url;
    setRadioStatus('connecting');
    const playPromise = audioEl.play();
    if (playPromise?.catch) {
      playPromise.catch(() => {
        setRadioStatus('error');
        showToast(`${tr().radioError} ${tr().radioNoStreamHint}`);
      });
    }
    renderRadioList();
  }

  function toggleRadioPlay() {
    if (state.radio.status === 'playing' || state.radio.status === 'connecting') {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load(); // Libera la conexión HTTP inmediatamente para ahorrar datos
      setRadioStatus('paused');
    } else {
      playStation(state.radio.current);
    }
  }

  function stepStation(delta) {
    const pool = state.radio.list.length ? state.radio.list : PRESET_STATIONS;
    const idx = pool.findIndex((s) => s.url === state.radio.current?.url);
    const next = pool[(idx + delta + pool.length) % pool.length];
    if (state.radio.status === 'playing' || state.radio.status === 'connecting') {
      playStation(next);
    } else {
      state.radio.current = next;
      savePrefs();
      setRadioStatus('ready');
      renderRadioList();
    }
  }

  function isRadioFav(st) {
    return state.radio.favs.some((f) => f.url === st.url);
  }

  function renderRadioList() {
    const box = $('radio-list');
    const t = tr();
    const list = state.radio.list;
    if (!list.length) {
      box.innerHTML = `<div class="radio-empty">${escapeHtml(state.radio.filter === 'favs' ? t.radioNoFavs : t.radioNoResults)}</div>`;
      return;
    }
    box.innerHTML = list.map((st, idx) => {
      const playing = state.radio.current?.url === st.url;
      const fav = isRadioFav(st);
      return `<div class="station-item ${playing ? 'is-playing' : ''}" role="listitem">
        <button type="button" class="station-pick" data-sidx="${idx}">
          <span class="station-pick-name">${escapeHtml(st.name)}</span>
          <span class="station-pick-meta">${escapeHtml([st.cc, st.genre].filter(Boolean).join(' · '))}</span>
        </button>
        <button type="button" class="station-star" data-fidx="${idx}" aria-pressed="${fav}" title="${escapeHtml(fav ? t.radioFavRem : t.radioFavAdd)}" aria-label="${escapeHtml(fav ? t.radioFavRem : t.radioFavAdd)}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true">
            <path d="m12 17.27-5.18 3.04 1.38-5.9-4.58-3.97 6.04-.52L12 4.3l2.34 5.62 6.04.52-4.58 3.97 1.38 5.9L12 17.27Z"/>
          </svg>
        </button>
      </div>`;
    }).join('');
  }

  function normalizeRadioItems(rows) {
    return (rows || [])
      .filter((r) => r.url_resolved && String(r.url_resolved).startsWith('https://'))
      .map((r) => ({
        id: r.stationuuid || r.url_resolved,
        name: String(r.name || 'Radio').trim().slice(0, 64),
        cc: r.countrycode || '',
        genre: (r.tags || '').split(',').filter(Boolean).slice(0, 2).join(' / ') || 'Live',
        url: r.url_resolved
      }));
  }

  async function fetchRadioBrowser(queryPath, cacheKey) {
    const hit = memRadio.get(cacheKey) || store.radio[cacheKey];
    if (hit && Date.now() - hit.ts < RADIO_TTL_MS) {
      telemetry.hits += 1;
      updateTelemetry();
      return hit.items;
    }
    if (radioAbort) radioAbort.abort();
    radioAbort = new AbortController();
    telemetry.network += 1;
    const res = await fetch(`https://de1.api.radio-browser.info/json/stations/${queryPath}`, { signal: radioAbort.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = normalizeRadioItems(await res.json());
    const entry = { ts: Date.now(), items };
    memRadio.set(cacheKey, entry);
    store.radio[cacheKey] = entry;
    persistStorage();
    updateTelemetry();
    return items;
  }

  async function loadRadioFilter(filter) {
    state.radio.filter = filter;
    document.querySelectorAll('.radio-chip').forEach((c) => {
      c.classList.toggle('is-active', c.dataset.filter === filter);
    });

    if (filter === 'featured') {
      state.radio.list = [...PRESET_STATIONS];
      renderRadioList();
      return;
    }
    if (filter === 'favs') {
      state.radio.list = [...state.radio.favs];
      renderRadioList();
      return;
    }

    const localMatch = PRESET_STATIONS.filter((s) => filter === 'local'
      ? s.cc === (cityDisplay(state.activeCity).cc || state.activeCity.cc)
      : s.tags.includes(filter));
    state.radio.list = localMatch;
    renderRadioList();

    try {
      const cc = cityDisplay(state.activeCity).cc || state.activeCity.cc || 'ES';
      const path = filter === 'local'
        ? `search?limit=12&hidebroken=true&order=clickcount&reverse=true&is_https=true&codec=MP3&countrycode=${encodeURIComponent(cc)}`
        : `search?limit=12&hidebroken=true&order=clickcount&reverse=true&is_https=true&codec=MP3&tag=${encodeURIComponent(filter)}`;
      const remote = await fetchRadioBrowser(path, `f:${filter}:${filter === 'local' ? cc : ''}`);
      if (state.radio.filter !== filter) return;
      const seen = new Set(localMatch.map((s) => s.url));
      state.radio.list = [...localMatch, ...remote.filter((r) => !seen.has(r.url))].slice(0, 12);
      renderRadioList();
    } catch {
      // Mantener las emisoras locales/preset ya mostradas
    }
  }

  async function runRadioSearch(q) {
    const query = q.trim();
    if (query.length < 2) {
      loadRadioFilter(state.radio.filter);
      return;
    }
    $('radio-list').innerHTML = `<div class="radio-empty">${escapeHtml(tr().radioLoading)}</div>`;
    try {
      const path = `search?limit=12&hidebroken=true&order=clickcount&reverse=true&is_https=true&codec=MP3&name=${encodeURIComponent(query)}`;
      const items = await fetchRadioBrowser(path, `q:${query.toLowerCase()}`);
      state.radio.list = items;
      renderRadioList();
    } catch (err) {
      if (err.name === 'AbortError') return;
      const local = PRESET_STATIONS.filter((s) => normStr(`${s.name} ${s.genre} ${s.cc}`).includes(normStr(query)));
      state.radio.list = local;
      renderRadioList();
    }
  }

  /* ---------- Consejo práctico local ---------- */
  function buildAdvice(w) {
    const t = tr();
    const cur = w.current;
    const next12 = w.hourly.slice(0, 12);
    const rainyHour = next12.find((h) => h.precipProb >= 55);
    const maxUv = w.daily[0]?.uvMax ?? cur.uv;
    const minT = w.daily[0]?.min ?? cur.temp;
    const maxT = w.daily[0]?.max ?? cur.temp;

    if (cur.code >= 95) return t.adviceStorm;
    if (rainyHour) {
      const endRain = [...next12].reverse().find((h) => h.precipProb >= 50);
      const win = endRain && endRain.time !== rainyHour.time
        ? t.adviceWinRange(rainyHour.time, endRain.time)
        : t.adviceWinAt(rainyHour.time);
      return t.adviceRain(rainyHour.precipProb, win);
    }
    if (cur.wind >= 35 || cur.gusts >= 50) return t.adviceWind(toDisplaySpeed(cur.gusts));
    if (maxUv >= 7 && cur.isDay) return t.adviceUv(round(maxUv));
    if (maxT - minT >= 11) {
      const diff = state.unit === 'F' ? round(((maxT - minT) * 9) / 5) : round(maxT - minT);
      return t.adviceSwing(diff, toDisplayTemp(minT), toDisplayTemp(maxT));
    }
    if (cur.temp <= 6) return t.adviceCold;
    if (cur.temp >= 30) return t.adviceHot;
    return t.adviceCalm;
  }

  /* ---------- Noticias en vivo (carga diferida, 0 miniaturas, caché 20 min) ---------- */
  function safeArticleUrl(u) {
    try {
      const parsed = new URL(String(u));
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : '';
    } catch { return ''; }
  }

  function mapOkSurfSection(cat) {
    return { world: 'World', tech: 'Technology', science: 'Science', sports: 'Sports', business: 'Business' }[cat] || 'World';
  }

  let okSurfInFlight = null;
  async function fetchOkSurfBundle(force = false) {
    const ck = 'oksurf:bundle';
    const hit = memNews.get(ck) || store.news[ck];
    if (!force && hit && Date.now() - hit.ts < NEWS_TTL_MS) {
      telemetry.hits += 1;
      return { sections: hit.sections, ts: hit.ts, cached: true };
    }
    if (okSurfInFlight) return okSurfInFlight;
    okSurfInFlight = (async () => {
      try {
        const json = await fetchJson('https://ok.surf/api/v1/cors/news-feed', 6500);
        // Solo guardar top 8 por categoría para mantener localStorage liviano (~6 KB)
        const sections = {};
        for (const cat of ['world', 'tech', 'science', 'sports', 'business']) {
          const arr = Array.isArray(json[mapOkSurfSection(cat)]) ? json[mapOkSurfSection(cat)] : [];
          sections[cat] = arr.slice(0, 8).map((it) => ({
            title: String(it.title || '').trim(),
            source: String(it.source || 'News').trim(),
            url: safeArticleUrl(it.link),
            time: ''
          })).filter((it) => it.title && it.url);
        }
        const entry = { ts: Date.now(), sections };
        memNews.set(ck, entry);
        store.news[ck] = entry;
        persistStorage();
        return { sections, ts: entry.ts, cached: false };
      } finally {
        okSurfInFlight = null;
      }
    })();
    return okSurfInFlight;
  }

  async function fetchBbcMundoWorld(force = false) {
    const ck = 'bbcmundo:world';
    const hit = memNews.get(ck) || store.news[ck];
    if (!force && hit && Date.now() - hit.ts < NEWS_TTL_MS) {
      telemetry.hits += 1;
      return { items: hit.items, ts: hit.ts, cached: true };
    }
    const rss = encodeURIComponent('https://feeds.bbci.co.uk/mundo/rss.xml');
    const json = await fetchJson(`https://api.rss2json.com/v1/api.json?rss_url=${rss}`, 5000);
    if (json.status !== 'ok' || !Array.isArray(json.items) || !json.items.length) {
      throw new Error('RSS unavailable');
    }
    const items = json.items.slice(0, 8).map((it) => ({
      title: String(it.title || '').trim(),
      source: 'BBC Mundo',
      url: safeArticleUrl(it.link),
      time: it.pubDate ? formatRelativeTime(new Date(it.pubDate.replace(' ', 'T') + 'Z').getTime()) : ''
    })).filter((it) => it.title && it.url);
    const entry = { ts: Date.now(), items };
    memNews.set(ck, entry);
    store.news[ck] = entry;
    persistStorage();
    return { items, ts: entry.ts, cached: false };
  }

  async function fetchHnTech() {
    const json = await fetchJson('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=8', 5000);
    return (json.hits || []).map((h) => ({
      title: String(h.title || '').trim(),
      source: 'Hacker News',
      url: safeArticleUrl(h.url || `https://news.ycombinator.com/item?id=${h.objectID}`),
      time: h.created_at ? formatRelativeTime(new Date(h.created_at).getTime()) : ''
    })).filter((it) => it.title && it.url);
  }

  async function fetchSpaceScience() {
    const json = await fetchJson('https://api.spaceflightnewsapi.net/v4/articles/?limit=8', 5000);
    return (json.results || []).map((a) => ({
      title: String(a.title || '').trim(),
      source: String(a.news_site || 'Science').trim(),
      url: safeArticleUrl(a.url),
      time: a.published_at ? formatRelativeTime(new Date(a.published_at).getTime()) : ''
    })).filter((it) => it.title && it.url);
  }

  function renderNews() {
    const t = tr();
    const n = state.news;
    const statusEl = $('news-status');
    const listEl = $('news-list');
    document.querySelectorAll('#news-filters .radio-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.ncat === n.category);
    });

    if (n.status === 'loading') statusEl.textContent = t.newsLoading;
    else if (n.status === 'cache') statusEl.textContent = t.newsCache(formatRelativeTime(n.ts), n.source);
    else if (n.status === 'live') statusEl.textContent = n.isEnglishFallback ? t.newsLiveEn(n.source) : t.newsLive(n.source);
    else statusEl.textContent = t.newsOffline;

    if (!n.items.length) {
      listEl.innerHTML = `<div class="news-empty">${escapeHtml(n.status === 'loading' ? t.newsLoading : t.newsEmpty)}</div>`;
      return;
    }

    listEl.innerHTML = n.items.map((it) => `
      <a class="news-item" href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" role="listitem">
        <div class="news-item-body">
          <p class="news-item-title">${escapeHtml(it.title)}</p>
          <p class="news-item-meta">
            <span>${escapeHtml(it.source)}</span>
            ${it.time ? `<span>· ${escapeHtml(it.time)}</span>` : ''}
          </p>
        </div>
        <svg class="news-item-ext" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 17 17 7M7 7h10v10" />
        </svg>
      </a>
    `).join('');
  }

  async function loadNews(category = state.news.category, { force = false } = {}) {
    state.news.category = category;
    state.news.status = 'loading';
    renderNews();
    const btn = $('news-refresh');
    btn?.classList.add('is-spinning');

    try {
      // En ES e inicio en "world", intentar primero BBC Mundo en español
      if (state.lang === 'es' && category === 'world') {
        try {
          const bbc = await fetchBbcMundoWorld(force);
          if (state.news.category !== category) return;
          state.news.items = bbc.items;
          state.news.source = 'BBC Mundo';
          state.news.isEnglishFallback = false;
          state.news.ts = bbc.ts;
          state.news.status = bbc.cached ? 'cache' : 'live';
          renderNews();
          updateTelemetry();
          return;
        } catch {
          // Seguir a respaldo multi-categoría
        }
      }

      // Fuente principal rápida: ok.surf (1 sola petición para las 5 categorías)
      try {
        const bundle = await fetchOkSurfBundle(force);
        const items = bundle.sections[category] || [];
        if (items.length) {
          if (state.news.category !== category) return;
          state.news.items = items;
          state.news.source = 'ok.surf';
          state.news.isEnglishFallback = state.lang === 'es';
          state.news.ts = bundle.ts;
          state.news.status = bundle.cached ? 'cache' : 'live';
          renderNews();
          updateTelemetry();
          return;
        }
      } catch {
        // Respaldos secundarios por categoría
      }

      if (category === 'tech') {
        const items = await fetchHnTech();
        state.news.items = items;
        state.news.source = 'Hacker News';
        state.news.isEnglishFallback = state.lang === 'es';
        state.news.ts = Date.now();
        state.news.status = 'live';
      } else {
        const items = await fetchSpaceScience();
        state.news.items = items;
        state.news.source = 'Spaceflight News';
        state.news.isEnglishFallback = state.lang === 'es';
        state.news.ts = Date.now();
        state.news.status = 'live';
      }
      renderNews();
      updateTelemetry();
    } catch {
      state.news.status = 'offline';
      state.news.items = [];
      renderNews();
    } finally {
      btn?.classList.remove('is-spinning');
    }
  }

  /* ---------- Renderizado i18n completo ---------- */
  function applyStaticLabels() {
    const t = tr();
    document.documentElement.lang = state.lang;
    document.title = t.title;
    $('skip-link').textContent = t.skip;
    $('search-label').textContent = t.searchLabel;
    $('city-search').placeholder = t.searchPlaceholder;
    $('toolbar').setAttribute('aria-label', t.ariaToolbar);
    $('unit-group').setAttribute('aria-label', t.ariaUnits);
    $('lang-group').setAttribute('aria-label', t.ariaLang);
    $('metric-tablist').setAttribute('aria-label', t.ariaMetric);
    $('radio-volume').setAttribute('aria-label', t.ariaVolume);
    $('radio-filters').setAttribute('aria-label', t.ariaRadioFilters);
    $('hourly-canvas').setAttribute('aria-label', t.ariaChart);
    $('hourly-strip').setAttribute('aria-label', t.ariaHourlyStrip);
    $('solar-svg').setAttribute('aria-label', t.ariaSolar);
    $('btn-locate').title = t.locateTitle;
    $('btn-locate').setAttribute('aria-label', t.locateTitle);
    $('btn-refresh').title = t.refreshTitle;
    $('btn-refresh').setAttribute('aria-label', t.refreshTitle);
    $('btn-theme').title = t.themeTitle;
    $('btn-theme').setAttribute('aria-label', t.themeTitle);
    $('favorites-nav').setAttribute('aria-label', t.favoritesAria);

    $('lbl-humidity').textContent = t.humidity;
    $('lbl-wind').textContent = t.wind;
    $('lbl-uv').textContent = t.uvIndex;
    $('lbl-pressure').textContent = t.pressure;

    $('hourly-title').textContent = t.hourlyTitle;
    $('metric-temp').textContent = t.metricTemp;
    $('metric-rain').textContent = t.metricRain;
    $('metric-wind').textContent = t.metricWind;

    $('daily-title').textContent = t.dailyTitle;
    $('daily-sub').textContent = t.dailySub;
    $('details-title').textContent = t.detailsTitle;
    $('lbl-sunrise').textContent = t.sunrise;
    $('lbl-daylight').textContent = t.daylight;
    $('lbl-sunset').textContent = t.sunset;
    $('lbl-dew').textContent = t.dewPoint;
    $('lbl-gusts').textContent = t.gusts;
    $('lbl-clouds').textContent = t.clouds;
    $('lbl-visibility').textContent = t.visibility;
    $('lbl-precip').textContent = t.precipToday;
    $('lbl-wind-dir').textContent = t.windDir;

    $('lbl-tel-entries').textContent = t.telEntries;
    $('lbl-tel-hits').textContent = t.telHits;
    $('lbl-tel-network').textContent = t.telNetwork;
    $('lbl-tel-size').textContent = t.telSize;
    $('lbl-tel-strategy').textContent = t.telStrategy;
    $('lbl-tel-source').textContent = t.telSource;
    $('btn-clear-cache').textContent = t.clearCache;
    $('tel-note').innerHTML = t.telNote;

    // Radio labels
    $('radio-prev').title = t.radioPrev;
    $('radio-prev').setAttribute('aria-label', t.radioPrev);
    $('radio-next').title = t.radioNext;
    $('radio-next').setAttribute('aria-label', t.radioNext);
    $('radio-mute').title = t.radioMute;
    $('radio-mute').setAttribute('aria-label', t.radioMute);
    $('radio-btn-label').textContent = t.radioStations;
    $('radio-search').placeholder = t.radioSearchPh;
    $('rf-featured').textContent = t.rfFeatured;
    $('rf-local').textContent = t.rfLocal;
    $('rf-chill').textContent = t.rfChill;
    $('rf-news').textContent = t.rfNews;
    $('rf-pop').textContent = t.rfPop;
    $('rf-favs').textContent = t.rfFavs;

    // News labels
    $('news-title').textContent = t.newsTitle;
    $('news-filters').setAttribute('aria-label', t.ariaNewsFilters);
    $('news-refresh').title = t.newsRefresh;
    $('news-refresh').setAttribute('aria-label', t.newsRefresh);
    $('nf-world').textContent = t.ncWorld;
    $('nf-tech').textContent = t.ncTech;
    $('nf-science').textContent = t.ncScience;
    $('nf-sports').textContent = t.ncSports;
    $('nf-business').textContent = t.ncBusiness;

    $('lang-es').classList.toggle('is-active', state.lang === 'es');
    $('lang-en').classList.toggle('is-active', state.lang === 'en');
    $('lang-es').setAttribute('aria-pressed', String(state.lang === 'es'));
    $('lang-en').setAttribute('aria-pressed', String(state.lang === 'en'));
  }

  function statusText() {
    const t = tr();
    const m = state.lastStatusMeta || {};
    if (state.lastStatus === 'live') return t.statusLive(m.provider || 'Live', m.ms ?? 0);
    if (state.lastStatus === 'cache') return t.statusCache(formatRelativeTime(m.ts));
    if (state.lastStatus === 'cacheUpdating') return t.statusCacheUpdating(formatRelativeTime(m.ts));
    if (state.lastStatus === 'cacheFallback') return t.statusCacheFallback(formatRelativeTime(m.ts));
    if (state.lastStatus === 'demo') return t.statusDemo;
    return t.starting;
  }

  function renderStatus() {
    const dot = $('status-dot');
    dot.className = 'status-dot';
    if (state.lastStatus === 'live') dot.classList.add('is-live');
    else if (state.lastStatus.startsWith('cache')) dot.classList.add('is-cache');
    else if (state.lastStatus === 'demo') dot.classList.add('is-demo');
    $('status-text').textContent = statusText();
  }

  function isFavorite(city) {
    const k = coordKey(city.lat, city.lon);
    return state.favorites.some((f) => coordKey(f.lat, f.lon) === k);
  }
  function updatePinButton() {
    const pinned = isFavorite(state.activeCity);
    const btn = $('btn-pin');
    btn.setAttribute('aria-pressed', String(pinned));
    btn.title = pinned ? tr().pinRemove : tr().pinAdd;
    btn.setAttribute('aria-label', btn.title);
  }
  function renderFavorites() {
    const activeKey = coordKey(state.activeCity.lat, state.activeCity.lon);
    $('favorites-list').innerHTML = state.favorites.map((city) => {
      const k = coordKey(city.lat, city.lon);
      const isAct = k === activeKey;
      const cached = getCachedForecast(k);
      const tempText = cached ? `${toDisplayTemp(cached.data.current.temp)}°` : '';
      return `<button type="button" class="fav-chip ${isAct ? 'is-active' : ''}" data-key="${escapeHtml(k)}" aria-pressed="${isAct}">
        <span>${escapeHtml(cityDisplay(city).name)}</span>
        ${tempText ? `<span class="fav-chip-temp">${tempText}</span>` : ''}
      </button>`;
    }).join('');
    updatePinButton();
  }

  function renderHero() {
    const w = state.weather, cur = w.current, wmo = getWmo(cur.code);
    const disp = cityDisplay(state.activeCity);
    const local = getLocalParts(w.timezone || state.activeCity.tz);
    document.body.dataset.condition = cur.isDay
      ? (wmo.cond === 'clear' ? 'clear-day' : wmo.cond)
      : (wmo.cond === 'clear' || wmo.cond === 'cloud' ? 'night' : wmo.cond);

    $('city-name').textContent = disp.name;
    $('city-meta').textContent = `${disp.region ? disp.region + ' · ' : ''}${local.date}, ${local.time}`;
    $('hero-icon').innerHTML = weatherSvg(cur.code, cur.isDay);
    $('current-temp').textContent = toDisplayTemp(cur.temp);
    $('current-unit').textContent = `°${state.unit}`;
    $('condition-label').textContent = wmo.label;
    const today = w.daily[0];
    $('feels-range').textContent = `${tr().feels} ${toDisplayTemp(cur.apparent)}° · ${tr().high} ${toDisplayTemp(today.max)}° / ${tr().low} ${toDisplayTemp(today.min)}°`;
    $('advice-line').textContent = buildAdvice(w);
    $('stat-humidity').textContent = `${round(cur.humidity)}%`;
    $('stat-wind').textContent = toDisplaySpeed(cur.wind);
    $('stat-uv').textContent = uvLabel(cur.uv);
    $('stat-pressure').textContent = `${round(cur.pressure)} hPa`;
    renderStatus();
    updatePinButton();
  }

  function renderDetails() {
    const w = state.weather, cur = w.current, today = w.daily[0];
    const local = getLocalParts(w.timezone || state.activeCity.tz);
    $('sunrise-time').textContent = today.sunrise;
    $('sunset-time').textContent = today.sunset;
    const rMin = parseMinutes(today.sunrise), sMin = parseMinutes(today.sunset);
    const dur = Math.max(0, sMin - rMin);
    $('daylight-duration').textContent = `${Math.floor(dur / 60)} h ${dur % 60} min`;
    const nowMin = parseMinutes(local.time);
    renderSolarArc(Math.max(0, Math.min(1, (nowMin - rMin) / Math.max(1, dur))), nowMin >= rMin && nowMin <= sMin);
    $('detail-dew').textContent = `${toDisplayTemp(cur.dewPoint)}°${state.unit}`;
    $('detail-gusts').textContent = toDisplaySpeed(cur.gusts);
    $('detail-clouds').textContent = `${round(cur.clouds)}%`;
    $('detail-visibility').textContent = `${cur.visibility} km`;
    $('detail-precip').textContent = toDisplayPrecip(today.precipSum);
    $('detail-wind-dir').textContent = windCompass(cur.windDir);
  }

  function renderSolarArc(progress, isDay) {
    const cs = getComputedStyle(document.documentElement);
    const trackCol = cs.getPropertyValue('--border-strong').trim() || '#94a3b8';
    const arcCol = cs.getPropertyValue('--series-temp').trim() || '#f59e0b';
    const softCol = cs.getPropertyValue('--text-soft').trim() || '#64748b';
    const cx = 140, cy = 84, rx = 114, ry = 66;
    const angle = Math.PI * (1 - progress);
    const sx = cx + rx * Math.cos(angle), sy = cy - ry * Math.sin(angle);
    $('solar-svg').innerHTML = `
      <line x1="14" y1="${cy}" x2="266" y2="${cy}" stroke="${trackCol}" stroke-width="1" stroke-dasharray="4 4"/>
      <path d="M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 1 ${cx + rx} ${cy}" fill="none" stroke="${trackCol}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
      ${isDay ? `<path d="M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)}" fill="none" stroke="${arcCol}" stroke-width="3" stroke-linecap="round"/>` : ''}
      ${isDay ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="7" fill="${arcCol}" stroke="#ffffff" stroke-width="2"/>` : `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${softCol}"/>`}
    `;
  }

  function hourDisplayLabel(h) {
    return h.label === '__NOW__' ? tr().now : h.label;
  }

  function renderHourlyStrip() {
    $('hourly-strip').innerHTML = state.weather.hourly.filter((_, idx) => idx % 2 === 0).map((h, i) => {
      const realIdx = i * 2;
      const isSel = realIdx === state.selectedHour;
      return `<button type="button" class="hour-cell ${isSel ? 'is-selected' : ''}" data-hour="${realIdx}" role="listitem">
        <span>${escapeHtml(hourDisplayLabel(h))}</span>
        ${weatherSvg(h.code, h.isDay)}
        <span class="hour-temp tabular">${toDisplayTemp(h.temp)}°</span>
        <span class="hour-rain tabular">${h.precipProb >= 15 ? `${round(h.precipProb)}%` : ''}</span>
      </button>`;
    }).join('');
  }

  function updateHourlyReadout(idx) {
    const h = state.weather.hourly[idx];
    if (!h) return;
    $('hourly-readout').textContent = `${hourDisplayLabel(h)} · ${toDisplayTemp(h.temp)}°${state.unit} · ${getWmo(h.code).label} · ${tr().metricRain} ${round(h.precipProb)}% · ${tr().metricWind} ${toDisplaySpeed(h.wind)}`;
  }

  function hexAlpha(color, alpha) {
    if (color.startsWith('hsl(')) return color.replace('hsl(', 'hsla(').replace(')', `, ${alpha})`);
    if (color.startsWith('#') && color.length === 7) {
      return `rgba(${parseInt(color.slice(1,3),16)}, ${parseInt(color.slice(3,5),16)}, ${parseInt(color.slice(5,7),16)}, ${alpha})`;
    }
    return `rgba(59, 130, 246, ${alpha})`;
  }
  function roundRect(ctx, x, y, w, h, r) {
    if (h <= 0) return;
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawHourlyChart() {
    const canvas = $('hourly-canvas');
    if (!canvas || !state.weather) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(260, Math.floor(rect.width));
    const height = 190;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr; canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cs = getComputedStyle(document.documentElement);
    const textMuted = cs.getPropertyValue('--text-muted').trim() || '#64748b';
    const textMain = cs.getPropertyValue('--text').trim() || '#0f172a';
    const borderCol = cs.getPropertyValue('--border').trim() || 'rgba(148,163,184,0.25)';
    const surfaceBg = cs.getPropertyValue('--surface-strong').trim() || '#ffffff';
    const metric = state.chartMetric;
    const accent = cs.getPropertyValue(metric === 'rain' ? '--series-rain' : (metric === 'wind' ? '--series-wind' : '--series-temp')).trim() || '#f97316';

    const hours = state.weather.hourly;
    const values = hours.map((h) => metric === 'rain' ? h.precipProb : (metric === 'wind' ? (state.unit === 'F' ? +(h.wind * 0.621371).toFixed(1) : h.wind) : (state.unit === 'F' ? (h.temp * 9) / 5 + 32 : h.temp)));
    const pad = { top: 30, right: 18, bottom: 30, left: 18 };
    const plotW = width - pad.left - pad.right, plotH = height - pad.top - pad.bottom;

    let minV = metric === 'rain' ? 0 : Math.min(...values);
    let maxV = metric === 'rain' ? 100 : Math.max(...values);
    if (metric !== 'rain') {
      const span = Math.max(2, maxV - minV);
      minV -= span * 0.18; maxV += span * 0.2;
    }
    const xAt = (i) => pad.left + (i / Math.max(1, hours.length - 1)) * plotW;
    const yAt = (v) => pad.top + plotH - ((v - minV) / Math.max(0.001, maxV - minV)) * plotH;

    ctx.strokeStyle = borderCol; ctx.lineWidth = 1;
    for (let g = 0; g <= 2; g++) {
      const gy = pad.top + (g / 2) * plotH;
      ctx.beginPath(); ctx.moveTo(pad.left, gy); ctx.lineTo(width - pad.right, gy); ctx.stroke();
    }
    if (metric === 'rain') {
      const barW = Math.max(4, Math.min(14, plotW / hours.length - 4));
      hours.forEach((_, i) => {
        const barH = Math.max(values[i] > 0 ? 3 : 0, (values[i] / 100) * plotH);
        ctx.fillStyle = accent;
        ctx.globalAlpha = i === state.selectedHour ? 0.95 : 0.45;
        roundRect(ctx, xAt(i) - barW / 2, pad.top + plotH - barH, barW, barH, 3);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    } else {
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, hexAlpha(accent, 0.22));
      grad.addColorStop(1, hexAlpha(accent, 0.01));
      ctx.beginPath(); ctx.moveTo(xAt(0), pad.top + plotH);
      values.forEach((v, i) => {
        const px = xAt(i), py = yAt(v);
        if (i === 0) ctx.lineTo(px, py);
        else { const cx = (xAt(i - 1) + px) / 2; ctx.bezierCurveTo(cx, yAt(values[i - 1]), cx, py, px, py); }
      });
      ctx.lineTo(xAt(values.length - 1), pad.top + plotH); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();

      ctx.beginPath();
      values.forEach((v, i) => {
        const px = xAt(i), py = yAt(v);
        if (i === 0) ctx.lineTo(px, py);
        else { const cx = (xAt(i - 1) + px) / 2; ctx.bezierCurveTo(cx, yAt(values[i - 1]), cx, py, px, py); }
      });
      ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.stroke();
    }

    const sel = Math.max(0, Math.min(hours.length - 1, state.selectedHour));
    const sx = xAt(sel), sy = yAt(values[sel]);
    ctx.strokeStyle = borderCol; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx, pad.top); ctx.lineTo(sx, pad.top + plotH); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(sx, sy, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = surfaceBg; ctx.lineWidth = 2; ctx.stroke();

    const unitSuffix = metric === 'rain' ? '%' : (metric === 'wind' ? (state.unit === 'F' ? ' mph' : ' km/h') : '°');
    const lbl = `${round(values[sel])}${unitSuffix}`;
    const labelY = Math.max(15, sy - 14);
    ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = sel > hours.length - 4 ? 'right' : (sel < 3 ? 'left' : 'center');
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = surfaceBg;
    ctx.strokeText(lbl, sx, labelY);
    ctx.fillStyle = textMain;
    ctx.fillText(lbl, sx, labelY);

    const step = width < 460 ? 6 : 4;
    ctx.font = '500 12px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = textMuted;
    hours.forEach((h, i) => {
      if (i % step === 0 || i === hours.length - 1) {
        if (i !== hours.length - 1 && hours.length - 1 - i < step / 2) return;
        ctx.textAlign = i === 0 ? 'left' : (i === hours.length - 1 ? 'right' : 'center');
        ctx.fillText(hourDisplayLabel(h), xAt(i), height - 8);
      }
    });
  }

  function renderDaily() {
    const t = tr();
    const days = state.weather.daily;
    const weekMin = Math.min(...days.map((d) => d.min));
    const weekMax = Math.max(...days.map((d) => d.max));
    const span = Math.max(1, weekMax - weekMin);
    $('daily-list').innerHTML = days.map((d, idx) => {
      const leftPct = ((d.min - weekMin) / span) * 100;
      const widthPct = Math.max(8, ((d.max - d.min) / span) * 100);
      const isOpen = state.expandedDay === idx;
      const wmo = getWmo(d.code);
      return `<div class="daily-item" role="listitem">
        <button type="button" class="daily-trigger" data-day="${idx}" aria-expanded="${isOpen}" aria-controls="day-panel-${idx}">
          <span class="day-label">${escapeHtml(formatDayName(d.date, idx))}</span>
          <span class="day-icon" title="${escapeHtml(wmo.label)}">${weatherSvg(d.code, true)}</span>
          <span class="day-rain tabular">${d.precipProb >= 10 ? `${round(d.precipProb)}%` : ''}</span>
          <span class="range-bar-wrap">
            <span class="range-num tabular">${toDisplayTemp(d.min)}°</span>
            <span class="range-track"><span class="range-fill" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;"></span></span>
            <span class="range-num is-max tabular">${toDisplayTemp(d.max)}°</span>
          </span>
          <svg class="day-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div id="day-panel-${idx}" class="daily-detail tabular" ${isOpen ? '' : 'hidden'}>
          <div>${t.condition}<strong>${escapeHtml(wmo.label)}</strong></div>
          <div>${t.precip}<strong>${toDisplayPrecip(d.precipSum)}</strong></div>
          <div>${t.windMax}<strong>${toDisplaySpeed(d.windMax)}</strong></div>
          <div>${t.uvMax}<strong>${uvLabel(d.uvMax)}</strong></div>
          <div>${t.sunrise}<strong>${escapeHtml(d.sunrise)}</strong></div>
          <div>${t.sunset}<strong>${escapeHtml(d.sunset)}</strong></div>
        </div>
      </div>`;
    }).join('');
  }

  function updateTelemetry() {
    const t = tr();
    const stats = cacheStats();
    const latStr = telemetry.lastLatencyMs != null ? `${telemetry.lastLatencyMs} ms` : '—';
    $('telemetry-summary').textContent = t.telSummary(stats.entries, telemetry.hits, latStr);
    $('tel-entries').textContent = stats.entries;
    $('tel-hits').textContent = telemetry.hits;
    $('tel-network').textContent = telemetry.network;
    $('tel-size').textContent = `${stats.kb} KB`;
    $('tel-source').textContent = state.lastStatus === 'live'
      ? `${state.weather?.provider || 'Live'}`
      : (state.lastStatus.startsWith('cache') ? t.srcCache : t.srcDemo);
  }

  function renderAll() {
    applyStaticLabels();
    renderRadioBar();
    renderRadioList();
    renderNews();
    if (!state.weather) return;
    renderFavorites();
    renderHero();
    renderDetails();
    renderHourlyStrip();
    updateHourlyReadout(state.selectedHour);
    drawHourlyChart();
    renderDaily();
    updateTelemetry();
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.dataset.theme = theme;
    $('theme-icon').innerHTML = theme === 'dark'
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l1.41 1.41"/>'
      : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>';
    savePrefs();
    if (state.weather) { drawHourlyChart(); renderDetails(); }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
  }

  function setUnit(unit) {
    if (state.unit === unit) return;
    state.unit = unit;
    $('unit-c').classList.toggle('is-active', unit === 'C');
    $('unit-f').classList.toggle('is-active', unit === 'F');
    $('unit-c').setAttribute('aria-pressed', String(unit === 'C'));
    $('unit-f').setAttribute('aria-pressed', String(unit === 'F'));
    savePrefs(); renderAll();
  }

  function setLang(lang) {
    if (state.lang === lang) return;
    state.lang = lang;
    savePrefs(); renderAll();
    loadNews(state.news.category);
  }

  function requestGeolocation() {
    if (!navigator.geolocation) return showToast(tr().geoUnsupported);
    showToast(tr().geoGetting);
    navigator.geolocation.getCurrentPosition(
      (pos) => loadCityWeather({
        id: `gps-${coordKey(pos.coords.latitude, pos.coords.longitude)}`,
        name: tr().myLocation,
        region: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'auto'
      }, { force: true }),
      () => showToast(tr().geoFail),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    );
  }

  /* ---------- Eventos ---------- */
  function bindEvents() {
    const searchInput = $('city-search');
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => runCitySearch(e.target.value), 300);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (!state.searchItems.length) { if (e.key === 'Escape') closeSearchDropdown(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); state.searchActiveIdx = (state.searchActiveIdx + 1) % state.searchItems.length; renderSearchDropdown(state.searchItems); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); state.searchActiveIdx = (state.searchActiveIdx - 1 + state.searchItems.length) % state.searchItems.length; renderSearchDropdown(state.searchItems); }
      else if (e.key === 'Enter') { e.preventDefault(); pickSearchCity(Math.max(0, state.searchActiveIdx)); }
      else if (e.key === 'Escape') closeSearchDropdown();
    });
    $('search-results').addEventListener('click', (e) => {
      const btn = e.target.closest('.search-option');
      if (btn) pickSearchCity(Number(btn.dataset.idx));
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) closeSearchDropdown(); });
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && tag !== 'INPUT') {
        e.preventDefault(); searchInput.focus();
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey && tag !== 'INPUT') {
        loadCityWeather(state.activeCity, { force: true });
      }
    });

    $('btn-locate').addEventListener('click', requestGeolocation);
    $('btn-refresh').addEventListener('click', () => loadCityWeather(state.activeCity, { force: true }));
    $('btn-theme').addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
    $('unit-c').addEventListener('click', () => setUnit('C'));
    $('unit-f').addEventListener('click', () => setUnit('F'));
    $('lang-es').addEventListener('click', () => setLang('es'));
    $('lang-en').addEventListener('click', () => setLang('en'));

    $('btn-pin').addEventListener('click', () => {
      const k = coordKey(state.activeCity.lat, state.activeCity.lon);
      const name = cityDisplay(state.activeCity).name;
      if (isFavorite(state.activeCity)) {
        if (state.favorites.length <= 1) return showToast(tr().keepOneCity);
        state.favorites = state.favorites.filter((f) => coordKey(f.lat, f.lon) !== k);
        showToast(tr().removedFav(name));
      } else {
        if (state.favorites.length >= MAX_FAVORITES) return showToast(tr().maxFavs(MAX_FAVORITES));
        state.favorites.push(stripCity(state.activeCity));
        showToast(tr().addedFav(name));
      }
      savePrefs(); renderFavorites();
    });

    $('favorites-list').addEventListener('click', (e) => {
      const chip = e.target.closest('.fav-chip');
      if (!chip) return;
      const city = state.favorites.find((f) => coordKey(f.lat, f.lon) === chip.dataset.key);
      if (city) loadCityWeather(city);
    });

    // Audio events
    audioEl.addEventListener('playing', () => setRadioStatus('playing'));
    audioEl.addEventListener('waiting', () => { if (!audioEl.paused) setRadioStatus('connecting'); });
    audioEl.addEventListener('error', () => {
      if (audioEl.getAttribute('src')) {
        setRadioStatus('error');
        showToast(`${tr().radioError} ${tr().radioNoStreamHint}`);
      }
    });

    $('radio-play').addEventListener('click', toggleRadioPlay);
    $('radio-prev').addEventListener('click', () => stepStation(-1));
    $('radio-next').addEventListener('click', () => stepStation(1));
    $('radio-mute').addEventListener('click', () => {
      state.radio.muted = !state.radio.muted;
      $('radio-mute').setAttribute('aria-pressed', String(state.radio.muted));
      audioEl.volume = state.radio.muted ? 0 : state.radio.volume;
      renderRadioBar();
    });
    $('radio-volume').value = state.radio.volume;
    $('radio-volume').addEventListener('input', (e) => {
      state.radio.volume = Number(e.target.value);
      state.radio.muted = state.radio.volume === 0;
      audioEl.volume = state.radio.volume;
      savePrefs(); renderRadioBar();
    });
    $('radio-drawer-btn').addEventListener('click', () => {
      state.radio.drawerOpen = !state.radio.drawerOpen;
      $('radio-drawer-btn').setAttribute('aria-expanded', String(state.radio.drawerOpen));
      $('radio-drawer').hidden = !state.radio.drawerOpen;
      if (state.radio.drawerOpen && state.radio.filter === 'local') loadRadioFilter('local');
    });
    $('radio-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('.radio-chip');
      if (btn) { $('radio-search').value = ''; loadRadioFilter(btn.dataset.filter); }
    });
    $('radio-search').addEventListener('input', (e) => {
      clearTimeout(radioTimer);
      radioTimer = setTimeout(() => runRadioSearch(e.target.value), 350);
    });
    $('radio-list').addEventListener('click', (e) => {
      const pick = e.target.closest('.station-pick');
      if (pick) return playStation(state.radio.list[Number(pick.dataset.sidx)]);
      const star = e.target.closest('.station-star');
      if (star) {
        const st = state.radio.list[Number(star.dataset.fidx)];
        if (!st) return;
        if (isRadioFav(st)) state.radio.favs = state.radio.favs.filter((f) => f.url !== st.url);
        else state.radio.favs.push(st);
        savePrefs();
        if (state.radio.filter === 'favs') state.radio.list = [...state.radio.favs];
        renderRadioList();
      }
    });

    // Gráfica horaria
    $('metric-tablist').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.chartMetric = btn.dataset.metric;
      document.querySelectorAll('.seg-btn').forEach((b) => {
        const act = b === btn;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-selected', String(act));
      });
      drawHourlyChart();
    });

    const canvas = $('hourly-canvas');
    const handlePointer = (clientX) => {
      if (!state.weather) return;
      const rect = canvas.getBoundingClientRect();
      const rel = Math.max(0, Math.min(1, (clientX - rect.left - 18) / Math.max(1, rect.width - 36)));
      const idx = Math.round(rel * (state.weather.hourly.length - 1));
      if (idx !== state.selectedHour) {
        state.selectedHour = idx;
        updateHourlyReadout(idx);
        drawHourlyChart();
      }
    };
    canvas.addEventListener('mousemove', (e) => handlePointer(e.clientX));
    canvas.addEventListener('click', (e) => handlePointer(e.clientX));
    canvas.addEventListener('touchstart', (e) => e.touches[0] && handlePointer(e.touches[0].clientX), { passive: true });
    canvas.addEventListener('touchmove', (e) => e.touches[0] && handlePointer(e.touches[0].clientX), { passive: true });

    $('hourly-strip').addEventListener('click', (e) => {
      const cell = e.target.closest('.hour-cell');
      if (!cell) return;
      state.selectedHour = Number(cell.dataset.hour);
      renderHourlyStrip(); updateHourlyReadout(state.selectedHour); drawHourlyChart();
    });

    $('daily-list').addEventListener('click', (e) => {
      const btn = e.target.closest('.daily-trigger');
      if (!btn) return;
      const idx = Number(btn.dataset.day);
      state.expandedDay = state.expandedDay === idx ? null : idx;
      renderDaily();
    });

    $('btn-telemetry').addEventListener('click', () => {
      const btn = $('btn-telemetry'), panel = $('telemetry-panel');
      const next = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(next)); panel.hidden = !next;
    });

    $('news-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('.radio-chip');
      if (btn) loadNews(btn.dataset.ncat);
    });
    $('news-refresh').addEventListener('click', () => loadNews(state.news.category, { force: true }));

    $('btn-clear-cache').addEventListener('click', () => {
      memForecast.clear(); memGeo.clear(); memRadio.clear(); memNews.clear();
      store = { forecast: {}, geo: {}, radio: {}, news: {} };
      omCooldownUntil = 0; safeDel(OM_COOLDOWN_KEY); safeDel(CACHE_KEY);
      telemetry.hits = 0; telemetry.network = 0;
      updateTelemetry(); showToast(tr().cacheCleared);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !state.activeCity) return;
      const cached = getCachedForecast(coordKey(state.activeCity.lat, state.activeCity.lon));
      if (cached && !cached.fresh) loadCityWeather(state.activeCity);
    });

    if ('ResizeObserver' in window) {
      let raf = 0;
      new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => drawHourlyChart()); }).observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', drawHourlyChart);
    }
  }

  /* ---------- Inicio ---------- */
  applyTheme(state.theme);
  $('unit-c').classList.toggle('is-active', state.unit === 'C');
  $('unit-f').classList.toggle('is-active', state.unit === 'F');
  $('unit-c').setAttribute('aria-pressed', String(state.unit === 'C'));
  $('unit-f').setAttribute('aria-pressed', String(state.unit === 'F'));
  applyStaticLabels();
  renderRadioBar();
  renderRadioList();
  renderNews();
  bindEvents();
  loadCityWeather(state.activeCity);
  setTimeout(() => loadNews(state.news.category), 120);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
