# Integración de la Landing AirsoftHQ TARS en AI Studio (AirsoftHQ.net)

Esta carpeta (`landing/`) contiene la landing completa y autocontenida de **AirsoftHQ TARS**, diseñada y auditada con la skill **Hallmark** (tema `Kiln`, 0 FAIL / 0 REFLEX / 0 WARN en `sloplint`).

## Archivos incluidos
- `index.html` — Estructura semántica completa (6 secciones, simulador interactivo de radar circular y formulario de lista de espera).
- `tokens.css` y `base.css` — Tokens OKLCH, escala tipográfica (`Boska` + `Geist` + `Geist Mono`) y reglas base del sistema **Kiln**.
- `styles.css` — Estilos de página y diseño responsive (`320px` a `1920px`).
- `radar.js` — Simulador completo del firmware real de **AirsoftHQ TARS** (pantalla circular 240×240 + dial rotatorio físico con rueda del ratón, pulsación corta/larga y botones `Izq / Pulsar / Der / Mantener`): menú táctico curvo, selector de distancia de contacto, estados de combate/médico, petición de apoyo TL, configuración real (`Brillo` dial 270°, `Tema visual` GRN/AMB/NVG, `Idioma` ES/EN, `Info jugador`, `Calibrar brújula`, `Info sistema`, `Mapa fondo`), estadísticas y modo carga + gestión de pestañas y envío de formulario desacoplado.
- `assets/` — Logos oficiales (`tars_logo_primary.svg/png` y `tars_logo_badge.svg/png`), foto POV montado en réplica (`tars_mounted_pov.jpg`), ortofoto satélite real PNOA (`galicia_sat_map.jpg`, 1200×1200 m, CC BY 4.0 IGN España), render 3D sin fondo del protector trasero (`tars_rear_protector.png`) y archivo imprimible descargable `tars_rear_cap.scad`.

## Fondo animado del Hero (`#hero-radar-bg`)
El fondo del hero es un **radar táctico ambiental en `<canvas>`** (0 KB extra, nítido en 4K, barrido suave cada 14 s con puntos en movimiento que se iluminan al pasar el haz, degradado inferior al color de fondo, respetuoso con `prefers-reduced-motion` y controlado por el botón `Pausar`).

## Cómo conectar el formulario de lista de espera (`waitlist`)
El formulario (`#tars-waitlist-form`) soporta dos modos limpios sin tocar la UI:
1. **Callback JS / React:** definir `window.TARS_ON_WAITLIST_SUBMIT = async (payload) => { ... }` antes del envío.
2. **Endpoint REST:** asignar `data-endpoint="/api/tars-waitlist"` en `<form>`.

Payload JSON emitido:
```json
{
  "email": "jugador@ejemplo.com",
  "profile": "player | field | shop",
  "intent": "buy | rent | b2b_fleet",
  "price_range": "under_100 | 100_150 | 150_220 | over_220 | ''",
  "source": "tars_landing_v1"
}
```

## Sustituir la foto de montaje por una foto o vídeo real en campo
Cuando tengas una foto o clip real del TARS montado en réplica en exterior, reemplaza `./assets/tars_mounted_pov.jpg` dentro de `<figure data-slot="field-photo">` (recomendado `16:9` o `4:3`, mínimo `1280 px` de ancho).

## Prompt listo para pegar en AI Studio
> Integra esta landing de **AirsoftHQ TARS** en la ruta `/tars` de nuestra aplicación React de AirsoftHQ.net.
>
> Reglas estrictas:
> 1. **Respeta al 100 % el diseño visual, los tokens OKLCH de `tokens.css`, las tipografías (`Boska`, `Geist`, `Geist Mono`), el layout, el simulador interactivo `<canvas>` de `radar.js` y el texto exacto** (no añadas tarjetas extra, degradados morados/neón, badges ni secciones inventadas).
> 2. Copia toda la carpeta `assets/` (`tars_logo_primary.svg`, `tars_logo_badge.svg`, `tars_mounted_pov.jpg`, `galicia_sat_map.jpg`, `tars_rear_protector.png`, `tars_rear_cap.scad`) a `public/tars/` y mantén las rutas relativas.
> 3. Conecta el envío del formulario (`email`, `profile`, `intent`, `price_range`, `source`) a nuestro backend / Firestore en la colección `tars_waitlist` con marca de tiempo, validando duplicados y devolviendo mensaje de confirmación real solo cuando el servidor responda `200 OK`.
> 4. Mantén las reglas de accesibilidad (`:focus-visible`, `prefers-reduced-motion`, pestañas con teclado y botón Pausar del radar).
