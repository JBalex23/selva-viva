const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT) || 4173;
const HOST = '127.0.0.1';
const ROOT_DIR = __dirname;
const DB_PATH = path.join(ROOT_DIR, 'selva_viva.db');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const CATEGORY_IMAGES = {
  'Residuos sólidos': 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80',
  'Acumulación de basura': 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80',
  'Contaminación del agua': 'https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?auto=format&fit=crop&w=800&q=80',
  'Pérdida de bosque': 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=800&q=80',
  'Tala de árboles': 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=800&q=80',
  'Incendio forestal': 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=800&q=80',
};
const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=800&q=80';

/**
 * Initializes the SQLite database schema and seeds initial sample reports if empty.
 * @returns {DatabaseSync} Initialized SQLite database instance.
 */
function initDatabase() {
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT 'Anónimo',
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      place TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'En seguimiento',
      image_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
  `);

  const { total } = db.prepare('SELECT COUNT(*) AS total FROM reports').get();
  if (total === 0) {
    const insert = db.prepare(`
      INSERT INTO reports (name, category, title, place, description, status, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insert.run(
      'Comunidad local',
      'Residuos sólidos',
      'Basura en espacios naturales',
      'Zona urbana',
      'Los residuos abandonados afectan el paisaje, la fauna y la salud de las comunidades.',
      'En seguimiento',
      CATEGORY_IMAGES['Residuos sólidos']
    );
    insert.run(
      'Vecinos del río',
      'Contaminación del agua',
      'Protejamos nuestros ríos',
      'Río y quebradas',
      'Identificar focos de contaminación es el primer paso para proteger el agua.',
      'En seguimiento',
      CATEGORY_IMAGES['Contaminación del agua']
    );
    insert.run(
      'Guardabosques',
      'Pérdida de bosque',
      'Defendamos los árboles',
      'Área forestal',
      'La tala y la degradación del bosque ponen en riesgo la biodiversidad amazónica.',
      'Requiere atención',
      CATEGORY_IMAGES['Pérdida de bosque']
    );
  }
  return db;
}

const db = initDatabase();

function getReportsPayload() {
  const reports = db.prepare(`
    SELECT id, name, category, title, place, description, status, image_url, created_at
    FROM reports
    ORDER BY id DESC
  `).all();
  const total = reports.length;
  const attended = reports.filter((r) => r.status === 'Atendida').length;
  return { reports, stats: { total, attended } };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) {
        reject(new Error('Payload demasiado grande'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function handleApi(req, res, urlPath) {
  if (urlPath === '/api/reports' && req.method === 'GET') {
    return sendJson(res, 200, getReportsPayload());
  }

  if (urlPath === '/api/reports' && req.method === 'POST') {
    readJsonBody(req)
      .then((body) => {
        const name = String(body.name || '').trim().slice(0, 80) || 'Anónimo';
        const category = String(body.category || '').trim().slice(0, 80);
        const place = String(body.place || '').trim().slice(0, 120);
        const description = String(body.description || '').trim().slice(0, 1000);

        if (!category || !place || !description) {
          return sendJson(res, 400, { error: 'Categoría, ubicación y descripción son obligatorias.' });
        }

        const title = category;
        const imageUrl = CATEGORY_IMAGES[category] || DEFAULT_IMAGE;
        const result = db.prepare(`
          INSERT INTO reports (name, category, title, place, description, status, image_url)
          VALUES (?, ?, ?, ?, ?, 'En seguimiento', ?)
        `).run(name, category, title, place, description, imageUrl);

        const created = db.prepare(`
          SELECT id, name, category, title, place, description, status, image_url, created_at
          FROM reports WHERE id = ?
        `).get(result.lastInsertRowid);

        const { stats } = getReportsPayload();
        return sendJson(res, 201, { report: created, stats });
      })
      .catch((err) => sendJson(res, 400, { error: err.message || 'Error al guardar el reporte' }));
    return;
  }

  const patchMatch = urlPath.match(/^\/api\/reports\/(\d+)$/);
  if (patchMatch && req.method === 'PATCH') {
    const id = Number(patchMatch[1]);
    const existing = db.prepare('SELECT id, status FROM reports WHERE id = ?').get(id);
    if (!existing) {
      return sendJson(res, 404, { error: 'Reporte no encontrado' });
    }
    const nextStatus = existing.status === 'Atendida' ? 'En seguimiento' : 'Atendida';
    db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(nextStatus, id);
    const updated = db.prepare(`
      SELECT id, name, category, title, place, description, status, image_url, created_at
      FROM reports WHERE id = ?
    `).get(id);
    const { stats } = getReportsPayload();
    return sendJson(res, 200, { report: updated, stats });
  }

  return sendJson(res, 404, { error: 'Ruta API no encontrada' });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath.startsWith('/api/')) {
    return handleApi(req, res, urlPath);
  }

  const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT_DIR, relPath);

  if (!filePath.startsWith(path.resolve(ROOT_DIR)) || filePath.endsWith('.db') || path.basename(filePath) === 'server.js') {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Acceso denegado');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('No encontrado');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Selva Viva con SQLite escuchando en http://localhost:${server.address().port}`);
  console.log(`Base de datos SQLite: ${DB_PATH}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
