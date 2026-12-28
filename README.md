# NEXUS 2.0 · Desktop Personal Operating System

Aplicación de escritorio **local y offline** que reúne en un único lugar tu Dashboard personal, un Toolbox con 14 herramientas, una Biblioteca de conocimiento, la gestión de tus Proyectos y tus copias de seguridad.

- **Tecnología:** Tauri 2 + Rust (solo ayudantes nativos) + HTML5, CSS3 y JavaScript vanilla + LocalStorage + Lucide.
- **Privacidad:** sin cuentas, sin nube, sin telemetría y sin peticiones externas. Todos los datos se guardan en tu equipo.
- **Interfaz:** completamente en español, tema oscuro futurista, responsive y accesible.
- **Versión:** 2.0.0 · `nexus.os.v2`

---

## Funcionalidades

### Dashboard
- Saludo personalizado según la hora y el nombre del operador.
- Reloj y fecha en vivo; se actualizan solos.
- Resumen de elementos guardados, proyectos activos, favoritos y uso de herramientas.
- Accesos rápidos personalizables (entre 1 y 6).
- Actividad reciente (se puede limpiar) y proyectos destacados con su avance de checklist.
- Herramientas favoritas con acceso directo.

### Toolbox (14 herramientas locales, carga bajo demanda)
1. Formateador JSON (validación con errores en español, línea y columna)
2. Base64
3. Codificador URL
4. Probador de expresiones regulares
5. Editor Markdown con vista previa
6. Conversor de color HEX / RGB / HSL
7. Generador de UUID v4
8. Calculadora (teclado, historial de sesión, porcentajes)
9. Conversor de unidades
10. Conversor de tamaño digital (B, KB, MB, GB, TB…)
11. Conversor de timestamp Unix
12. Generador de contraseñas
13. Generador de números aleatorios
14. Catálogo de comandos Linux: **7 categorías y 54 comandos** de consulta (sintaxis, ejemplo y explicación). Es un catálogo de solo lectura: NEXUS **nunca** ejecuta comandos en tu equipo.

Cada herramienta se carga de forma perezosa al abrirla por primera vez y se puede marcar como favorita.

### Biblioteca
- Cinco tipos de contenido: **Fragmentos de código, Comandos, Apuntes, Prompts y Recursos**.
- Crear, editar, duplicar, eliminar, marcar favoritos y copiar al portapapeles.
- Búsqueda por título, contenido, etiqueta y descripción.
- Filtros por tipo, categoría y etiqueta; ordenación por fecha; filtro «Solo favoritos».

### Proyectos
- Nombre, descripción, estado (**Pendiente, En progreso, Completado, Pausado**), prioridad (**Baja, Media, Alta**), progreso (0–100 %), fecha límite opcional, checklist de pasos, notas e historial de cambios.
- **Checklist de pasos por proyecto** (hasta 60 pasos de 200 caracteres): se define en el editor del proyecto y se gestiona desde el detalle (añadir, marcar/reabrir y eliminar pasos), con su propio progreso (`hechos/total` y porcentaje).
- El progreso manual del proyecto es independiente de la checklist; el botón **«Aplicar X % al progreso»** sincroniza el progreso del proyecto con el avance de la checklist cuando tú lo decides (no se modifica solo).
- Crear, editar, eliminar, cambiar estado rápidamente y añadir notas. La checklist se incluye en las tarjetas (`X/Y pasos`), la búsqueda, la paleta global (**Ctrl+K**), las confirmaciones de borrado, las copias de seguridad y el historial de cambios (paso añadido, completado, reabierto o eliminado).
- Búsqueda, filtros por estado/prioridad, ordenación y panel de resumen global.

### Configuración
- Color de acento (azul eléctrico o violeta), animaciones on/off, densidad cómoda/compacta, nombre del operador y sección de inicio.
- Exportación de copia de seguridad JSON (diálogo nativo en escritorio; descarga en navegador).
- Importación con validación, vista previa y confirmación: **nunca** se sobrescriben datos sin confirmar. Acepta copias de NEXUS 2.0 y migra copias de NEXUS 1.x.
- Eliminar datos de ejemplo (conserva tus registros y ajustes) y restablecer NEXUS con confirmación.

### Experiencia de uso
- Navegación SPA por hash sin recargar la página entre Dashboard, Toolbox, Biblioteca, Proyectos y Configuración.
- Búsqueda global con **Ctrl+K** (o Cmd+K): secciones, herramientas, registros de Biblioteca, Proyectos y acciones rápidas.
- Atajos **Alt+1…Alt+5** para cambiar de sección (se ignoran mientras escribes en un campo).
- Menú lateral deslizante en móvil/tableta con overlay, cierre con Escape y bloqueo de scroll.
- Toasts, modales accesibles con foco atrapado, estados vacíos, foco visible y respeto por «reducir movimiento».
- Sin botones muertos ni dependencias externas en tiempo de ejecución (Lucide y fuentes se sirven localmente).

---

## Arquitectura

```
.
├── src/                     # Aplicación (frontend) NEXUS 2.0
│   ├── index.html           # Shell SPA
│   ├── css/                 # Estilos (base, componentes, módulos y responsive)
│   ├── fonts/               # Fuentes locales (Inter, Space Grotesk, JetBrains Mono)
│   ├── vendor/lucide.min.js # Iconos Lucide 0.468.0 empaquetados
│   └── js/
│       ├── core/            # Namespace, utilidades, bus de eventos, tema inicial
│       ├── data/store.js    # Estado, persistencia, migración, validación y semilla
│       ├── ui/              # Paleta, modales, toasts, portapapeles, Markdown, resaltado
│       ├── modules/         # Dashboard, Toolbox, Biblioteca, Proyectos, Configuración
│       ├── toolbox/         # Catálogo y registro extensible de herramientas
│       └── tools/           # 14 herramientas (una por archivo, carga perezosa)
├── src-tauri/               # Proceso nativo Tauri 2 (Rust)
│   ├── src/main.rs          # Comandos: open_external, export_backup, import_backup
│   ├── capabilities/        # Permisos mínimos de la ventana principal
│   ├── icons/               # Iconos de la aplicación
│   └── tauri.conf.json      # Configuración de ventana, CSP y bundles
├── tools/dev-server.mjs     # Servidor local sin dependencias (puerto 1420)
├── scripts/                 # Utilidades de desarrollo (generación de iconos)
└── package.json             # Scripts de desarrollo y compilación
```

### Persistencia y privacidad
- Una única clave de LocalStorage: **`nexus.os.v2`**.
- Los datos de NEXUS 1.x (`nexus.os.v1`) se **migran automáticamente** en el primer arranque.
- Si los datos están dañados, se guarda una copia en `nexus.os.v2.corrupt` (o `nexus.os.v1.corrupt`) y se avisa en español antes de regenerar el estado.
- Si LocalStorage no está disponible, la aplicación funciona en memoria con un aviso visible de que los cambios solo durarán la sesión.
- Las copias de seguridad importadas se validan y normalizan (incluida la checklist de cada proyecto: máximo 60 pasos de 200 caracteres, texto saneado y estados normalizados); los registros importados dejan de marcarse como ejemplos. Los proyectos de NEXUS 1.x migrados o importados sin checklist reciben una lista vacía.
- En escritorio, las copias se guardan y abren con diálogo nativo (límite de importación de 25 MiB). En navegador se descargan como archivo y se leen con el selector local (límite de 12 MB).

### Ayudantes nativos (Rust)
- `open_external(url)`: abre enlaces `http`/`https` en el navegador predeterminado tras validar el esquema y el dominio. En modo navegador se usa `window.open` con `noopener,noreferrer`.
- `export_backup(suggested_name, content)`: diálogo nativo «Guardar como» y escritura del JSON.
- `import_backup()`: diálogo nativo «Abrir» y lectura del JSON.

La CSP de la aplicación restringe scripts, estilos, fuentes e imágenes a recursos locales.

---

## Cómo ejecutar

### Requisitos
- **Node.js** (probado con v26.15.1) para el servidor de desarrollo y la CLI de Tauri.
- **Rust** (probado con 1.101.0) y **Tauri CLI 2.13.1** (`@tauri-apps/cli` ya está en `devDependencies`).
- **Microsoft Edge WebView2** en Windows (incluido en Windows 10/11 actualizados).
- Para compilar en Windows: Visual Studio Build Tools (MSVC) **o** una toolchain GNU con MinGW-w64. En la verificación de este proyecto se usó Rust `stable-x86_64-pc-windows-gnu` + WinLibs MinGW-w64 (UCRT) añadiendo `mingw64\bin` al `PATH` y definiendo `CC` y `AR`.
- Los instaladores NSIS y MSI los descarga automáticamente la CLI de Tauri la primera vez que se empaqueta (requiere conexión en ese momento; la aplicación en sí funciona sin conexión).

### Modo web (sin compilar)
```bash
npm start
# http://localhost:1420
```
`npm start` no necesita instalar dependencias. También puedes abrir directamente `src/index.html` en un navegador moderno (`file://`); la aplicación carga completa y sin conexión.

### Aplicación de escritorio
```bash
npm install            # solo si falta node_modules
npm run desktop:dev    # desarrollo con recarga (levanta el servidor en el puerto 1420)
npm run desktop:build  # compila y empaqueta (release)
npx tauri build --debug # compila y empaqueta en modo debug
```
Los artefactos quedan en `src-tauri/target/`:
- Binario de escritorio: `src-tauri/target/debug/nexus.exe` (debug) o `src-tauri/target/release/nexus.exe` (release).
- Instalador NSIS: `src-tauri/target/<perfil>/bundle/nsis/NEXUS_2.0.0_x64-setup.exe`.
- Instalador MSI: `src-tauri/target/<perfil>/bundle/msi/NEXUS_2.0.0_x64_en-US.msi`.

---

## Verificación realizada

Fecha de la verificación: **28/12/2026**. Pruebas E2E automatizadas con Chrome headless (Puppeteer) para la versión web y mediante CDP contra la **app de escritorio Tauri real (WebView2)** para el binario empaquetado.

| Suite | Comprobaciones | Resultado |
| --- | --- | --- |
| Migración V1 → V2, datos corruptos y almacenamiento no disponible | 67 | Correctas |
| CRUD de Biblioteca y Proyectos, persistencia, búsqueda, filtros, portapapeles y Dashboard | 140 | Correctas |
| Configuración, exportación/importación, vista previa, confirmaciones, reinicio | 95 | Correctas |
| Toolbox y las 14 herramientas (incluido el catálogo Linux de 54 comandos) | 225 | Correctas |
| Shell, búsqueda global, atajos, drawer móvil, responsive (1440→360 px), `file://` y offline | 100 | Correctas |
| Checklist de pasos en Proyectos: crear, editar, marcar/reabrir, eliminar, sincronizar progreso, búsqueda, historial, importación/exportación, saneado y responsive (390/360 px) | 96 | Correctas |
| App de escritorio Tauri: carga embebida sin servidor, IPC real, navegación, checklist, persistencia y consola limpia | 17 | Correctas (en binario debug y en release) |
| **Total** | **740** | **740 correctas, 0 fallidas** |

Notas de la verificación:
- En la suite de Configuración se simularon deliberadamente 3 fallos del puente nativo (lectura, apertura de enlace y exportación) para comprobar los mensajes de error en español; no son errores reales de la aplicación.
- Se revisaron capturas de pantalla de las cinco secciones en escritorio, tableta y móvil, de varias herramientas y de la checklist de Proyectos (tarjetas, editor y detalle en escritorio y móvil).
- En la versión web y en la app de escritorio no se registraron errores ni avisos de consola ni peticiones externas.
- La app de escritorio se ejecutó con el servidor de desarrollo detenido para confirmar que los recursos están embebidos y funcionan sin conexión.

### Estado de la compilación de Tauri en este equipo
- Toolchain usada: Rust 1.101.0 `x86_64-pc-windows-gnu` + WinLibs MinGW-w64 (UCRT) + Tauri CLI 2.13.1 + Node v26.15.1.
- `npx tauri build --debug --no-bundle`: correcta.
- `npx tauri build --debug`: correcta (58,61 s en la última compilación); generó `src-tauri/target/debug/nexus.exe` (204,23 MiB), `bundle/nsis/NEXUS_2.0.0_x64-setup.exe` (26,65 MiB) y `bundle/msi/NEXUS_2.0.0_x64_en-US.msi` (42,94 MiB).
- `npx tauri build` (release, perfil optimizado con LTO): correcta (compilación limpia inicial en 6 min 38 s; recompilación incremental tras la checklist en 1 min 51 s); generó `src-tauri/target/release/nexus.exe` (3,56 MiB), `bundle/nsis/NEXUS_2.0.0_x64-setup.exe` (1,58 MiB) y `bundle/msi/NEXUS_2.0.0_x64_en-US.msi` (2,11 MiB).
- Los binarios debug y release se ejecutaron con el servidor de desarrollo detenido y superaron la misma suite E2E de escritorio (17/17 cada uno) mediante WebView2 y CDP.
- Durante el enlazado con GNU `ld` aparece un aviso no bloqueante (tanto en debug como en release): `.rsrc merge failure: multiple non-default manifests`. Los binarios y los cuatro instaladores se generaron y las aplicaciones debug y release se ejecutaron y verificaron correctamente.
- El empaquetado descargó automáticamente NSIS 3.13, `nsis_tauri_utils` 0.6.1 y WiX 3.14 desde los repositorios oficiales de Tauri.
- El instalador NSIS está configurado en español; el MSI conserva la configuración regional predeterminada `en-US` de WiX.

---

## Limitaciones y notas
- Los instaladores generados **no están firmados digitalmente**; Windows puede mostrar un aviso de SmartScreen al ejecutarlos.
- En equipos con Visual Studio Build Tools (MSVC) no hace falta la configuración manual de MinGW; es el entorno recomendado por Tauri para Windows.
- La calculadora no muestra teclas de paréntesis en pantalla; los paréntesis se escriben con el teclado.
- El catálogo Linux es únicamente de consulta y nunca ejecuta comandos.
- La importación de copias en modo navegador está limitada a 12 MB por el selector de archivos; en escritorio el límite es de 25 MiB.
- Los archivos de compilación (`src-tauri/target/`), los esquemas generados (`src-tauri/gen/`) y `node_modules/` están excluidos del control de versiones mediante `.gitignore`.
- Los archivos de NEXUS V1 que había en la raíz (`index.html`, `css/`, `js/`) se retiraron en V2; su código y su interfaz quedan reemplazados por `src/`, y sus datos se migran automáticamente.
