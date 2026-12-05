# Logotipos e Identidad Gráfica Oficial — ELVIA

Directorio canónico de activos vectoriales e iconos de aplicación de **ELVIA** (ver reglas completas de diseño en [`../../../DESIGN.md`](../../../DESIGN.md)).

## Archivos Oficiales Vigentes

| Archivo | Formato | Uso Recomendado |
|---|---|---|
| `ELVIA_logo_fondo_transparente.svg` | SVG vectorial (`1336×557`) | **Variante principal para fondos luminosos** (`#FAF9F6`, `#F4F8FB`, `#FFFFFF`). Tinta `#031D48` + Arco `#00B4B8`. |
| `ELVIA_logo_dark_bg.svg` | SVG vectorial (`1336×557`) | **Variante invertida para fondos oscuros institucionales** (`#0B1F36`). Tinta `#FFFFFF` + Arco `#00B4B8`. |
| `ELVIA_logo_fondo_transparente.png` / `.webp` | PNG / WebP transparente | Uso exclusivo en clientes de correo transaccional (Gmail/Outlook bloquean SVG externo) y exportación rasterizada a canvas/PDF cuando se requiera. |
| `elvia-favicon.svg` | SVG cuadrado | Favicon vectorial moderno. |
| `elvia-favicon-16x16.png` … `512x512.png` y `apple-touch-icon.png` | PNG | Iconos PWA (`site.webmanifest`) e iOS Home Screen. |

## Reglas de Uso Obligatorias
1. **Preferir siempre `.svg` en interfaz web** para nitidez retina absoluta y peso `< 8 KB`.
2. **No alterar proporciones ni el color del arco (`#00B4B8`)** salvo aplicaciones monocromas estrictas de terceros.
3. **Prohibido aplicar filtros CSS (`brightness-0 invert`) sobre archivos `.png`**: usar directamente `ELVIA_logo_dark_bg.svg`.
4. **Marca escrita**: usar siempre `ELVIA` (sin símbolo `®`) y `LinkedIn® Pro`.
