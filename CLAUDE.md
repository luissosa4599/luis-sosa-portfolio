@AGENTS.md

---

# Reglas de trabajo

## Antes de investigar código
Consultar este archivo primero. Si la información relevante ya está en la sección de arquitectura, usarla directamente sin explorar el repo. Solo explorar el código si la respuesta no se encuentra aquí.

## Al terminar cualquier tarea (feat / fix / refactor)
Revisar si hay información nueva sobre arquitectura, patrones o decisiones técnicas que valga documentar. Si la hay, proponer agregarla o actualizarla en este archivo — la documentación es incremental, no hay obligación de documentar todo. Si hubo un cambio en la arquitectura durante la tarea, sobrescribir la sección correspondiente.

## Antes de implementar un cambio
- **Cambios de diseño, de arquitectura o que tocan varias secciones:** presentar un plan (qué, por qué y cómo) y **esperar autorización antes de tocar código**.
- **Arreglos puntuales que pidió el usuario** (un texto, un bug, un ajuste en un componente): se hacen directo y se explica qué cambió.
- Si en el alcance entra una buena práctica o mejora concreta para el código existente, mencionarla. Si no hay nada, no sugerir.

## Commits
- Sin co-author. El mensaje del commit va limpio, sin líneas `Co-Authored-By`.

---

# Arquitectura del proyecto

## Stack
- **Framework:** Next.js App Router (ver `node_modules/next/dist/docs/` antes de escribir código — puede haber breaking changes)
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS + shadcn/ui
- **Animaciones:** CSS scroll-driven (`animation-timeline`) para todo lo que se mueve con el scroll; Framer Motion v12 para la interfaz (header, panel de apariencia, título rotativo)
- **Scroll suave:** Lenis 1.3.27 (`lerp: 0.06`, `autoRaf`, sin wrapper personalizado: usa el scroll nativo de window). Un giro de rueda llega al 95 % en ~0.85 s, igual que en Corazón Cafetalero. Antes `0.1` (~0.58 s); cambió el 2026-11-20
- **i18n:** Sistema propio (EN/ES), sin librería externa

## Estructura de carpetas relevante
```
app/
  layout.tsx       — Root layout: ThemeProvider > LanguageProvider > SkipLink + (LanguageTransition > SmoothScroll)
  page.tsx         — Server Component. Renderiza todas las secciones. <main id="main"> es el destino del SkipLink
  work/[slug]/page.tsx — Case studies. Slugs y metadata salen de lib/data/projects.ts; dynamicParams=false → slug desconocido = 404
  robots.ts, sitemap.ts, opengraph-image.tsx — SEO. La OG es estática (sin edge runtime); en ImageResponse todo div con >1 hijo necesita display:flex
  globals.css      — Tokens, entradas CSS al cargar (.enter-rise, .enter-down), escenas atadas al scroll (.scene, .scene-in, .parallax, .scroll-progress), títulos fijos (.section-head), cartas apiladas (.stack) y escenas especiales
components/
  layout/
    LanguageTransition.tsx  — AnimatePresence mode="wait", key={language}, remonta el tree al cambiar idioma
    SmoothScroll.tsx        — Inicializa Lenis en useEffect, solo passthrough en render. Intercepta clicks en links #hash: los desliza y pasa el foco a la sección
    SkipLink.tsx            — "Saltar al contenido"; mueve el foco a #main manualmente porque Lenis intercepta el hash
    SiteHeader.tsx
    SiteFooter.tsx
  primitives/
    FadeIn.tsx       — Escena: un elemento que entra y sale atado al scroll (as, direction, stagger). CSS puro, sin JS
    ScrollReveal.tsx — Alias de FadeIn para tarjetas (la tarjeta de cristal ES la escena)
    SectionHeading.tsx — Título de sección con el formato único (título + punto de acento, subtítulo opcional); fijo arriba al recorrer la sección
    WordReveal.tsx   — Título que se enciende palabra por palabra
    PalettePicker.tsx — Panel de apariencia: tema, color, cristal, sortear y candado (ver "Cristal y panel de apariencia")
    ThemedImage.tsx  — Par de screenshots dark/light con next/image (lazy: solo se descarga la del tema activo)
    Parallax.tsx     — Desplaza su contenido con el scroll (capturas de proyectos, brillo del hero). CSS view(), sin JS
    SectionProgress.tsx — Barra de lectura arriba. CSS scroll(root), sin JS
  sections/
    Hero.tsx        — Entrada con CSS (.enter-rise); solo el título rotativo usa Framer
    TechMarquee.tsx — Cinta de tecnologías entre el hero y About. Server component, animación CSS (.marquee-track)
    About.tsx, Skills.tsx, Experience.tsx, Projects.tsx, Research.tsx, Approach.tsx, Contact.tsx
    RequestAccess.tsx — "Pedir acceso al código" de proyectos con `private: true` y sin `githubUrl` (hoy Tempo): botón + <dialog> con formulario a Web3Forms (ver "Formulario de acceso al código")
hooks/
  useMounted.ts       — Retorna true después de 2 requestAnimationFrame (garantiza hidratación)
  useReducedMotion.ts — En main devuelve siempre false (versión inmersiva, ver "Sistema de animaciones"); en base-4-escenas es el useReducedMotion de Framer Motion
lib/
  scene.ts         — Recorridos de entrada por dirección (sceneVars) y alternate(i) para cuadrículas
  palette-config.ts — Paletas, constantes del cristal, claves de localStorage y PALETTE_BOOT_SCRIPT. Sin React (lo importa layout.tsx)
  palette.ts       — Tienda de paleta, cristal y candado (useSyncExternalStore), setPalette/setGlass/setLocked/shuffleAppearance
  motion.ts        — Curvas de Framer Motion que quedan (título rotativo, header)
  i18n.tsx         — LanguageProvider y useLanguage. Store sobre localStorage vía useSyncExternalStore (server snapshot "en" → sin hydration mismatch). Sincroniza <html lang>
  language.ts      — Constante LANGUAGE_STORAGE_KEY y tipo Language
  site.ts          — SITE_URL, base de metadata, robots y sitemap. Hoy es la URL de Vercel (ver docs/dominio-propio.md)
```

## Formulario de acceso al código (2026-12-18)

El repo de Tempo es privado. En su caso de estudio, en vez de "View code", `RequestAccess.tsx` abre un `<dialog>` con nombre y correo (obligatorios), empresa, usuario de GitHub y mensaje. El envío llega por correo a dev.luis.sosa@gmail.com vía **Web3Forms**, sin servidor propio.

- **Clave:** `contact.accessRequestKey` en `lib/data/contact.ts`. Es pública por diseño (solo manda correos a esa cuenta).
- **Solo desde el navegador y con `FormData`:**
  - Con JSON (`Content-Type: application/json`) el navegador hace preflight de CORS y Web3Forms lo rechaza con 403.
  - Desde un servidor (curl, Node) responde "Pro plan is required".
  - Rechaza el agente "HeadlessChrome": las pruebas automáticas tienen que presentarse como Chrome normal.
- **Antispam:** casilla oculta `botcheck`, más el panel de Web3Forms: "Advanced Spam Filter" encendido, nivel Basic, sin captcha.
  - "Restrict to Domains" es de Pro: con el plan gratis la clave sirve desde cualquier sitio. Lo peor es spam o gastar los 250 envíos al mes; si pasa, crear otra clave y cambiarla aquí.
  - El nivel de spam no se sube mientras no llegue spam: podría descartar solicitudes reales.
- **Mientras está abierto:** `overflow: hidden` en `<html>` y `data-lenis-prevent` en el diálogo. El evento `close` lo restablece (Esc, botón, clic en el fondo).
- **Sin animación:** es un formulario.
- **Scripts de prueba:** `~/Documents/claude/scripts/luis-sosa-portfolio/` (ver su README). Medido: 0 textos bajo AA en los 3 estados × 2 temas; bordes de campo 3.9:1 (oscuro) y 3.2:1 (claro).

**Bordes con color (arreglado el 2026-12-18):** `* { border-color: var(--border-color) }` de `globals.css` estaba fuera de `@layer`, y en Tailwind v4 eso le gana a toda utilidad: ningún `border-<color>` se aplicaba, ni el borde del cristal (`--glass-rim`). Ahora va en `@layer base`.
- Cambiaron 34 de 184 bordes en `/`: lo único que se nota a simple vista son los puntos de la línea de Experiencia (`border-2 border-accent`, antes casi invisibles). El borde del cristal, los badges con `border-accent/N` y `border-success/25` cambian poco.
- **Cualquier regla base nueva** (`*`, `html`, `body`, etiquetas) **va dentro de `@layer base`**, o les ganará a las utilidades.
- `~/Documents/claude/scripts/luis-sosa-portfolio/comparar-bordes.mjs` y `comparar-capturas.mjs` comparan el sitio publicado contra la compilación local.

## Legibilidad (contraste y tamaños)

Auditado con WCAG AA en ambos temas (2026-11-18): **0 textos bajo 4.5:1** (antes 103 en oscuro y 111 en claro). Al tocar colores o fondos, mantenerlo:

- **Azul como texto = `text-accent-fg`**, nunca `text-accent`. `--color-accent` es para fondos, botones, puntos y bordes (texto blanco encima: 5.1:1). `--color-accent-fg` cambia por tema (`--accent-fg` en `:root` / `.light`).
- **`--muted-2`** (metadatos, etiquetas): 58 % en oscuro y 42 % en claro, calculado contra el peor fondo (`surface-2`, badges, botones y bandas). No volver a aclararlo.
- **Nada de colores fijos pensados solo para oscuro** (p. ej. `hsl(213 90% 70%)` inline): en claro bajaban a 1.8:1. Usar los tokens.
- **Dos familias de tamaño** (definidas en `@theme`, `globals.css`):
  - **Lectura, fluida con `clamp()`** (crece con la pantalla, como la landing de Grupo Cumulus):
    - `text-body` (16 → 18 px): párrafos y viñetas.
    - `text-lead` (17 → 20 px): entradillas del hero y del contacto.
    - `text-meta` (14 → 15 px): fechas, empresa y metadatos.
    - `text-section` (30 → 44 px): h2 de sección.
  - **Interfaz, fija:** `text-xs` = 13 px y `text-sm` = 15 px (sobrescritos). Para menú, botones y etiquetas. No subirla: el menú en español deja de caber a 1024 px.
  - **Los tamaños propios están registrados en tailwind-merge** (`extendTailwindMerge` en `lib/utils.ts`). Si no, `cn("text-section text-foreground")` borraba `text-section` porque lo tomaba por un color.
    - Pasaba con todo lo que va por `FadeIn` y `ScrollReveal`. El título de Contacto salía a 16 px en vez de 44, y su párrafo y el subtítulo de Skills también a 16 (detectado con la skill `revisar-sitio-web`, 2026-11-20).
    - **Al agregar un tamaño nuevo en `@theme`, registrarlo también ahí.**
  - **Todo texto que se lee va en `text-body`/`text-lead`**, nunca en `text-sm`. Mínimo en el sitio: 12 px (`text-[12px]`, solo etiquetas mono).
- **Ancho de línea:** los párrafos llevan `max-w-[60ch]`–`[75ch]` aunque el contenedor sea más ancho (medido: ~55 caracteres por línea).
- **Espacio:**
  - Aire de sección: `section-y` (`@utility`, `clamp(56px, 7vw, 104px)` por lado), no `py-24 md:py-32`.
  - `Container`: `md` = 1120 px y `lg` = 1280 px con margen fluido `clamp(20px, 4vw, 40px)` (contenido de hasta 1200 px). El header usa el mismo ancho y margen para quedar alineado.
- **Medido contra la landing (2026-11-18), texto de lectura:** 16.1 px en celular, 17.6 px a 1280 y 18 px a 1920 (antes 15.1 px fijo, 91 % bajo 16 px). Aire por sección: 108 px en celular y 158 px en escritorio (antes 168 y 216).

## Color y paletas

Todos los colores salen de **un solo tono** (`--hue`) en **OKLCH** (`app/globals.css`), como la landing de Grupo Cumulus: fondos, bandas, tinta, texto secundario, bordes, acento, brillos, cuadrícula y partículas. OKLCH mantiene la luminosidad al cambiar de tono, así que el contraste se conserva en todas las paletas.

- **Paletas:** `<html data-palette="…">`. Sin atributo = azul (255), `violet` 292, `teal` 195, `pink` 350, `amber` 70, `neutral` (`--k: 0`, quita el croma: grises).
  - Turquesa oscurece su acento (`--accent-l`): al recortarse a sRGB el texto blanco del botón bajaba a 4.0:1.
- **Papeles del color:**
  - `accent` → fondos y botones; texto encima en `text-on-accent`.
  - `accent-fg` → acento como texto.
  - `accent-glow` y `accent-deep` → brillos y degradados.
  - `ink` e `ink-deep` → bloques oscuros teñidos del color.
  - `success` (verde menta, fijo en todas las paletas) → estados: "disponible" (About y Contacto). Texto en `text-success-fg`.
    - **No usarlo como decoración.** El puesto actual de Experiencia lo tenía y al usuario le pareció que "rompe con toda la página" (2026-11-30): la línea y los puntos van en `accent`.
  - `--blob-a` y `--blob-b` → manchas de luz. Usar `radial-gradient(circle closest-side, …)` para que no se vea el borde del disco.
- **Bloques de tinta en ambos temas:** Contact (`surface-ink`) y el footer (`surface-ink bg-ink-deep`). `.surface-ink` reusa los tokens del tema oscuro dentro del tema claro; su regla de fondo vive en `@layer components` para que `bg-*` la pueda cambiar.
- **Prohibido escribir colores a mano** (`hsl(213 …)`, `#hex`, `emerald-500`) en componentes: no cambiarían con la paleta. Para transparencias del acento: `color-mix(in oklch, var(--color-accent) N%, transparent)` o `bg-accent/N`. Única excepción: `opengraph-image.tsx` (imagen estática, azul).
- **Auditoría (2026-11-18): 0 textos bajo WCAG AA en las 6 paletas × 2 temas.** El script convierte los colores computados (oklch/color-mix) a sRGB pintándolos en un canvas. Los auditores que solo leen `rgb()` se saltan esos textos sin avisar: así pasaron sin detectarse los números decorativos de Approach (1.2:1; esas tarjetas ya no existen).

## Cristal (Liquid Glass) y panel de apariencia

Estilo general en ambos temas, a partir del Liquid Glass de Apple (iOS 26) y su ajuste de iOS 27 (WWDC 2026): un deslizante para elegir qué tan transparente u opaco se ve el cristal. Utilidades en `globals.css`:

- **`glass`** → capa flotante: píldora del header (ambos headers), botones secundarios del hero, botones de Contact, la etiqueta Destacado y el botón de subir.
- **`glass-panel`** → tarjetas de contenido: Work, Experience, Research y Testimonials. Es más ligero, para que se vea el color de atrás.
  - Detrás de Work van `<AmbientBlobs>` (manchas de luz con parallax, en `-z-10`), para que el cristal tenga color que mostrar.
- **`glass-menu`** → menús que se abren desde el header (panel de apariencia). **Es opaco:** un `backdrop-filter` dentro de otro (la píldora del header) solo desenfoca lo que hay dentro del padre, así que el texto del hero se veía nítido detrás del menú. Incluso con 98 % de opacidad se notaba (~1.15:1 sobre fondo oscuro).
- **El material:**
  - Tinte de la paleta con `--glass-opacity` (0.35 a 0.9, 0.6 por defecto), más desenfoque y saturación del fondo.
  - Brillo especular: sombra interna arriba y un reflejo diagonal.
- **Safari:** no resuelve variables dentro de `-webkit-backdrop-filter`, así que se usan valores literales.
- **No hay refracción real** (filtro SVG): solo funciona en Chromium y cuesta en el scroll.
- **Formas de cápsula** (`rounded-full`) en controles y botones, y `rounded-3xl` en paneles, como en iOS.
- **No combinar** `glass`/`glass-panel` con `border-border`, `bg-*` ni estilos `backgroundColor`: el cristal ya define borde y fondo.

**Panel de apariencia** (`components/primitives/PalettePicker.tsx`): el botón con la muestra de color va junto a EN/ES en ambos headers. Es el único control de tema: el botón sol/luna (`ThemeToggle`) se quitó del header el 2026-11-18 y su archivo se borró.

- **Contenido, en este orden:**
  - **Tema:** Claro / Oscuro / Sistema (control segmentado; `setTheme` de next-themes). Sistema sigue al dispositivo y es el valor por defecto.
  - **Color:** 6 muestras.
  - **Cristal:** el deslizante de transparencia.
  - **Sortear y Mantener:** botón 🎲 y candado, con una línea debajo que dice si la apariencia se mantiene o cambia al recargar (ver "Apariencia al azar y candado").
- **Accesibilidad:** tema y color son radiogroups (flechas, Enter y Espacio). Al abrir, el foco va al tema activo. Escape o clic fuera cierran y devuelven el foco al botón, cuyo `aria-label` dice paleta y tema ("Apariencia: Azul, sistema"). El candado es un botón con `aria-pressed` y `aria-label` "Mantener esta apariencia al recargar"; la línea de debajo es `aria-live="polite"`.
- **Dónde vive:**
  - `lib/palette-config.ts`: datos y script de arranque, sin React (lo importa el layout de servidor).
  - `lib/palette.ts`: tienda sobre localStorage con `useSyncExternalStore` (como `i18n.tsx`). Claves: `portfolio-palette`, `portfolio-glass` y `portfolio-appearance-lock`.
- **Sin destello del azul:** `PALETTE_BOOT_SCRIPT` va en el `<head>` (`layout.tsx`) y aplica `data-palette` y `--glass-opacity` antes del primer pintado (verificado: antes de `DOMContentLoaded`). El servidor siempre pinta azul.
- **Apariencia al azar y candado (2026-11-18):**
  - **Primera visita: azul** y cristal por defecto, sin sortear (2026-11-30). El usuario quiere que los reclutadores vean el tono más formal. Se reconoce porque no hay candado ni nada guardado: el script abre el candado y no aplica nada (queda lo que pinta el servidor).
  - Desde la siguiente carga, con el candado abierto, cada recarga sortea paleta (las 6) y cristal (0.35–0.90 en pasos de 0.05). Lo hace `PALETTE_BOOT_SCRIPT` antes del primer pintado y lo guarda, para que el panel muestre lo que salió.
    - Una pestaña nueva también es una carga: si el reclutador abre un caso de estudio en otra pestaña, ahí ya sale sorteado. Navegar con los enlaces del sitio no recarga.
  - Claro/oscuro no se sortea: sigue al sistema o a lo elegido.
  - **Candado** (`portfolio-appearance-lock`, "1"/"0"): cerrado, se aplica lo guardado. Elegir color, cristal o tema a mano lo cierra solo (`setPalette`, `setGlass` y `chooseMode` llaman a `setLocked(true)`).
  - **🎲 Sortear** (`shuffleAppearance`): cambia al momento a otra paleta y otro cristal sin tocar el candado.
  - **Visitantes de antes del candado:** si hay paleta o cristal guardados y no hay candado, cuenta como elección suya y se cierra.
  - **Verificado:**
    - El arranque aplica lo mismo que queda guardado.
    - Con candado, las recargas se mantienen.
    - Sin errores de hidratación.
    - Contraste en 0 fallas también con el cristal al máximo (0.9).
- Next no deja importar un módulo con `useSyncExternalStore` desde un componente de servidor, aunque sea para una constante. Por eso el archivo está separado en dos.
- **Auditoría (2026-11-18):** 0 fallas WCAG AA en las 6 paletas × 2 temas con el cristal por defecto, y también con el cristal en su punto más transparente (0.35).
  - El turquesa necesitó oscurecer su acento (`--accent-l`, `--accent-l-light`) y su texto de acento en claro (`--accent-fg-l-light`).

## Separadores por tono

Las secciones no llevan líneas (`border-y`, `hr`): alternan fondo (`bg-background`) y banda (`bg-band`), y la cinta de tecnologías y el footer van en `bg-band-deep`. Orden: Hero · About (banda) · Work · Skills (banda) · Experience · Research (banda) · Approach · Testimonials (banda) · Contact · footer (profundo). Al agregar una sección, respetar la alternancia. Las bandas tapan la cuadrícula de puntos y las partículas (fijas en `z-0`, debajo de `<main>` en `z-10`); el footer va `relative z-10` por lo mismo.

## Sistema de animaciones

> **`main` es la versión inmersiva (2026-11-18).** Se hicieron dos ramas desde el mismo punto para comparar:
> - **`inmersivo`:** se eligió. Se fusionó en `main` junto con la apariencia al azar (`apariencia-aleatoria`) y se subió a `origin/main` el 2026-11-18 (`3ac42c4`).
> - **`base-4-escenas`:** solo local, sin push. Es la versión sobria: capa base y 4 escenas (telón, cartas apiladas, línea de Experiencia y apertura de Contacto), con recorridos más cortos, y respeta "reducir movimiento". Se quedó en `0d443c8`, así que no tiene títulos fijos ni apariencia al azar.
>
> **El movimiento no se limita con "reducir movimiento".** Lo decidió el usuario, que quiere verlo "en toda su expresión":
> - `useReducedMotion` devuelve siempre `false`.
> - El CSS no tiene bloques `prefers-reduced-motion` ni clases `motion-reduce:`.
> - Lenis va con `respectReducedMotion: false`.
>
> Donde este documento dice que algo "queda quieto con reducir movimiento", eso solo aplica a `base-4-escenas`. Queda pendiente valorar si se vuelve a respetar ahora que está en `main`, porque afecta a personas con trastornos vestibulares (WCAG 2.3.3, nivel AAA). No cambiarlo sin preguntarle al usuario.

### Regla base: el contenido llega visible en el HTML
Nada de contenido puede renderizarse con `opacity:0` en el HTML del servidor (antes 98 elementos lo hacían: la página salía negra sin JS y el LCP en celular era de ~3.9 s). Por eso:

- **Al cargar (hero y headers): animaciones CSS** (`.enter-rise`, `.enter-down` en `globals.css`). Arrancan en cuanto llega el HTML, sin esperar a React. El hero pasa recorrido y retraso por variables (`--enter-y`, `--enter-scale`, `--enter-delay`, `--enter-duration`, `--enter-opacity`). Van con `fill: backwards` (no `both`) para que se suelten al terminar; ver "Cristal y animaciones".
- **LCP:** Chrome no registra el LCP de un texto que empieza en `opacity: 0` y solo anima la opacidad (no lo vuelve a pintar). El párrafo del hero (el texto más grande) arranca en `--enter-opacity: 0.2`. Medido en celular simulado con CPU 4×: LCP ~0.6 s (antes ~3.9 s).
- **Al hacer scroll: escenas CSS atadas al scroll** (ver "Escenas" abajo). Son CSS puro: funcionan sin JS y antes de hidratar. Si el navegador no las soporta o se imprime la página, no se aplican y el contenido queda quieto y visible. En `base-4-escenas` también pasa con "reducir movimiento".
- Ya no existen `useScrollReveal`, `instantHidden`, `PageReveal` ni `lib/scroll-frame.ts`.

### Escenas: entrar y salir atado al scroll (2026-11-18)
Scroll-driven animations (`animation-timeline: view()`): la animación avanza y retrocede con el scroll, no se "dispara" una vez. Soporte: Chrome 115, Safari 26 y Firefox 159 (Baseline). Verificado en Chrome, WebKit 27.2 y Firefox 159 con los mismos valores.

- **Un solo elemento por escena** (`.scene`, que pone `FadeIn`/`ScrollReveal`): entra y sale en el mismo elemento.
  - Las dos animaciones no se pisan porque sus tramos nunca se cruzan.
  - La entrada se aplica antes y durante su tramo (`backwards`) y la salida durante y después del suyo (`forwards`). En reposo no queda ninguna aplicada.
  - `.scene-in` (solo entrada) queda para hijos en cascada dentro de una escena (la columna de Research).
- **Rangos medidos en `svh`, no en %**, para que un bloque alto entre al mismo ritmo que uno bajo:
  - **Entrada:** mientras el borde superior sube `--scene-in-len` (45 svh) desde el fondo de la pantalla.
  - **Salida:** mientras el borde inferior cruza los `--scene-out-len` (32 svh) de arriba. Se mide desde el borde inferior para que una tarjeta alta no se desvanezca mientras se lee.
- **Direcciones** en `lib/scene.ts`: `up`, `left`, `right`, `zoom`, `pop` y `none`. Los recorridos son 1.5× los de la landing de Grupo Cumulus (ver "Inmersivo"). Van como variables `--in-x`, `--in-y`, `--in-s` y `--in-r` (giro).
  - En `base-4-escenas` son iguales a la landing: 80 px, ±160 px y zoom desde 0.8, con rangos de 40 y 30 svh.
- **Cascada con `stagger`** (`--i`): en una línea de tiempo de scroll no hay `delay`, así que cada paso retrasa el rango `--scene-step` (3 svh). Lo usan la columna de Research y los botones de Contacto.
- **`overflow-clip`, nunca `overflow-hidden`, en un ancestro de algo animado:** `hidden` crea un contenedor de scroll y `view()` se mediría contra él (quieto). Ya están en clip Hero, Work (sección, tarjeta y marco de la captura), Research y Contact.
- **Cartas apiladas (Proyectos):** cada `.stack-item` es `sticky`, un escalón (`--stack-step`) más abajo que el anterior, y la siguiente tarjeta sube encima.
  - La pila declara `view-timeline: --stack`, y sus descendientes la usan sin `timeline-scope`. Mientras la pila cruza el borde superior (`exit-crossing`), la tarjeta i se atenúa (`.stack-dim`) en su tramo [i/n, (n−1)/n]: 0.6 la de justo atrás y 0.85 la del fondo.
  - **Mismo ancho, sin encogerse (2026-11-30).** Antes se encogían (1 − 0.05·rev) y al usuario le parecían "mal alineadas": las orillas quedaban 26 y 52 px hacia adentro y, como asomaban 20 px (menos que el radio de 24), se veían esquinas cortadas y pedazos de captura y de "Featured".
    - Ahora el escalón (`--stack-step`) es 1.5rem, igual al radio de `rounded-3xl`, y las orillas coinciden con la de enfrente y con el título.
  - **Salen juntas:** `sticky` suelta cada tarjeta cuando el borde inferior de su **margen** llega al final de la pila.
    - Con `margin-bottom: 12svh` en todas menos la última, las de atrás se iban ~100 px antes que la de enfrente y asomaban con el texto cortado (medido a 390, 1536 y 1920).
    - Ahora `margin-bottom` = `--rev` × escalón (todas llegan a la misma altura) y el aire entre tarjetas va en `margin-top` (`.stack-item + .stack-item`).
    - Supone tarjetas de la misma altura (hoy 322 px en escritorio y 474 en celular). Si una cambia de alto, revisar la salida.
  - `.stack::after` (30 svh) sostiene las tres apiladas antes de irse. Tiene que ser contenido, no `padding`: `sticky` se suelta cuando el borde del contenido del contenedor lo alcanza.
  - Las tarjetas son anchas (captura a la izquierda, texto a la derecha; en celular, una sobre otra).
  - Verificado igual en Chrome, WebKit y Firefox.

### Títulos de sección fijos (2026-11-18, no está en `base-4-escenas`)
**Formato único** (`SectionHeading`): título `text-section` con punto de acento, que se enciende palabra por palabra, y subtítulo opcional debajo. Sin etiquetas pequeñas encima: `SectionLabel` se eliminó.

Títulos actuales: Selected work · Skills & Tools · Experience · Research Papers · How I work · What people say · Let's build something useful (Contact, centrado, con el mismo punto). About no lleva título: es la tarjeta de perfil.

Los nombres de los proyectos son `h3`, porque van dentro de "Selected work" (`h2`). Antes eran `h2`.

- **Fijo:** solo el título (una línea) se queda fijo debajo del header (`.section-head`, `top: --head-top` = 4.5rem) mientras se recorre la sección. El subtítulo se va con el contenido. Dentro de un escenario que ya es `sticky` no hace falta (`sticky={false}`); hoy ninguna sección lo usa.
- **Franja:** una franja del color de la sección (`--section-bg`, prop `bg`) sube desde el borde de la pantalla y baja 2rem por debajo del título, desvaneciéndose ahí. Así el título siempre queda sobre fondo sólido y el contenido pasa por detrás. Si el degradado empezara dentro del título, el texto de abajo se asomaba detrás de su parte baja.
- **La franja aparece solo cuando el título ya está fijo:** la sección lleva `section-scope` (`view-timeline: --sec`) y la franja se enciende en `exit-crossing 0 → 4 %`.
- **Cartas apiladas:** `--stack-top` = header + una línea de título + 2rem, para que se fijen debajo del título (152 px en escritorio, 137 en celular).
- **Verificado:** título a 72 px en Chrome, WebKit y Firefox.

### Desarrollo: si un cambio de CSS no se ve
Turbopack guarda una caché persistente en `.next/dev`. El 2026-11-18 dejó de detectar cambios en `globals.css` y siguió sirviendo el CSS viejo, aun reiniciando `npm run dev` (los `.tsx` sí recompilaban). La compilación de producción sí lo tenía.

Solución: detener el servidor, borrar `.next/dev` y volver a arrancar. Para confirmar, buscar la regla nueva en el `.css` que sirve la página.

### Cristal y animaciones (importante)
Una animación de `opacity` (o `filter`, `clip-path`, `mask`) en un **ancestro** de un `.glass`/`.glass-panel` lo vuelve "backdrop root": el cristal solo desenfoca lo que hay dentro de ese ancestro, no lo de atrás. Pasa también en reposo:
- **Animaciones atadas al scroll:** siempre están enganchadas a su línea de tiempo.
- **Animaciones por tiempo con `fill: both`:** se quedan aplicadas al terminar.

Se detectó porque la tarjeta de arriba de la pila dejaba leer nítido el texto de la de abajo. El header y los botones del hero lo tenían roto desde que llegó el cristal; no se notaba porque detrás solo había fondos difusos.

Reglas:
- **La escena debe ser el propio elemento de cristal** (`<ScrollReveal as="article" className="glass-panel …">`), nunca un envoltorio. La animación en el propio elemento no afecta su desenfoque.
- Así quedaron Experience (la tarjeta, sin el punto), Testimonials (la `figure`), Contact (cada botón es su escena), los botones del hero (cada uno lleva `.hero-layer-body`), las tarjetas de Proyectos y los íconos de Research (`.orbit-badge`).
- **Animaciones por tiempo con `fill: backwards`** (`.enter-rise`, `.enter-down`): se sueltan al terminar y el estado final es el mismo.
- Animar `translate`, `rotate` o `scale` en un ancestro sí está bien (`.parallax`, `.orbit`).
- **Para probar:** poner un texto de color nítido detrás del cristal (fijo, `z-index: 0`). Si se lee, está roto; si sale como brillo, desenfoca. Compararlo contra fondos difusos (manchas de luz) no detecta el problema.

### Inmersivo (lo que `main` tiene además de `base-4-escenas`)
- **Más amplitud:**
  - Recorridos de entrada 1.5× (`lib/scene.ts`: 120 px hacia arriba, ±240 px a los lados con giro de ±4°, zoom desde 0.7).
  - Salida a −96 px con escala 0.9.
  - Rangos de 45 svh (entrada) y 32 svh (salida).
  - Parallax de hasta 240 px; la foto se mueve 10 % con zoom 1.24.
- **Títulos palabra por palabra** (`components/primitives/WordReveal.tsx`):
  - Cada `.word` pasa de tenue, más baja y desenfocada a nítida mientras el título sube por la mitad inferior. `--w` desplaza el rango por palabra.
  - Se usa en Experience, Skills, Research, Approach, Testimonials y Contact.
  - Sigue siendo texto normal: spans en línea separados por espacios.
- **Skills:** cada grupo (etiqueta + pastillas) entra como un solo bloque desde el lado contrario al anterior (`alternate(index)`), sin giro.
  - No animar cada pastilla por separado: eran ~35 escenas a la vez, cada una con `backdrop-blur`, y el recorrido temblaba.
  - Las pastillas van sin desenfoque (la banda de fondo es sólida).
- **Research:**
  - El visual se ve también en celular, con tamaño fluido.
  - `.research-reticle` (anillo y marcas cardinales) gira de −140° a 140° mientras el visual cruza la pantalla.
  - Cada ícono llega orbitando alrededor del centro: `.orbit` gira una capa del tamaño del visual y `.orbit-counter` contragira para que el ícono quede derecho.
  - **Salida (2026-11-30):** siguen orbitando en el mismo sentido (`--orbit-to`, 220–300° según el ícono), acelerando, mientras el borde inferior del visual baja de 60svh a 10svh. En el último tramo se achican a 0.4 y se desvanecen. Antes se quedaban quietas mientras el círculo se iba.
    - El tramo termina en 10svh, no en el borde, y la curva es un `ease-in` suave: arriba lo tapa el título fijo, y con el tramo hasta el borde solo se veían ~100° del giro.
    - El contragiro y el desvanecido de salida usan la línea de tiempo de la capa (`view-timeline: --orbit` en `.orbit`), no la suya: medida sobre el ícono (56 px), el contragiro no coincidía con el giro y el ícono se ladeaba.
  - La capa de órbita va en `z-10`, debajo del título fijo (`.section-head`, `z-20`). Con `z-20` y por ir después en el DOM, las burbujas pasaban por encima del título y asomaban sobre el header al orbitar.
  - El desvanecido va en el propio ícono (`.orbit-badge`), porque tiene desenfoque (ver "Cristal y animaciones").
- **Approach ("How I work") es una sección de lectura, a propósito tranquila (2026-12-01):**
  - Lista (`ol`) de dos columnas en escritorio y una en celular. Cada principio lleva una línea fina arriba, el número en mono (`text-accent-fg`), el título y el párrafo.
  - Sin tarjetas, sin cristal y sin manchas de luz. Título fijo como las demás y entrada con la escena estándar (`FadeIn`; la columna derecha va un paso después).
  - **Antes:** una escena fija de 1.8 pantallas de scroll en la que las tarjetas llegaban volando desde ±70 % del ancho, giradas, con barra de color (una verde), brillo y número de marca de agua. Al usuario le pareció "demasiado llamativo y demasiado slide para una sección de relleno".
  - Entre Research (la más animada) y Testimonios funciona como respiro. No volver a convertirla en escena.
- **Auditoría de contraste:** `contrast-all.mjs` apaga las animaciones con CSS para medir en reposo, porque ya no se congelan emulando "reducir movimiento". 0 fallas en 287 textos.
- **Verificado igual en Chrome 157, WebKit 27.2 y Firefox 159.**

### Escenas especiales (CSS, en globals.css)
- **Telón del hero:**
  - En `app/page.tsx`, el hero es `sticky top-0` dentro de un envoltorio que termina después de About. La cinta y About van en un `relative z-10` encima y son opacos (`bg-band-deep`, `bg-band`).
  - Sus dos capas salen con `scroll(root)` separándose:
    - `.hero-layer-title` sube, crece a 1.14 y se desenfoca en 65 svh.
    - `.hero-layer-body` se hunde 10 svh y se desvanece en 35 svh.
  - Si el texto subiera, cruzaría el título rotativo.
  - En scroll 0 no aplican nada, así que el LCP no cambia: medido con A/B intercalado, el ruido del equipo es mayor que cualquier diferencia.
- **Línea de Experiencia:** `.timeline-fill` crece con `scale: 1 0 → 1` y su punta queda siempre al 60 % de la pantalla (rango `cover 40svh` → `cover calc(100% - 60svh)`). Cada `.timeline-dot` se prende (relleno, halo y escala 1.2) cuando la punta lo alcanza. Debajo queda un riel tenue (`bg-accent/15`).
  - Todos los puntos son iguales, incluido el del puesto actual: sin parpadeo y sin verde (2026-11-30). "Present" en la fecha ya lo distingue.
  - **La columna del punto lleva `self-start`.** Es hija de un `flex` y se estiraba al alto de la tarjeta (850 px): el anillo `animate-ping` (`absolute inset-0`) que tenía el puesto actual se volvió una franja verde de 23 × 1386 px parpadeando detrás de toda la tarjeta. Cualquier decoración `absolute inset-0` dentro de un hijo de `flex` toma el alto de la fila.
- **Apertura de Contacto:** `.contact-open` lleva `clip-path` de `inset(7% 6% 0 round 3rem)` a `inset(0)` mientras el bloque sube. El `to` es explícito porque de `inset()` a `none` no se interpola.
- **Las escenas de Contacto usan el rango `entry`** (`.contact-open .scene`), no `cover` en svh.
  - Contacto es lo último de la página: al llegar abajo ya no queda scroll para completar 45svh. Los botones se quedaban entre el 11 y el 57 % de su entrada, más chicos y a alturas distintas.
  - `entry` termina cuando el elemento ya está completo en pantalla. Verificado: al 100 % en 390, 1280, 1536 y 1920 px.
- **Verificado en Chrome, WebKit 27.2 y Firefox 159** con los mismos valores.
- **Para probar:** Lenis reacciona a los `scrollTo` programados y mueve el scroll un poco después del salto. En las pruebas automatizadas, medir con `offsetTop` (sin transforms) y leer después de esperar.

### Language toggle
`LanguageTransition` usa `key={language}` dentro de `AnimatePresence mode="wait"`. Cambiar idioma remonta todo el tree: lo que está en pantalla queda visible y lo de abajo se vuelve a armar para revelarse.

La transición anima **solo `opacity`**. Un `transform` (p. ej. `y`) en ese `motion.div` lo convierte en containing block de todos los descendientes `position: fixed` (header, `DustField`, dot-grid, `SectionProgress`, `BackToTop`) y los hace saltar durante la transición.

### DustField
Partículas de fondo (`components/primitives/DustField.tsx`) creadas imperativamente en `useEffect`. Con "reducir movimiento" se renderizan estáticas (sin `animation`), no se ocultan. Eso solo pasa en `base-4-escenas`: en `main` siempre se mueven.

### Header
**Sección activa del menú:** se calcula con `getBoundingClientRect().top + scrollY`, no con `offsetTop`. About vive dentro del envoltorio del telón del hero, y su `offsetTop` se medía contra ese envoltorio (~80 px), así que el menú marcaba About desde arriba (corregido el 2026-11-20).

Nav de escritorio visible desde `lg` (1024px); debajo usa hamburguesa. En `md` los labels en español no caben.

### Hero
Entrada con CSS (ver "Regla base"). Es sticky y sale con el telón (ver "Escenas especiales"). `useMounted` solo se usa para no aplicar reduced motion al título rotativo antes de hidratar. En `main` no cambia nada, porque `useReducedMotion` siempre es `false`.

### Reduced motion en animaciones CSS
(En `main` no aplica: ver la nota al inicio de esta sección. Es la regla a seguir si se vuelve a respetar "reducir movimiento".) Para animaciones CSS infinitas usar clases `motion-reduce:` de Tailwind (p. ej. `animate-[spin-cw_9s_linear_infinite] motion-reduce:animate-none`) en lugar de gatear con `useReducedMotion`: el server siempre ve `false` y causaría hydration mismatch.

- Los laterales (±160 px) necesitan `overflow-x-clip` en `<main>` (ya está). En `<body>` no sirve: el navegador lo pasa a la ventana y no recorta igual (medido: 127 px de desborde en celular).

### Parallax
`<Parallax factor photo>`: CSS `view()` sobre el rango `cover`, de −d a +d mientras cruza la pantalla, con d = min(240 px, |factor| × 650 px). Con `photo`, d es el 10 % del alto y la imagen va con `scale: 1.24` (prop `zoom`) para que no se vean bordes.
- En `base-4-escenas`: min(160 px, |factor| × 450 px), 7 % y 1.15. `view()` mide la posición de layout (sin transforms), así que no se retroalimenta con su propio `translate`.

### Scroll suavizado y anclas
Lenis 1.3.27 respeta `scroll-margin-top`: el espacio para el header fijo lo da `scroll-mt-20` en cada sección (`SectionWrapper` ya lo pone). No volver a pasar `offset: -80` (se suman y la sección queda a 160 px).
