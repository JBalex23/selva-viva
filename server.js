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

const TRASH_POOL = [
  'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Water_Pollution_with_Trash_Disposal_of_Waste_at_the_Garbage_Beach.jpg/960px-Water_Pollution_with_Trash_Disposal_of_Waste_at_the_Garbage_Beach.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Plastic_beach.jpg/960px-Plastic_beach.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Plastic_garbge_in_Bohol_2017.jpg/960px-Plastic_garbge_in_Bohol_2017.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/004_Beach_pollution_in_Tenerife_-_Atlantic_Ocean_beach_plastic_garbage_debris.jpg/960px-004_Beach_pollution_in_Tenerife_-_Atlantic_Ocean_beach_plastic_garbage_debris.jpg',
];

const WATER_POOL = [
  'https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?auto=format&fit=crop&w=800&q=80',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Boat_Ride_on_Yacuma_River.jpg/960px-Boat_Ride_on_Yacuma_River.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Amazon_River%2C_Sentinel-2.jpg/960px-Amazon_River%2C_Sentinel-2.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Water_Pollution_with_Trash_Disposal_of_Waste_at_the_Garbage_Beach.jpg/960px-Water_Pollution_with_Trash_Disposal_of_Waste_at_the_Garbage_Beach.jpg',
];

const FOREST_POOL = [
  'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=800&q=80',
  'https://upload.wikimedia.org/wikipedia/commons/b/b1/DeforestationinBrazil2.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Newly_deforested_areas_near_Iber%C3%AA%2C_Brazil.jpg/960px-Newly_deforested_areas_near_Iber%C3%AA%2C_Brazil.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Cutted_trees_slovakia.JPG/960px-Cutted_trees_slovakia.JPG',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Epping_Forest_High_Beach_Essex_England_-_Cut_logs_and_tree_stump.jpg/960px-Epping_Forest_High_Beach_Essex_England_-_Cut_logs_and_tree_stump.jpg',
];

const FIRE_POOL = [
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Big_tropical_forest_fire.jpg/960px-Big_tropical_forest_fire.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Queimada_em_Canutama%2C_AM%2C_%C3%A1s_margens_da_Rodovia_Transamaz%C3%B4nica_Activelly_burning_fire_yesterday_at_Canutama%2C_along_Transamaz%C3%B4nica_%22highway%22_%2848551456541%29.jpg/960px-Queimada_em_Canutama%2C_AM%2C_%C3%A1s_margens_da_Rodovia_Transamaz%C3%B4nica_Activelly_burning_fire_yesterday_at_Canutama%2C_along_Transamaz%C3%B4nica_%22highway%22_%2848551456541%29.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Trees_torching_-_High_Park_Wildfire.jpg/960px-Trees_torching_-_High_Park_Wildfire.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/20190812-amazon.jpg/960px-20190812-amazon.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Smoke_cloud_from_fires_in_Amazonia_%28Copernicus%29.jpg/960px-Smoke_cloud_from_fires_in_Amazonia_%28Copernicus%29.jpg',
];

const GENERAL_POOL = [
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Floresta_Amazonica_%28Marcos_RM_Campos%29.jpg/960px-Floresta_Amazonica_%28Marcos_RM_Campos%29.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Lascar_Exuberant_vegetation_%28Montane_rainforests_biome%29_%284460864208%29.jpg/960px-Lascar_Exuberant_vegetation_%28Montane_rainforests_biome%29_%284460864208%29.jpg',
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Amazon_Rainforest_%28MODIS_2022-01-05%29.jpg/960px-Amazon_Rainforest_%28MODIS_2022-01-05%29.jpg',
];

const CATEGORY_POOLS = {
  'Residuos sólidos': TRASH_POOL,
  'Acumulación de basura': TRASH_POOL,
  'Contaminación del agua': WATER_POOL,
  'Pérdida de bosque': FOREST_POOL,
  'Tala de árboles': FOREST_POOL,
  'Incendio forestal': FIRE_POOL,
  'Otro problema': GENERAL_POOL,
};

const CONTEXT_KEYWORD_RULES = [
  { pattern: /petr[oó]leo|aceite|combustible|derrame/, query: 'oil spill water river pollution', pool: WATER_POOL },
  { pattern: /miner[ií]a|oro|draga|mercurio/, query: 'illegal gold mining amazon deforestation', pool: FOREST_POOL },
  { pattern: /fuego|incendio|humo|quema|llamas/, query: 'amazon wildfire burning trees smoke', pool: FIRE_POOL },
  { pattern: /basura|pl[aá]stico|residuo|botella|desecho|llanta|neum[aá]tico/, query: 'plastic waste trash pollution nature', pool: TRASH_POOL },
  { pattern: /r[ií]o|agua|quebrada|laguna|arroyo|contamin/, query: 'polluted river water amazon', pool: WATER_POOL },
  { pattern: /tala|[aá]rbol|deforest|madera|tronco|bosque/, query: 'deforestation logging cut trees rainforest', pool: FOREST_POOL },
  { pattern: /fauna|animal|ave|mono|jaguar|selva/, query: 'amazon rainforest biodiversity wildlife', pool: GENERAL_POOL },
];

/**
 * Builds a search query and fallback pool matched to the report's category, place, and description.
 * @param {{ category: string, place: string, description: string }} report
 * @returns {{ searchQuery: string, pool: string[] }}
 */
function resolveImageContext(report) {
  const text = `${report.category} ${report.place} ${report.description}`.toLowerCase();
  const basePool = CATEGORY_POOLS[report.category] || GENERAL_POOL;

  for (const rule of CONTEXT_KEYWORD_RULES) {
    if (rule.pattern.test(text)) {
      const mergedPool = Array.from(new Set([...basePool, ...rule.pool]));
      return { searchQuery: rule.query, pool: mergedPool };
    }
  }

  return { searchQuery: 'amazon rainforest nature conservation', pool: basePool };
}

/**
 * Queries Wikimedia Commons for a fresh contextual JPEG photo not yet used in SQLite.
 * @param {string} query
 * @param {Set<string>} usedUrls
 * @returns {Promise<string|null>}
 */
async function fetchUniqueContextualPhoto(query, usedUrls) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch='
      + encodeURIComponent(query)
      + '&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960';
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'SelvaVivaBot/1.0 (https://github.com/JBalex23/selva-viva)' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = Object.values(data.query?.pages || {});
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      const title = (p.title || '').toLowerCase();
      if (!info || info.mime !== 'image/jpeg' || info.width < 600 || !info.thumburl) continue;
      if (/diagram|chart|map|graph|logo|flag|190\d|191\d|192\d|193\d/.test(title)) continue;
      const cleanUrl = info.thumburl.split('?')[0];
      if (!usedUrls.has(cleanUrl)) {
        return cleanUrl;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Selects a non-repeating image URL relevant to the report context.
 * Prefers unused curated category/context images, then fresh Wikimedia Commons matches.
 * @param {DatabaseSync} database
 * @param {{ category: string, place: string, description: string }} report
 * @returns {Promise<string>}
 */
async function selectContextualImage(database, report) {
  const existingRows = database.prepare('SELECT image_url FROM reports ORDER BY id ASC').all();
  const usedUrls = new Set(existingRows.map((row) => row.image_url));
  const { searchQuery, pool } = resolveImageContext(report);

  const unusedFromPool = pool.find((url) => !usedUrls.has(url));
  if (unusedFromPool) {
    return unusedFromPool;
  }

  const freshFromApi = await fetchUniqueContextualPhoto(searchQuery, usedUrls);
  if (freshFromApi) {
    return freshFromApi;
  }

  const allCurated = Array.from(new Set([...pool, ...GENERAL_POOL, ...WATER_POOL, ...FOREST_POOL, ...TRASH_POOL, ...FIRE_POOL]));
  const unusedAny = allCurated.find((url) => !usedUrls.has(url));
  if (unusedAny) {
    return unusedAny;
  }

  // Fallback to the least-recently-used image in the matched pool if every pool option is exhausted.
  const usageCounts = new Map(pool.map((url) => [url, 0]));
  for (const row of existingRows) {
    if (usageCounts.has(row.image_url)) {
      usageCounts.set(row.image_url, usageCounts.get(row.image_url) + 1);
    }
  }
  return pool.slice().sort((a, b) => (usageCounts.get(a) || 0) - (usageCounts.get(b) || 0))[0];
}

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
      TRASH_POOL[0]
    );
    insert.run(
      'Vecinos del río',
      'Contaminación del agua',
      'Protejamos nuestros ríos',
      'Río y quebradas',
      'Identificar focos de contaminación es el primer paso para proteger el agua.',
      'En seguimiento',
      WATER_POOL[0]
    );
    insert.run(
      'Guardabosques',
      'Pérdida de bosque',
      'Defendamos los árboles',
      'Área forestal',
      'La tala y la degradación del bosque ponen en riesgo la biodiversidad amazónica.',
      'Requiere atención',
      FOREST_POOL[0]
    );
  }

  deduplicateExistingImages(db);
  return db;
}

/**
 * Ensures pre-existing rows in SQLite do not share duplicate image URLs.
 * @param {DatabaseSync} database
 */
function deduplicateExistingImages(database) {
  const rows = database.prepare('SELECT id, category, place, description, image_url FROM reports ORDER BY id ASC').all();
  const seen = new Set();
  const allCurated = Array.from(new Set([...TRASH_POOL, ...WATER_POOL, ...FOREST_POOL, ...FIRE_POOL, ...GENERAL_POOL]));
  const updateStmt = database.prepare('UPDATE reports SET image_url = ? WHERE id = ?');

  for (const row of rows) {
    if (!seen.has(row.image_url)) {
      seen.add(row.image_url);
      continue;
    }
    const { pool } = resolveImageContext(row);
    const replacement = pool.find((url) => !seen.has(url)) || allCurated.find((url) => !seen.has(url));
    if (replacement) {
      updateStmt.run(replacement, row.id);
      seen.add(replacement);
    }
  }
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
      .then(async (body) => {
        const name = String(body.name || '').trim().slice(0, 80) || 'Anónimo';
        const category = String(body.category || '').trim().slice(0, 80);
        const place = String(body.place || '').trim().slice(0, 120);
        const description = String(body.description || '').trim().slice(0, 1000);

        if (!category || !place || !description) {
          return sendJson(res, 400, { error: 'Categoría, ubicación y descripción son obligatorias.' });
        }

        const title = category;
        const imageUrl = await selectContextualImage(db, { category, place, description });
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
