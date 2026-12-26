#!/usr/bin/env node
/* ============================================================
   NEXUS 2.0 · Servidor estático de desarrollo (sin dependencias)
   Sirve la carpeta src/ en http://localhost:1420 para el modo web
   y para `tauri dev`. No se usa en la app empaquetada.
   Uso: node tools/dev-server.mjs [puerto]
   ============================================================ */
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(__dirname, '..', 'src');
const PORT = Number(process.argv[2] || process.env.PORT || 1420);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, 'Método no permitido', { Allow: 'GET, HEAD' });
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname);
    } catch {
      send(res, 400, 'Solicitud no válida');
      return;
    }
    if (pathname === '/') pathname = '/index.html';

    // Normaliza y garantiza que la ruta resuelta permanezca dentro de src/
    const relative = normalize(pathname).replace(/^([/\\])+/, '');
    const filePath = resolve(ROOT, relative);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
      send(res, 403, 'Acceso denegado');
      return;
    }

    let info;
    try {
      info = await stat(filePath);
      if (info.isDirectory()) {
        info = await stat(join(filePath, 'index.html'));
      }
    } catch {
      send(res, 404, 'Recurso no encontrado');
      return;
    }

    const finalPath = info.isDirectory() ? join(filePath, 'index.html') : filePath;
    const type = MIME[extname(finalPath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(finalPath).on('error', () => { if (!res.headersSent) send(res, 500, 'Error de lectura'); else res.destroy(); }).pipe(res);
  } catch (error) {
    console.error('NEXUS dev-server:', error);
    if (!res.headersSent) send(res, 500, 'Error interno del servidor');
    else res.destroy();
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${PORT} ya está en uso. Cierra el proceso que lo ocupa o ejecuta: node tools/dev-server.mjs ${PORT + 1}`);
  } else {
    console.error('No se pudo iniciar el servidor de desarrollo:', error.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`NEXUS 2.0 · modo web disponible en http://localhost:${PORT}`);
  console.log(`Sirviendo: ${ROOT}`);
});
