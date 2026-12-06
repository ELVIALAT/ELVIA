# ELVIA — Manual Oficial de Identidad Visual y Sistema de Diseño (`DESIGN.md`)

**Versión:** 1.0  
**Ámbito:** Landing pública (`www.elvia.lat`), Portales Corporativos B2B (`/:sector/:slug/*`), Plataforma del Participante y Centro de Control Interno (`/admin`).

---

## 1. Esencia de Marca: "Calma Ejecutiva y Claridad Humana"

**ELVIA** acompaña a personas en un momento decisivo de su trayectoria profesional y a organizaciones que cuidan a su talento con responsabilidad. Nuestra estética no compite con herramientas oscuras para desarrolladores ni con plantillas estridentes de inteligencia artificial: proyecta **luz, dignidad, estructura serena, calidez humana y autoridad institucional**.

### La Firma Gráfica: El Arco Puente (`#00B4B8`)
El arco turquesa que cruza el logotipo de `ELVIA` representa el **puente entre el presente profesional y el siguiente capítulo**. En la interfaz se traduce en líneas guía finas (`1px`–`2px`), estados activos limpios e indicadores de progreso precisos, nunca en manchas difuminadas ni resplandores neón.

### Reglas Estrictas de Denominación
- Escribir siempre **`ELVIA`** (sin símbolo `®` mientras no concluya el registro marcario correspondiente).
- Escribir siempre **`LinkedIn® Pro`** al nombrar el módulo de posicionamiento ejecutivo en LinkedIn.
- **Cero referencias** al nombre histórico `Optima`.

---

## 2. Logotipo Oficial y Archivos Maestros (`/public/LOGOS/`)

Utilizar siempre **archivos vectoriales `.svg`** en interfaz web (prohibido aplicar filtros `brightness-0 invert` sobre `.png` rasterizados):

| Variante | Archivo Canónico | Uso Obligatorio | Tinta Base | Tinta del Arco |
|---|---|---|---|---|
| **Principal (Fondos Luminosos)** | `/LOGOS/ELVIA_logo_fondo_transparente.svg` | Navbars luminosos (`#FAF9F6`, `#F4F8FB`, `#FFFFFF`), cabeceras editoriales, footers claros y documentos PDF sobre papel blanco. | Azul Institucional `#031D48` | Arco `#00B4B8` |
| **Institucional Invertido (Fondos Azul ELVIA)** | `/LOGOS/ELVIA_logo_dark_bg.svg` | Bloques de autoridad en Azul Profundo ELVIA (`#0B1F36`) y cabeceras corporativas oscuras. | Blanco `#FFFFFF` | Arco `#00B4B8` |
| **Isotipo / Favicon** | `/LOGOS/elvia-favicon.svg` (`+ PNGs PWA`) | Pestaña del navegador, manifiesto PWA e iconos de acceso directo móvil. | `#0B1F36` | `#00B4B8` |

- **Zona de respeto:** mínimo `0.5×` la altura de la letra `E` alrededor del logotipo libre de bordes, botones o divisores.
- **Altura mínima en móvil:** `28px` (`h-7`); en escritorio: `32px`–`36px` (`h-8` / `h-9`).

---

## 3. Paleta Cromática Luminosa (Proporción `85 % / 12 % / 3 %`)

Prohibido el uso de negro puro (`#000000`) como fondo de página o tarjeta.

### 3.1 Superficies Luminosas (`85 %` del área visual)
- **`elvia-ivory` (`#FAF9F6`)**: lienzo base predeterminado de la edición *Luz Cálida Editorial* (descansa la vista y aporta calidez tipo papel editorial).
- **`elvia-mist` (`#F4F8FB`)**: lienzo alternativo de la edición *Claridad Ejecutiva B2B* y paneles secundarios limpios.
- **`elvia-paper` (`#FFFFFF`)**: tarjetas de primer plano, artefactos de producto y formularios.
- **Apertura Hero Institucional en Landing Pública**: la portada de `www.elvia.lat` abre en azul marino mate **`#0B1F36`** con logotipo invertido (`/LOGOS/ELVIA_logo_dark_bg.svg`) y transiciona suavemente mediante la ventana blanca de producto hacia el cuerpo luminoso (`#FAF9F6` / `#FFFFFF`), cambiando la barra superior de oscura a clara al avanzar con el scroll.
- **Bordes *Hairline***: `rgba(11, 31, 54, 0.08)` (`border-[#0B1F36]/10`) — separación limpia de `1px` sin sombras pesadas.

### 3.2 Tinta y Bloques de Autoridad (`12 %` del área visual)
- **`elvia-navy` (`#0B1F36`)**: tinta principal de titulares, botones primarios ejecutivos y tarjetas puntuales de contraste institucional.
- **`elvia-ink` (`#031D48`)**: tinta vectorial exacta del logotipo oficial.
- **`elvia-slate` (`#4A5B6D`)**: texto de lectura corrida (contraste AA/AAA verificado sobre `#FAF9F6` y `#FFFFFF`).
- **`elvia-muted` (`#64748B`)**: metadatos, etiquetas secundarias y notas al pie.

### 3.3 Acento Quirúrgico (`3 %` del área visual)
- **`elvia-arc` (`#00B4B8`)**: firma gráfica, líneas de acento de `2px` e indicadores sobre fondo `#0B1F36`.
- **`elvia-arc-deep` (`#007A7D` / `#00878A`)**: texto de acento accesible sobre superficies claras (`#FAF9F6` / `#FFFFFF`, contraste WCAG AA ≥ `4.8:1`).
- **`elvia-arc-soft` (`#EBF8F8`)**: fondo sutil de etiquetas de estado positivo.

---

## 4. Tipografía y Jerarquía Editorial

- **Familia única de interfaz:** **`Elms Sans`** variable (`ital,wght@0,100..900;1,100..900`, Google Fonts), aplicada globalmente en Landing, Portales B2B, Plataforma del Participante y Super Admin (`Light 300`, `Regular 400`, `Italic 400i/500i` para acentos editoriales humanos, `Medium 500`, `SemiBold 600` y `Bold 700`). Se retira por completo `Montserrat`, `Orbitron` y `Plus Jakarta Sans` (conservando únicamente la tipografía documental estándar dentro del lienzo exportable del CV Harvard ATS).
- **Números y métricas:** `font-variant-numeric: tabular-nums` (`tabular-nums`) para porcentajes, tiempos e indicadores financieros/RR. HH.
- **Reglas tipográficas obligatorias:**
  1. ***Sentence case* siempre** en titulares, botones y pestañas (jamás `UPPERCASE` gritonas salvo siglas reales como `RR. HH.`, `CV`, `ATS`, `SOC 2`, `GDPR`, `ES / EN`).
  2. **Tracking negativo sutil en titulares grandes:** `-0.025em` a `-0.035em` con altura de línea compacta (`1.12`–`1.18`), sin partir frases en dos colores neón.
  3. **Brevedad móvil:** subtítulos de Hero de máximo `3`–`4` líneas en pantallas de `390px`.

---

## 5. Ergonomía *Mobile-First* y Preparación para App Móvil (PWA / Capacitor)

Toda pantalla se diseña primero para **`360px`–`390px` (iPhone / Android)** y se expande progresivamente a `768px` (`md`) y `1280px` (`xl`):

1. **Objetivos táctiles (`Touch Targets`):** altura mínima de **`48px` (`min-h-[48px]`)** en todo botón primario, secundario, selector de idioma, input y enlace de menú móvil.
2. **Alineación simétrica de CTAs en móvil:** dos acciones consecutivas en móvil ocupan **`100 %` del ancho (`w-full sm:w-auto`)** con el mismo radio y altura; prohibido dejar botones escalonados de distinto ancho.
3. **Cero desborde horizontal:** `overflow-x-clip` y grillas de `1` columna en móvil, convirtiendo tablas comparativas en tarjetas limpias de lectura vertical en `< 768px`.
4. **Áreas seguras nativas:** respetar `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)` pensando en empaquetado PWA y tiendas móviles (**Capacitor iOS/Android**).

---

## 6. Manifiesto "Cero Vibecoding" (Patrones Prohibidos)

En cualquier vista nueva o refactorizada de ELVIA quedan **prohibidos**:
1. Píldoras superiores con iconos de estrellitas (`<Sparkle />` / `✦`) o bordes brillantes.
2. Titulares partidos en blanco + cian/verde fosforescente o en `font-black uppercase italic`.
3. Orbes difuminados gigantes (`blur-[120px]`) y sombras de colores neón (`shadow-cyan-500/30`).
4. Tarjetas flotantes de cristal (`backdrop-blur`) tapando rostros o fotografías de stock.
5. "Cajas dentro de cajas dentro de cajas" (anidación excesiva de bordes y fondos).
6. Cuadrículas de iconos arcoíris (un icono morado, otro naranja, otro verde, otro rosa); usar siempre la familia unificada ELVIA.

### 6.1 Iconografía Unificada ELVIA (`apps/web/src/components/icons/ElviaIcons.jsx`)
- **Iconos de marca propios (18 módulos y pilares de dominio):** grilla arquitectónica `24×24`, trazo `1.6px`, tono *duotone* suave (`0.14`) y el arco puente oficial `#00B4B8` integrado como firma visual compartida en Landing, Rueda Orbital, Confidencialidad, `/acceso-empresas`, `/empresa-admin` y `Sidebar.jsx`.
- **Controles UI de apoyo:** provistos globalmente con `weight="duotone"` mediante `<IconContext.Provider>` en `App.jsx` para garantizar consistencia de peso y profundidad en toda la aplicación.
