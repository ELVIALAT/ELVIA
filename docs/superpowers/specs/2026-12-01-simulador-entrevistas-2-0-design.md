# Simulador de Entrevistas 2.0 — Especificación de Diseño

**Fecha:** 2026-12-01  
**Estado:** Aprobado por usuario  
**Módulo:** `apps/web/src/features/interview/` + `netlify.toml`

---

## 1. Problema y Objetivo
1. **Bloqueo de permisos de micrófono y cámara:** `netlify.toml` enviaba `Permissions-Policy = "camera=(), microphone=(), ..."` y omitía `media-src 'self' blob:` en CSP, impidiendo que Chrome/Edge solicitaran permisos de micrófono/cámara y bloqueando la reproducción `blob:` del audio TTS premium de OpenAI.
2. **Experiencia de simulación más tecnológica y personal:** Evolucionar la sala de entrevista hacia un formato de **videollamada ejecutiva** con:
   - Un **avatar ejecutivo ilustrado SVG** por rol entrevistador con parpadeo natural, ondas de voz y **movimiento de boca sincronizado al audio real** (`Web Audio API` AnalyserNode), sin costo por minuto ni subprocesadores externos nuevos.
   - **Grabación local en video del candidato** (100% en memoria del navegador vía `MediaRecorder`, jamás subida a servidores) para que pueda verse y escucharse en la evaluación final.
   - **Métricas automáticas de entrega oral** en cliente (duración, palabras por minuto y detector de muletillas en español LATAM).

---

## 2. Seguridad, Privacidad y Headers (`netlify.toml`)
- `Permissions-Policy`: cambiar `camera=(), microphone=()` a `camera=(self), microphone=(self)` (solo nuestro origen, bloqueando iframes externos).
- `Content-Security-Policy`: agregar `media-src 'self' blob:` para habilitar audio TTS `blob:` y reproducción local de clips `blob:` de `MediaRecorder`.
- **Cero video/audio biométrico en servidores:** las grabaciones viven únicamente en memoria del navegador (`URL.createObjectURL`), se muestra aviso explícito al usuario (*"Grabación 100% local · nunca sale de tu navegador"*) y todos los blobs/tracks se liberan al reiniciar o desmontar.

---

## 3. Personas de Entrevistador y Voces TTS
`POST /api/interview/tts` ya soporta `{ text, voice }` con las voces permitidas de OpenAI (`nova`, `onyx`, `shimmer`, etc.):
| Rol (`entrevistador`) | Nombre en Sala | Voz TTS | Paleta Avatar |
|---|---|---|---|
| `HR` | Sofía · HR Partner | `nova` | Teal / Emerald |
| `Hiring Manager` | Andrés · Hiring Manager | `onyx` | Navy / Indigo |
| `Headhunter` | Elena · Executive Search | `shimmer` | Slate / Violet |

Degradación automática: si TTS premium falla o está deshabilitado, cae a `speechSynthesis` neuronal y el avatar anima una onda sintética suave mientras `hablando === true`.

---

## 4. Arquitectura de Unidades
1. **`apps/web/src/features/interview/speechMetrics.js`** (+ `speechMetrics.test.js`):
   - `analizarEntregaRespuesta(texto, duracionSeg)`: devuelve `{ palabras, duracionSeg, wpm, estadoRitmo, muletillas: [{ termino, count }], totalMuletillas, consejos }`.
   - `resumirEntregaGlobal(metricasPorPregunta)`: consolida promedios de WPM, duración y top muletillas de toda la sesión.
2. **`apps/web/src/features/interview/useMediaRecorder.js`**:
   - Hook autocontenido para cámara opcional (`camaraActiva`, `streamRef`), permiso explícito, grabación por pregunta (`iniciarGrabacionPregunta()`, `detenerGrabacionPregunta(idx)`), mapa `grabaciones` (`{ [idx]: { url, blob, duracionSeg, tieneVideo, mimeType } }`), descarga local opcional (`.webm`/`.mp4`) y limpieza estricta en `unmount`/`reset`.
3. **`apps/web/src/features/interview/components/AvatarEntrevistador.jsx`**:
   - Avatar ejecutivo ilustrado en SVG por persona (rostro limpio, hombros/blazer, ojos con parpadeo periódico CSS, boca animada según `nivelVoz` `0..1`, anillo y barras de ecualizador reactivas al audio real).
4. **Integración en `useEntrevista.js`, `PasoEntrevista.jsx` y `PasoFeedback.jsx`**:
   - `useEntrevista.js`: pasa `voice` por persona a `/api/interview/tts`, conecta `AudioContext` + `AnalyserNode` para exponer `nivelVoz` (`0..1`) en tiempo real, coordina `useMediaRecorder` + cronómetro por pregunta + `speechMetrics`, y revoca blobs en `reiniciar()` / unmount.
   - `PasoEntrevista.jsx`: stage estilo videollamada (Avatar protagonista + PiP/panel de cámara opcional con toggle ON/OFF y badge de privacidad local + controles de voz/micrófono + transcripción editable).
   - `PasoFeedback.jsx`: nuevo card **"Comunicación y Presencia"** (ritmo WPM promedio, duración promedio, muletillas detectadas y recomendaciones prácticas) + reproductor `<video controls>` / `<audio controls>` inline y botón **Descargar clip** dentro de cada pregunta del `Detalle por pregunta`.

---

## 5. Criterios de Verificación
- Tests unitarios Vitest para `speechMetrics.js` (WPM, rangos, muletillas ES-LATAM, resumen global) y renderizado de `AvatarEntrevistador.jsx`.
- `cd apps/web ; npx vitest run ; npm run build` en verde.
- `cd services/api ; npm run check ; npm test` en verde.
- Verificación en staging tras merge: popup nativo de permisos de micrófono/cámara funcional, avatar con lip-sync reactivo, grabación local reproducible en Feedback y 0 errores CSP/consola.
