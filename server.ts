import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';
const BUCKET = 'qualilact-imagenes';

const useSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);
const supabase: SupabaseClient | null = useSupabase
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

interface SessionUser {
  id: number;
  nombre_usuario: string;
  rol: 'ADMINISTRADOR' | 'OPERARIO';
}

interface StoredUser extends SessionUser {
  contrasena: string;
}

interface StationCatalogItem {
  codigo: string;
  nombre: string;
  asesor: string;
}

interface StoredImage {
  dataUrl: string;
  mime: string;
}

// ── In-memory fallback store (used when SUPABASE_URL / SUPABASE_KEY are unset) ──
const sessions = new Map<string, SessionUser>();
const memImages = new Map<string, StoredImage>();

let nextUserId = 3;
let nextRutaId = 5;
let nextTransId = 4;
let nextSegEstId = 3;
let nextAcompId = 2;
let nextContraId = 2;

const memUsers: StoredUser[] = [
  {
    id: 1,
    nombre_usuario: 'admin',
    rol: 'ADMINISTRADOR',
    contrasena: bcrypt.hashSync('admin123', 10),
  },
  {
    id: 2,
    nombre_usuario: 'operario',
    rol: 'OPERARIO',
    contrasena: bcrypt.hashSync('operario123', 10),
  },
];

let memCatalogo: StationCatalogItem[] = [
  { codigo: '6008', nombre: 'LA JAGUA', asesor: 'JUAN ORTEGA' },
  { codigo: '6012', nombre: 'EL PARAÍSO', asesor: 'JUAN ORTEGA' },
  { codigo: '6044', nombre: 'SAN ANTONIO', asesor: 'MARÍA GÓMEZ' },
  { codigo: '6085', nombre: 'LUCERITO', asesor: 'JUAN ORTEGA' },
  { codigo: '6102', nombre: 'LA PRADERA', asesor: 'CARLOS RÍOS' },
  { codigo: '6119', nombre: 'VILLA NUEVA', asesor: 'MARÍA GÓMEZ' },
];

const memRutas: Record<string, any>[] = [
  {
    id: 1,
    fecha: '05/05/2026',
    ruta: 'ENTRERIOS',
    placa: 'SXX123',
    conductor: 'CARLOS MENDOZA',
    volumen_declarado: 8400,
    vol_estaciones: 8400,
    diferencia: 0,
    solidos_ruta: 12.85,
    crioscopia_ruta: -0.541,
    st_pond: 12.84,
    ic_pond: -0.540,
    num_estaciones: 2,
    guardado_en: '05/05/2026 08:15',
    fotos_json: [],
    usuario_login: 'admin',
    estaciones_json: [
      { codigo: '6085', grasa: 3.82, solidos: 12.90, proteina: 3.31, crioscopia: '-0.542', volumen: 4500, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
      { codigo: '6008', grasa: 3.74, solidos: 12.77, proteina: 3.25, crioscopia: '-0.538', volumen: 3900, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
    ],
  },
  {
    id: 2,
    fecha: '06/05/2026',
    ruta: 'SANTAROSA',
    placa: 'WKL456',
    conductor: 'LUIS FERNANDO RUIZ',
    volumen_declarado: 6200,
    vol_estaciones: 6150,
    diferencia: -50,
    solidos_ruta: 12.42,
    crioscopia_ruta: -0.526,
    st_pond: 12.45,
    ic_pond: -0.528,
    num_estaciones: 2,
    guardado_en: '06/05/2026 09:40',
    fotos_json: [],
    usuario_login: 'operario',
    estaciones_json: [
      { codigo: '6012', grasa: 3.45, solidos: 12.35, proteina: 3.12, crioscopia: '-0.524', volumen: 3150, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: 1.8, obs: 'POSIBLE AGUA ADICIONADA' },
      { codigo: '6044', grasa: 3.60, solidos: 12.56, proteina: 3.20, crioscopia: '-0.532', volumen: 3000, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
    ],
  },
  {
    id: 3,
    fecha: '08/05/2026',
    ruta: 'BELMIRA',
    placa: 'TRM789',
    conductor: 'ANDRÉS RAMÍREZ',
    volumen_declarado: 7500,
    vol_estaciones: 7500,
    diferencia: 0,
    solidos_ruta: 12.95,
    crioscopia_ruta: -0.544,
    st_pond: 12.94,
    ic_pond: -0.543,
    num_estaciones: 2,
    guardado_en: '08/05/2026 07:50',
    fotos_json: [],
    usuario_login: 'admin',
    estaciones_json: [
      { codigo: '6102', grasa: 3.92, solidos: 13.02, proteina: 3.36, crioscopia: '-0.545', volumen: 4000, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
      { codigo: '6119', grasa: 3.78, solidos: 12.85, proteina: 3.28, crioscopia: '-0.541', volumen: 3500, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
    ],
  },
  {
    id: 4,
    fecha: '10/05/2026',
    ruta: 'ENTRERIOS',
    placa: 'SXX123',
    conductor: 'CARLOS MENDOZA',
    volumen_declarado: 9100,
    vol_estaciones: 9100,
    diferencia: 0,
    solidos_ruta: 12.78,
    crioscopia_ruta: -0.539,
    st_pond: 12.79,
    ic_pond: -0.540,
    num_estaciones: 2,
    guardado_en: '10/05/2026 08:25',
    fotos_json: [],
    usuario_login: 'admin',
    estaciones_json: [
      { codigo: '6085', grasa: 3.79, solidos: 12.81, proteina: 3.29, crioscopia: '-0.540', volumen: 5100, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
      { codigo: '6008', grasa: 3.72, solidos: 12.76, proteina: 3.24, crioscopia: '-0.539', volumen: 4000, alcohol: '-', cloruros: '-', neutralizantes: '-', agua_pct: null, obs: '' },
    ],
  },
];

const memTransuiza: Record<string, any>[] = [
  {
    id: 1,
    fecha: '05/05/2026',
    ruta: 'ENTRERIOS',
    placa: 'TSZ101',
    st_carrotanque: 12.90,
    solidos_ruta: 12.75,
    grasa_muestra: 3.76,
    proteina_muestra: 3.28,
    diferencia_solidos: 0.15,
    guardado_en: '05/05/2026 11:20',
    fotos_json: [],
    usuario_login: 'admin',
  },
  {
    id: 2,
    fecha: '07/05/2026',
    ruta: 'ENTRERIOS',
    placa: 'TSZ204',
    st_carrotanque: 13.15,
    solidos_ruta: 12.48,
    grasa_muestra: 3.55,
    proteina_muestra: 3.18,
    diferencia_solidos: 0.67,
    guardado_en: '07/05/2026 13:05',
    fotos_json: [],
    usuario_login: 'operario',
  },
  {
    id: 3,
    fecha: '09/05/2026',
    ruta: 'ENTRERIOS',
    placa: 'TSZ101',
    st_carrotanque: 12.82,
    solidos_ruta: 12.70,
    grasa_muestra: 3.70,
    proteina_muestra: 3.25,
    diferencia_solidos: 0.12,
    guardado_en: '09/05/2026 10:45',
    fotos_json: [],
    usuario_login: 'admin',
  },
];

const memSegEstaciones: Record<string, any>[] = [
  {
    id: 1,
    fecha: '06/05/2026',
    seg_codigo: '6085',
    seg_quien_trajo: '',
    ruta: '',
    seg_responsable: '',
    seg_id_muestra: '',
    seg_grasa: 3.81,
    seg_st: 12.88,
    seg_proteina: 3.30,
    seg_ic: -0.541,
    seg_agua: null,
    seg_alcohol: 'NEGATIVO (−)',
    seg_cloruros: 'NEGATIVO (−)',
    seg_neutralizantes: 'NEGATIVO (−)',
    seg_observaciones: 'MUESTRA EN PARÁMETRO',
    guardado_en: '06/05/2026 14:10',
    fotos_json: [],
    usuario_login: 'admin',
  },
  {
    id: 2,
    fecha: '08/05/2026',
    seg_codigo: '6012',
    seg_quien_trajo: '',
    ruta: '',
    seg_responsable: '',
    seg_id_muestra: '',
    seg_grasa: 3.40,
    seg_st: 12.30,
    seg_proteina: 3.10,
    seg_ic: -0.522,
    seg_agua: 2.10,
    seg_alcohol: 'NEGATIVO (−)',
    seg_cloruros: 'NEGATIVO (−)',
    seg_neutralizantes: 'NEGATIVO (−)',
    seg_observaciones: 'SEGUIMIENTO POR BAJO ST',
    guardado_en: '08/05/2026 15:30',
    fotos_json: [],
    usuario_login: 'operario',
  },
];

const memAcompanamientos: Record<string, any>[] = [
  {
    id: 1,
    fecha: '07/05/2026',
    seg_codigo: '',
    seg_quien_trajo: 'JUAN ORTEGA',
    ruta: 'SANTAROSA',
    seg_responsable: '',
    vol_declarado: 5000,
    vol_muestras: 5000,
    diferencia_vol: 0,
    solidos_ruta: 12.74,
    crioscopia_ruta: -0.538,
    st_pond: 12.75,
    ic_pond: -0.539,
    guardado_en: '07/05/2026 16:00',
    fotos_json: [],
    usuario_login: 'admin',
    muestras_json: [
      {
        ID: '6085',
        _volumen: 2800,
        _grasa: 3.78,
        _st: 12.82,
        _proteina: 3.29,
        _ic: -0.540,
        _agua: null,
        _alcohol: 'NEGATIVO (−)',
        _cloruros: 'NEGATIVO (−)',
        _neutralizantes: 'NEGATIVO (−)',
        _obs: '',
      },
      {
        ID: '6008',
        _volumen: 2200,
        _grasa: 3.69,
        _st: 12.66,
        _proteina: 3.22,
        _ic: -0.537,
        _agua: null,
        _alcohol: 'NEGATIVO (−)',
        _cloruros: 'NEGATIVO (−)',
        _neutralizantes: 'NEGATIVO (−)',
        _obs: '',
      },
    ],
  },
];

const memContramuestras: Record<string, any>[] = [
  {
    id: 1,
    fecha: '09/05/2026',
    seg_codigo: '',
    seg_quien_trajo: '',
    ruta: '',
    seg_responsable: 'MARÍA GÓMEZ',
    seg_id_muestra: '6044',
    guardado_en: '09/05/2026 11:50',
    fotos_json: [],
    usuario_login: 'admin',
    muestras_json: [
      {
        ID: '6044',
        _proveedor: 'FINCA EL ROBLE',
        _grasa: 3.65,
        _st: 12.68,
        _proteina: 3.24,
        _ic: -0.539,
        _agua: null,
        _alcohol: 'NEGATIVO (−)',
        _cloruros: 'NEGATIVO (−)',
        _neutralizantes: 'NEGATIVO (−)',
        _obs: 'CONTRAMUESTRA VERIFICADA',
      },
    ],
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────
function safeInt(v: any): number | null {
  if (v === null || v === undefined || v === '') return null;
  const f = Number(String(v).replace(',', '.'));
  return Number.isFinite(f) ? Math.round(f) : null;
}

function safeFloat(v: any): number | null {
  if (v === null || v === undefined || v === '') return null;
  const f = Number(String(v).replace(',', '.'));
  return Number.isFinite(f) ? f : null;
}

function isBcryptHash(val: string): boolean {
  return Boolean(val && /^\$2[aby]\$/.test(val) && val.length >= 59);
}

function parseJsonArray(raw: any): any[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function storeImages(
  images: Array<{ name: string; dataUrl: string }> | undefined,
  prefix: string
): Promise<string[]> {
  if (!images || images.length === 0) return [];
  const saved: string[] = [];
  const safePrefix = (prefix || 'X').toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
  const ts = Date.now();

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    if (!img?.dataUrl) continue;
    const extRaw = (img.name?.split('.').pop() || 'jpg').toLowerCase();
    const ext = ['jpg', 'jpeg', 'png', 'webp'].includes(extRaw) ? extRaw : 'jpg';
    const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
    const imgPath = `${safePrefix}/${ts}_${i + 1}.${ext}`;

    if (useSupabase && supabase) {
      try {
        const base64Part = img.dataUrl.split(',')[1] || '';
        const buf = Buffer.from(base64Part, 'base64');
        const { error } = await supabase.storage.from(BUCKET).upload(imgPath, buf, {
          contentType: mime,
          upsert: true,
        });
        if (!error) {
          saved.push(imgPath);
        }
      } catch {
        // skip failed upload
      }
    } else {
      const key = `${safePrefix}_${ts}_${i + 1}.${ext}`;
      memImages.set(key, { dataUrl: img.dataUrl, mime });
      saved.push(key);
    }
  }
  return saved;
}

async function resolveImageUrl(imgPath: string): Promise<string | null> {
  if (!imgPath) return null;
  if (imgPath.startsWith('data:') || imgPath.startsWith('http')) return imgPath;
  if (useSupabase && supabase) {
    try {
      const { data } = await supabase.storage.from(BUCKET).createSignedUrl(imgPath, 3600);
      return data?.signedUrl || null;
    } catch {
      return null;
    }
  }
  const stored = memImages.get(imgPath);
  return stored ? stored.dataUrl : null;
}

function getAuthUser(req: Request): SessionUser | null {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'No autenticado' });
    return;
  }
  (req as any).user = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'No autenticado' });
    return;
  }
  if (user.rol !== 'ADMINISTRADOR') {
    res.status(403).json({ error: 'Acceso restringido a administradores' });
    return;
  }
  (req as any).user = user;
  next();
}

// ── Express app ──────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Status
app.get('/api/status', (_req, res) => {
  res.json({ mode: useSupabase ? 'supabase' : 'memory' });
});

// Auth
app.post('/api/auth/login', async (req, res) => {
  try {
    const usuario = String(req.body?.usuario || '').trim();
    const contrasena = String(req.body?.contrasena || '');
    if (!usuario || !contrasena) {
      res.status(400).json({ error: 'Usuario o contraseña incorrectos. Verifique sus credenciales.' });
      return;
    }

    let userDb: StoredUser | null = null;
    if (useSupabase && supabase) {
      const { data, error } = await supabase
        .from('usuarios_app')
        .select('*')
        .eq('nombre_usuario', usuario)
        .limit(1);
      if (error) throw error;
      userDb = (data?.[0] as StoredUser) || null;
    } else {
      userDb = memUsers.find((u) => u.nombre_usuario === usuario) || null;
    }

    let pwdOk = false;
    if (userDb) {
      const stored = userDb.contrasena || '';
      if (isBcryptHash(stored)) {
        pwdOk = bcrypt.compareSync(contrasena, stored);
      } else if (contrasena === stored) {
        pwdOk = true;
        const newHash = bcrypt.hashSync(contrasena, 10);
        if (useSupabase && supabase) {
          await supabase.from('usuarios_app').update({ contrasena: newHash }).eq('id', userDb.id);
        } else {
          userDb.contrasena = newHash;
        }
      }
    }

    if (!pwdOk || !userDb) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos. Verifique sus credenciales.' });
      return;
    }

    const sessionUser: SessionUser = {
      id: userDb.id,
      nombre_usuario: userDb.nombre_usuario,
      rol: userDb.rol === 'ADMINISTRADOR' ? 'ADMINISTRADOR' : 'OPERARIO',
    };
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, sessionUser);

    res.json({ user: sessionUser, token, mode: useSupabase ? 'supabase' : 'memory' });
  } catch (err: any) {
    res.status(500).json({ error: `Error de conexión: ${err?.message || err}` });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: (req as any).user, mode: useSupabase ? 'supabase' : 'memory' });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

// ── Catálogo de Estaciones ───────────────────────────────────────────────────
app.get('/api/catalogo', requireAuth, async (_req, res) => {
  try {
    if (useSupabase && supabase) {
      const { data, error } = await supabase
        .from('estaciones_catalogo')
        .select('codigo,nombre,asesor')
        .order('codigo');
      if (error) throw error;
      const rows = (data || []).map((r: any) => ({
        codigo: String(r.codigo || '').trim(),
        nombre: String(r.nombre || '').trim().toUpperCase(),
        asesor: String(r.asesor || '').trim().toUpperCase(),
      }));
      res.json(rows);
      return;
    }
    const sorted = [...memCatalogo].sort((a, b) => a.codigo.localeCompare(b.codigo));
    res.json(sorted);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al cargar catálogo' });
  }
});

app.post('/api/catalogo', requireAuth, async (req, res) => {
  try {
    const codigo = String(req.body?.codigo || '').trim().toUpperCase();
    const nombre = String(req.body?.nombre || '').trim().toUpperCase();
    const asesor = String(req.body?.asesor || '').trim().toUpperCase();
    if (!codigo || !nombre) {
      res.status(400).json({ error: 'CÓDIGO y NOMBRE son obligatorios.' });
      return;
    }

    if (useSupabase && supabase) {
      const { data: existing } = await supabase
        .from('estaciones_catalogo')
        .select('codigo')
        .eq('codigo', codigo);
      if (existing && existing.length > 0) {
        res.status(409).json({ error: `El código ${codigo} ya existe en el catálogo.` });
        return;
      }
      const { error } = await supabase
        .from('estaciones_catalogo')
        .insert({ codigo, nombre, asesor });
      if (error) throw error;
      res.json({ codigo, nombre, asesor });
      return;
    }

    if (memCatalogo.some((c) => c.codigo.toUpperCase() === codigo)) {
      res.status(409).json({ error: `El código ${codigo} ya existe en el catálogo.` });
      return;
    }
    memCatalogo.push({ codigo, nombre, asesor });
    res.json({ codigo, nombre, asesor });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al agregar estación' });
  }
});

app.put('/api/catalogo/bulk', requireAdmin, async (req, res) => {
  try {
    const items: StationCatalogItem[] = (Array.isArray(req.body?.items) ? req.body.items : [])
      .map((r: any) => ({
        codigo: String(r.codigo || '').trim().toUpperCase(),
        nombre: String(r.nombre || '').trim().toUpperCase(),
        asesor: String(r.asesor || '').trim().toUpperCase(),
      }))
      .filter((r: StationCatalogItem) => r.codigo && r.nombre);

    if (useSupabase && supabase) {
      if (items.length > 0) {
        const { error } = await supabase
          .from('estaciones_catalogo')
          .upsert(items, { onConflict: 'codigo' });
        if (error) throw error;
      }
      res.json({ ok: true, count: items.length });
      return;
    }

    const map = new Map(memCatalogo.map((c) => [c.codigo.toUpperCase(), c]));
    for (const item of items) {
      map.set(item.codigo, item);
    }
    memCatalogo = Array.from(map.values());
    res.json({ ok: true, count: items.length });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al importar catálogo' });
  }
});

app.patch('/api/catalogo/:codigo', requireAdmin, async (req, res) => {
  try {
    const origCodigo = decodeURIComponent(String(req.params.codigo)).trim().toUpperCase();
    const codigo = String(req.body?.codigo || '').trim().toUpperCase();
    const nombre = String(req.body?.nombre || '').trim().toUpperCase();
    const asesor = String(req.body?.asesor || '').trim().toUpperCase();
    if (!codigo || !nombre) {
      res.status(400).json({ error: 'CÓDIGO y NOMBRE son obligatorios.' });
      return;
    }

    if (useSupabase && supabase) {
      const { error } = await supabase
        .from('estaciones_catalogo')
        .update({ codigo, nombre, asesor })
        .eq('codigo', origCodigo);
      if (error) throw error;
      res.json({ codigo, nombre, asesor });
      return;
    }

    const idx = memCatalogo.findIndex((c) => c.codigo.toUpperCase() === origCodigo);
    if (idx === -1) {
      res.status(404).json({ error: 'Estación no encontrada' });
      return;
    }
    memCatalogo[idx] = { codigo, nombre, asesor };
    res.json(memCatalogo[idx]);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al actualizar estación' });
  }
});

app.delete('/api/catalogo/:codigo', requireAdmin, async (req, res) => {
  try {
    const codigo = decodeURIComponent(String(req.params.codigo)).trim().toUpperCase();
    if (useSupabase && supabase) {
      const { error } = await supabase.from('estaciones_catalogo').delete().eq('codigo', codigo);
      if (error) throw error;
      res.json({ ok: true });
      return;
    }
    memCatalogo = memCatalogo.filter((c) => c.codigo.toUpperCase() !== codigo);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al eliminar estación' });
  }
});

// ── Historial (RUTAS + TRANSUIZA) ────────────────────────────────────────────
app.get('/api/historial', requireAuth, async (_req, res) => {
  try {
    let rutas: any[] = [];
    let trans: any[] = [];

    if (useSupabase && supabase) {
      const [rRes, tRes] = await Promise.all([
        supabase.from('v_rutas').select('*').order('id'),
        supabase.from('transuiza').select('*').order('id'),
      ]);
      if (rRes.error) throw rRes.error;
      if (tRes.error) throw tRes.error;
      rutas = rRes.data || [];
      trans = tRes.data || [];
    } else {
      rutas = memRutas;
      trans = memTransuiza;
    }

    const rows: any[] = [];
    for (const r of rutas) {
      const fotos = parseJsonArray(r.fotos_json);
      const fotos_urls = (await Promise.all(fotos.map((p: string) => resolveImageUrl(p)))).filter(Boolean);
      rows.push({
        _db_id: r.id,
        _db_table: 'rutas',
        tipo_seguimiento: 'RUTAS',
        fecha: r.fecha || '',
        ruta: r.ruta || '',
        placa: r.placa || '',
        conductor: r.conductor || '',
        volumen_declarado: r.volumen_declarado ?? null,
        vol_estaciones: r.vol_estaciones ?? null,
        diferencia: r.diferencia ?? null,
        solidos_ruta: r.solidos_ruta ?? null,
        crioscopia_ruta: r.crioscopia_ruta ?? null,
        st_pond: r.st_pond ?? null,
        ic_pond: r.ic_pond ?? null,
        num_estaciones: r.num_estaciones ?? null,
        guardado_en: r.guardado_en || '',
        st_carrotanque: null,
        grasa_muestra: null,
        proteina_muestra: null,
        diferencia_solidos: null,
        estaciones: parseJsonArray(r.estaciones_json),
        fotos,
        fotos_urls,
      });
    }
    for (const r of trans) {
      const fotos = parseJsonArray(r.fotos_json);
      const fotos_urls = (await Promise.all(fotos.map((p: string) => resolveImageUrl(p)))).filter(Boolean);
      rows.push({
        _db_id: r.id,
        _db_table: 'transuiza',
        tipo_seguimiento: 'TRANSUIZA',
        fecha: r.fecha || '',
        ruta: r.ruta || 'ENTRERIOS',
        placa: r.placa || '',
        conductor: '',
        volumen_declarado: null,
        vol_estaciones: null,
        diferencia: null,
        solidos_ruta: r.solidos_ruta ?? null,
        crioscopia_ruta: null,
        st_pond: null,
        ic_pond: null,
        num_estaciones: null,
        guardado_en: r.guardado_en || '',
        st_carrotanque: r.st_carrotanque ?? null,
        grasa_muestra: r.grasa_muestra ?? null,
        proteina_muestra: r.proteina_muestra ?? null,
        diferencia_solidos: r.diferencia_solidos ?? null,
        estaciones: [],
        fotos,
        fotos_urls,
      });
    }
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al cargar historial' });
  }
});

app.post('/api/historial', requireAuth, async (req, res) => {
  try {
    const user: SessionUser = (req as any).user;
    const body = req.body || {};
    const tipo = String(body.tipo_seguimiento || 'RUTAS').toUpperCase();

    if (tipo === 'TRANSUIZA') {
      const prefix = `TRANS_${(body.placa || 'SIN_PLACA').toUpperCase()}`;
      const fotos = await storeImages(body.images, prefix);
      const payload = {
        fecha: body.fecha || '',
        ruta: 'ENTRERIOS',
        placa: String(body.placa || '').toUpperCase().trim(),
        st_carrotanque: safeFloat(body.st_carrotanque),
        solidos_ruta: safeFloat(body.solidos_ruta),
        grasa_muestra: safeFloat(body.grasa_muestra),
        proteina_muestra: safeFloat(body.proteina_muestra),
        diferencia_solidos: safeFloat(body.diferencia_solidos),
        guardado_en: body.guardado_en || '',
        fotos_json: fotos,
        usuario_login: user.nombre_usuario,
      };
      if (useSupabase && supabase) {
        const { data, error } = await supabase.from('transuiza').insert(payload).select('id');
        if (error) throw error;
        res.json({ id: data?.[0]?.id });
        return;
      }
      const id = nextTransId++;
      memTransuiza.push({ id, ...payload });
      res.json({ id });
      return;
    }

    // RUTAS
    const prefix = `RUTAS_${(body.placa || 'SIN_PLACA').toUpperCase()}`;
    const fotos = await storeImages(body.images, prefix);
    const estaciones = Array.isArray(body.estaciones) ? body.estaciones : [];
    const headerPayload = {
      fecha: body.fecha || '',
      ruta: String(body.ruta || '').toUpperCase().trim(),
      placa: String(body.placa || '').toUpperCase().trim(),
      conductor: String(body.conductor || '').toUpperCase().trim(),
      volumen_declarado: safeInt(body.volumen_declarado),
      vol_estaciones: safeInt(body.vol_estaciones),
      diferencia: safeInt(body.diferencia),
      solidos_ruta: safeFloat(body.solidos_ruta),
      crioscopia_ruta: safeFloat(body.crioscopia_ruta),
      st_pond: safeFloat(body.st_pond),
      ic_pond: safeFloat(body.ic_pond),
      num_estaciones: estaciones.length,
      guardado_en: body.guardado_en || '',
      fotos_json: fotos,
      usuario_login: user.nombre_usuario,
    };

    if (useSupabase && supabase) {
      const { data, error } = await supabase.from('rutas').insert(headerPayload).select('id');
      if (error) throw error;
      const rutaId = data?.[0]?.id;
      if (rutaId && estaciones.length > 0) {
        const detRows = estaciones.map((e: any, idx: number) => ({
          ruta_id: rutaId,
          orden: idx + 1,
          codigo: e.codigo || null,
          grasa: safeFloat(e.grasa),
          solidos: safeFloat(e.solidos),
          proteina: safeFloat(e.proteina),
          crioscopia: safeFloat(e.crioscopia),
          volumen: safeInt(e.volumen),
          alcohol: e.alcohol || 'N/A',
          cloruros: e.cloruros || 'N/A',
          neutralizantes: e.neutralizantes || 'N/A',
          agua_pct: safeFloat(e.agua_pct),
          obs: e.obs || null,
        }));
        const { error: detErr } = await supabase.from('rutas_estaciones').insert(detRows);
        if (detErr) throw detErr;
      }
      res.json({ id: rutaId });
      return;
    }

    const id = nextRutaId++;
    memRutas.push({ id, ...headerPayload, estaciones_json: estaciones });
    res.json({ id });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al guardar registro' });
  }
});

app.patch('/api/historial/:table/:id', requireAdmin, async (req, res) => {
  try {
    const table = String(req.params.table);
    const id = Number(req.params.id);
    const vals = req.body || {};

    if (table === 'rutas') {
      const head: Record<string, any> = {
        fecha: vals.fecha,
        ruta: String(vals.ruta || '').toUpperCase().trim(),
        placa: String(vals.placa || '').toUpperCase().trim(),
        conductor: String(vals.conductor || '').toUpperCase().trim(),
        volumen_declarado: safeInt(vals.volumen_declarado),
        vol_estaciones: safeInt(vals.vol_estaciones),
        diferencia: safeInt(vals.diferencia),
        solidos_ruta: safeFloat(vals.solidos_ruta),
        crioscopia_ruta: safeFloat(vals.crioscopia_ruta),
        st_pond: safeFloat(vals.st_pond),
        ic_pond: safeFloat(vals.ic_pond),
        num_estaciones: Array.isArray(vals.estaciones) ? vals.estaciones.length : safeInt(vals.num_estaciones),
      };
      if (useSupabase && supabase) {
        const { error } = await supabase.from('rutas').update(head).eq('id', id);
        if (error) throw error;
        if (Array.isArray(vals.estaciones)) {
          await supabase.from('rutas_estaciones').delete().eq('ruta_id', id);
          if (vals.estaciones.length > 0) {
            const detRows = vals.estaciones.map((e: any, idx: number) => ({
              ruta_id: id,
              orden: idx + 1,
              codigo: e.codigo || null,
              grasa: safeFloat(e.grasa),
              solidos: safeFloat(e.solidos),
              proteina: safeFloat(e.proteina),
              crioscopia: safeFloat(e.crioscopia),
              volumen: safeInt(e.volumen),
              alcohol: e.alcohol || 'N/A',
              cloruros: e.cloruros || 'N/A',
              neutralizantes: e.neutralizantes || 'N/A',
              agua_pct: safeFloat(e.agua_pct),
              obs: e.obs || null,
            }));
            await supabase.from('rutas_estaciones').insert(detRows);
          }
        }
        res.json({ ok: true });
        return;
      }
      const idx = memRutas.findIndex((r) => r.id === id);
      if (idx !== -1) {
        memRutas[idx] = {
          ...memRutas[idx],
          ...head,
          ...(Array.isArray(vals.estaciones) ? { estaciones_json: vals.estaciones } : {}),
        };
      }
      res.json({ ok: true });
      return;
    }

    if (table === 'transuiza') {
      const body = {
        fecha: vals.fecha,
        placa: String(vals.placa || '').toUpperCase().trim(),
        st_carrotanque: safeFloat(vals.st_carrotanque),
        solidos_ruta: safeFloat(vals.solidos_ruta),
        grasa_muestra: safeFloat(vals.grasa_muestra),
        proteina_muestra: safeFloat(vals.proteina_muestra),
        diferencia_solidos: safeFloat(vals.diferencia_solidos),
      };
      if (useSupabase && supabase) {
        const { error } = await supabase.from('transuiza').update(body).eq('id', id);
        if (error) throw error;
        res.json({ ok: true });
        return;
      }
      const idx = memTransuiza.findIndex((r) => r.id === id);
      if (idx !== -1) memTransuiza[idx] = { ...memTransuiza[idx], ...body };
      res.json({ ok: true });
      return;
    }

    res.status(400).json({ error: 'Tabla inválida' });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al actualizar registro' });
  }
});

app.post('/api/historial/bulk-delete', requireAdmin, async (req, res) => {
  try {
    const targets: Array<{ table: string; id: number }> = Array.isArray(req.body?.targets)
      ? req.body.targets
      : [];
    for (const t of targets) {
      if (!['rutas', 'transuiza'].includes(t.table)) continue;
      if (useSupabase && supabase) {
        await supabase.from(t.table).delete().eq('id', t.id);
      } else if (t.table === 'rutas') {
        const idx = memRutas.findIndex((r) => r.id === t.id);
        if (idx !== -1) memRutas.splice(idx, 1);
      } else if (t.table === 'transuiza') {
        const idx = memTransuiza.findIndex((r) => r.id === t.id);
        if (idx !== -1) memTransuiza.splice(idx, 1);
      }
    }
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al eliminar registros' });
  }
});

// ── Seguimientos ─────────────────────────────────────────────────────────────
app.get('/api/seguimientos', requireAuth, async (_req, res) => {
  try {
    let est: any[] = [];
    let acomp: any[] = [];
    let contra: any[] = [];

    if (useSupabase && supabase) {
      const [eRes, aRes, cRes] = await Promise.all([
        supabase.from('seguimientos_estaciones').select('*').order('id'),
        supabase.from('v_acompanamientos').select('*').order('id'),
        supabase.from('v_contramuestras').select('*').order('id'),
      ]);
      if (eRes.error) throw eRes.error;
      if (aRes.error) throw aRes.error;
      if (cRes.error) throw cRes.error;
      est = eRes.data || [];
      acomp = aRes.data || [];
      contra = cRes.data || [];
    } else {
      est = memSegEstaciones;
      acomp = memAcompanamientos;
      contra = memContramuestras;
    }

    const rows: any[] = [];
    for (const r of est) {
      const fotos = parseJsonArray(r.fotos_json);
      const fotos_urls = (await Promise.all(fotos.map((p: string) => resolveImageUrl(p)))).filter(Boolean);
      rows.push({
        _db_id: r.id,
        _db_table: 'seguimientos_estaciones',
        tipo_seguimiento: 'SEGUIMIENTOS',
        sub_tipo_seguimiento: 'ESTACIONES',
        fecha: r.fecha || '',
        seg_codigo: r.seg_codigo || '',
        seg_quien_trajo: r.seg_quien_trajo || '',
        ruta: r.ruta || '',
        seg_responsable: r.seg_responsable || '',
        seg_id_muestra: r.seg_id_muestra || '',
        seg_grasa: r.seg_grasa ?? null,
        seg_st: r.seg_st ?? null,
        seg_proteina: r.seg_proteina ?? null,
        seg_ic: r.seg_ic ?? null,
        seg_agua: r.seg_agua ?? null,
        seg_alcohol: r.seg_alcohol || '',
        seg_cloruros: r.seg_cloruros || '',
        seg_neutralizantes: r.seg_neutralizantes || '',
        seg_observaciones: r.seg_observaciones || '',
        seg_vol_declarado: null,
        seg_vol_muestras: null,
        seg_diferencia_vol: null,
        seg_solidos_ruta: null,
        seg_crioscopia_ruta: null,
        seg_st_pond: null,
        seg_ic_pond: null,
        muestras: [],
        guardado_en: r.guardado_en || '',
        fotos,
        fotos_urls,
      });
    }
    for (const r of acomp) {
      const fotos = parseJsonArray(r.fotos_json);
      const fotos_urls = (await Promise.all(fotos.map((p: string) => resolveImageUrl(p)))).filter(Boolean);
      rows.push({
        _db_id: r.id,
        _db_table: 'acompanamientos',
        tipo_seguimiento: 'SEGUIMIENTOS',
        sub_tipo_seguimiento: 'ACOMPAÑAMIENTOS',
        fecha: r.fecha || '',
        seg_codigo: r.seg_codigo || '',
        seg_quien_trajo: r.seg_quien_trajo || '',
        ruta: r.ruta || '',
        seg_responsable: r.seg_responsable || '',
        seg_id_muestra: '',
        seg_grasa: null,
        seg_st: null,
        seg_proteina: null,
        seg_ic: null,
        seg_agua: null,
        seg_alcohol: '',
        seg_cloruros: '',
        seg_neutralizantes: '',
        seg_observaciones: '',
        seg_vol_declarado: r.seg_vol_declarado ?? r.vol_declarado ?? null,
        seg_vol_muestras: r.seg_vol_muestras ?? r.vol_muestras ?? null,
        seg_diferencia_vol: r.seg_diferencia_vol ?? r.diferencia_vol ?? null,
        seg_solidos_ruta: r.seg_solidos_ruta ?? r.solidos_ruta ?? null,
        seg_crioscopia_ruta: r.seg_crioscopia_ruta ?? r.crioscopia_ruta ?? null,
        seg_st_pond: r.seg_st_pond ?? r.st_pond ?? null,
        seg_ic_pond: r.seg_ic_pond ?? r.ic_pond ?? null,
        muestras: parseJsonArray(r.muestras_json),
        guardado_en: r.guardado_en || '',
        fotos,
        fotos_urls,
      });
    }
    for (const r of contra) {
      const fotos = parseJsonArray(r.fotos_json);
      const fotos_urls = (await Promise.all(fotos.map((p: string) => resolveImageUrl(p)))).filter(Boolean);
      const muestras = parseJsonArray(r.muestras_json);
      rows.push({
        _db_id: r.id,
        _db_table: 'contramuestras',
        tipo_seguimiento: 'SEGUIMIENTOS',
        sub_tipo_seguimiento: 'CONTRAMUESTRAS SOLICITADAS',
        fecha: r.fecha || '',
        seg_codigo: r.seg_codigo || '',
        seg_quien_trajo: r.seg_quien_trajo || '',
        ruta: r.ruta || '',
        seg_responsable: r.seg_responsable || '',
        seg_id_muestra: r.seg_id_muestra || muestras[0]?.ID || '',
        seg_grasa: null,
        seg_st: null,
        seg_proteina: null,
        seg_ic: null,
        seg_agua: null,
        seg_alcohol: '',
        seg_cloruros: '',
        seg_neutralizantes: '',
        seg_observaciones: '',
        seg_vol_declarado: null,
        seg_vol_muestras: null,
        seg_diferencia_vol: null,
        seg_solidos_ruta: null,
        seg_crioscopia_ruta: null,
        seg_st_pond: null,
        seg_ic_pond: null,
        muestras,
        guardado_en: r.guardado_en || '',
        fotos,
        fotos_urls,
      });
    }
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al cargar seguimientos' });
  }
});

app.post('/api/seguimientos', requireAuth, async (req, res) => {
  try {
    const user: SessionUser = (req as any).user;
    const body = req.body || {};
    const sub = String(body.sub_tipo_seguimiento || 'ESTACIONES').toUpperCase();
    const prefix = `SEG_${sub.slice(0, 3)}_${String(body.seg_codigo || body.seg_quien_trajo || body.seg_responsable || 'X').replace(/\s+/g, '_').slice(0, 12)}`;
    const fotos = await storeImages(body.images, prefix);

    if (sub === 'ACOMPAÑAMIENTOS') {
      const muestras = Array.isArray(body.muestras) ? body.muestras : [];
      const head = {
        fecha: body.fecha || '',
        seg_codigo: body.seg_codigo || '',
        seg_quien_trajo: String(body.seg_quien_trajo || '').toUpperCase().trim(),
        ruta: String(body.ruta || '').toUpperCase().trim(),
        seg_responsable: String(body.seg_responsable || '').toUpperCase().trim(),
        vol_declarado: safeInt(body.seg_vol_declarado),
        vol_muestras: safeInt(body.seg_vol_muestras),
        diferencia_vol: safeInt(body.seg_diferencia_vol),
        solidos_ruta: safeFloat(body.seg_solidos_ruta),
        crioscopia_ruta: safeFloat(body.seg_crioscopia_ruta),
        st_pond: safeFloat(body.seg_st_pond),
        ic_pond: safeFloat(body.seg_ic_pond),
        guardado_en: body.guardado_en || '',
        fotos_json: fotos,
        usuario_login: user.nombre_usuario,
      };
      if (useSupabase && supabase) {
        const { data, error } = await supabase.from('acompanamientos').insert(head).select('id');
        if (error) throw error;
        const parentId = data?.[0]?.id;
        if (parentId && muestras.length > 0) {
          const detRows = muestras.map((m: any, idx: number) => ({
            acompanamiento_id: parentId,
            orden: idx + 1,
            id_muestra: m.ID || m._id_muestra || null,
            volumen: safeInt(m._volumen),
            grasa: safeFloat(m._grasa),
            st: safeFloat(m._st),
            proteina: safeFloat(m._proteina),
            ic: safeFloat(m._ic),
            agua: safeFloat(m._agua),
            alcohol: m._alcohol || 'N/A',
            cloruros: m._cloruros || 'N/A',
            neutralizantes: m._neutralizantes || 'N/A',
            obs: String(m._obs || ''),
          }));
          await supabase.from('acompanamientos_muestras').insert(detRows);
        }
        res.json({ id: parentId });
        return;
      }
      const id = nextAcompId++;
      memAcompanamientos.push({ id, ...head, muestras_json: muestras });
      res.json({ id });
      return;
    }

    if (sub === 'CONTRAMUESTRAS SOLICITADAS') {
      const muestras = Array.isArray(body.muestras) ? body.muestras : [];
      const head = {
        fecha: body.fecha || '',
        seg_codigo: body.seg_codigo || '',
        seg_quien_trajo: String(body.seg_quien_trajo || '').toUpperCase().trim(),
        ruta: String(body.ruta || '').toUpperCase().trim(),
        seg_responsable: String(body.seg_responsable || '').toUpperCase().trim(),
        guardado_en: body.guardado_en || '',
        fotos_json: fotos,
        usuario_login: user.nombre_usuario,
      };
      if (useSupabase && supabase) {
        const { data, error } = await supabase.from('contramuestras').insert(head).select('id');
        if (error) throw error;
        const parentId = data?.[0]?.id;
        if (parentId && muestras.length > 0) {
          const detRows = muestras.map((m: any, idx: number) => ({
            contramuestra_id: parentId,
            orden: idx + 1,
            id_muestra: m.ID || m._id_muestra || null,
            proveedor: m._proveedor || m.PROVEEDOR || null,
            grasa: safeFloat(m._grasa),
            st: safeFloat(m._st),
            proteina: safeFloat(m._proteina),
            ic: safeFloat(m._ic),
            agua: safeFloat(m._agua),
            alcohol: m._alcohol || 'N/A',
            cloruros: m._cloruros || 'N/A',
            neutralizantes: m._neutralizantes || 'N/A',
            obs: String(m._obs || ''),
          }));
          await supabase.from('contramuestras_muestras').insert(detRows);
        }
        res.json({ id: parentId });
        return;
      }
      const id = nextContraId++;
      memContramuestras.push({
        id,
        ...head,
        seg_id_muestra: muestras[0]?.ID || '',
        muestras_json: muestras,
      });
      res.json({ id });
      return;
    }

    // ESTACIONES
    const estPayload = {
      fecha: body.fecha || '',
      seg_codigo: String(body.seg_codigo || '').toUpperCase().trim(),
      seg_quien_trajo: String(body.seg_quien_trajo || '').toUpperCase().trim(),
      ruta: String(body.ruta || '').toUpperCase().trim(),
      seg_responsable: String(body.seg_responsable || '').toUpperCase().trim(),
      seg_id_muestra: String(body.seg_id_muestra || '').toUpperCase().trim(),
      seg_grasa: safeFloat(body.seg_grasa),
      seg_st: safeFloat(body.seg_st),
      seg_proteina: safeFloat(body.seg_proteina),
      seg_ic: safeFloat(body.seg_ic),
      seg_agua: safeFloat(body.seg_agua),
      seg_alcohol: body.seg_alcohol || 'N/A',
      seg_cloruros: body.seg_cloruros || 'N/A',
      seg_neutralizantes: body.seg_neutralizantes || 'N/A',
      seg_observaciones: String(body.seg_observaciones || '').toUpperCase().trim(),
      guardado_en: body.guardado_en || '',
      fotos_json: fotos,
      usuario_login: user.nombre_usuario,
    };
    if (useSupabase && supabase) {
      const { data, error } = await supabase
        .from('seguimientos_estaciones')
        .insert(estPayload)
        .select('id');
      if (error) throw error;
      res.json({ id: data?.[0]?.id });
      return;
    }
    const id = nextSegEstId++;
    memSegEstaciones.push({ id, ...estPayload });
    res.json({ id });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al guardar seguimiento' });
  }
});

app.patch('/api/seguimientos/:table/:id', requireAdmin, async (req, res) => {
  try {
    const table = String(req.params.table);
    const id = Number(req.params.id);
    const vals = req.body || {};

    if (table === 'acompanamientos') {
      const head = {
        fecha: vals.fecha,
        ruta: String(vals.ruta || '').toUpperCase().trim(),
        seg_quien_trajo: String(vals.seg_quien_trajo || '').toUpperCase().trim(),
        vol_declarado: safeInt(vals.seg_vol_declarado),
        vol_muestras: safeInt(vals.seg_vol_muestras),
        diferencia_vol: safeInt(vals.seg_diferencia_vol),
        solidos_ruta: safeFloat(vals.seg_solidos_ruta),
        crioscopia_ruta: safeFloat(vals.seg_crioscopia_ruta),
        st_pond: safeFloat(vals.seg_st_pond),
        ic_pond: safeFloat(vals.seg_ic_pond),
      };
      if (useSupabase && supabase) {
        const { error } = await supabase.from('acompanamientos').update(head).eq('id', id);
        if (error) throw error;
        if (Array.isArray(vals.muestras)) {
          await supabase.from('acompanamientos_muestras').delete().eq('acompanamiento_id', id);
          if (vals.muestras.length > 0) {
            const detRows = vals.muestras.map((m: any, idx: number) => ({
              acompanamiento_id: id,
              orden: idx + 1,
              id_muestra: m.ID || null,
              volumen: safeInt(m._volumen),
              grasa: safeFloat(m._grasa),
              st: safeFloat(m._st),
              proteina: safeFloat(m._proteina),
              ic: safeFloat(m._ic),
              agua: safeFloat(m._agua),
              alcohol: m._alcohol || 'N/A',
              cloruros: m._cloruros || 'N/A',
              neutralizantes: m._neutralizantes || 'N/A',
              obs: String(m._obs || ''),
            }));
            await supabase.from('acompanamientos_muestras').insert(detRows);
          }
        }
        res.json({ ok: true });
        return;
      }
      const idx = memAcompanamientos.findIndex((r) => r.id === id);
      if (idx !== -1) {
        memAcompanamientos[idx] = {
          ...memAcompanamientos[idx],
          ...head,
          ...(Array.isArray(vals.muestras) ? { muestras_json: vals.muestras } : {}),
        };
      }
      res.json({ ok: true });
      return;
    }

    if (table === 'contramuestras') {
      const head = {
        fecha: vals.fecha,
        seg_responsable: String(vals.seg_responsable || '').toUpperCase().trim(),
      };
      if (useSupabase && supabase) {
        const { error } = await supabase.from('contramuestras').update(head).eq('id', id);
        if (error) throw error;
        if (Array.isArray(vals.muestras)) {
          await supabase.from('contramuestras_muestras').delete().eq('contramuestra_id', id);
          if (vals.muestras.length > 0) {
            const detRows = vals.muestras.map((m: any, idx: number) => ({
              contramuestra_id: id,
              orden: idx + 1,
              id_muestra: m.ID || null,
              proveedor: m._proveedor || null,
              grasa: safeFloat(m._grasa),
              st: safeFloat(m._st),
              proteina: safeFloat(m._proteina),
              ic: safeFloat(m._ic),
              agua: safeFloat(m._agua),
              alcohol: m._alcohol || 'N/A',
              cloruros: m._cloruros || 'N/A',
              neutralizantes: m._neutralizantes || 'N/A',
              obs: String(m._obs || ''),
            }));
            await supabase.from('contramuestras_muestras').insert(detRows);
          }
        }
        res.json({ ok: true });
        return;
      }
      const idx = memContramuestras.findIndex((r) => r.id === id);
      if (idx !== -1) {
        memContramuestras[idx] = {
          ...memContramuestras[idx],
          ...head,
          seg_id_muestra: vals.muestras?.[0]?.ID || memContramuestras[idx].seg_id_muestra,
          ...(Array.isArray(vals.muestras) ? { muestras_json: vals.muestras } : {}),
        };
      }
      res.json({ ok: true });
      return;
    }

    if (table === 'seguimientos_estaciones') {
      const body = {
        fecha: vals.fecha,
        seg_codigo: String(vals.seg_codigo || '').toUpperCase().trim(),
        seg_grasa: safeFloat(vals.seg_grasa),
        seg_st: safeFloat(vals.seg_st),
        seg_proteina: safeFloat(vals.seg_proteina),
        seg_ic: safeFloat(vals.seg_ic),
        seg_agua: safeFloat(vals.seg_agua),
        seg_alcohol: vals.seg_alcohol || 'N/A',
        seg_cloruros: vals.seg_cloruros || 'N/A',
        seg_neutralizantes: vals.seg_neutralizantes || 'N/A',
        seg_observaciones: String(vals.seg_observaciones || '').toUpperCase().trim(),
      };
      if (useSupabase && supabase) {
        const { error } = await supabase.from('seguimientos_estaciones').update(body).eq('id', id);
        if (error) throw error;
        res.json({ ok: true });
        return;
      }
      const idx = memSegEstaciones.findIndex((r) => r.id === id);
      if (idx !== -1) memSegEstaciones[idx] = { ...memSegEstaciones[idx], ...body };
      res.json({ ok: true });
      return;
    }

    res.status(400).json({ error: 'Tabla inválida' });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al actualizar seguimiento' });
  }
});

app.post('/api/seguimientos/bulk-delete', requireAdmin, async (req, res) => {
  try {
    const targets: Array<{ table: string; id: number }> = Array.isArray(req.body?.targets)
      ? req.body.targets
      : [];
    for (const t of targets) {
      if (!['seguimientos_estaciones', 'acompanamientos', 'contramuestras'].includes(t.table)) continue;
      if (useSupabase && supabase) {
        await supabase.from(t.table).delete().eq('id', t.id);
      } else if (t.table === 'seguimientos_estaciones') {
        const idx = memSegEstaciones.findIndex((r) => r.id === t.id);
        if (idx !== -1) memSegEstaciones.splice(idx, 1);
      } else if (t.table === 'acompanamientos') {
        const idx = memAcompanamientos.findIndex((r) => r.id === t.id);
        if (idx !== -1) memAcompanamientos.splice(idx, 1);
      } else if (t.table === 'contramuestras') {
        const idx = memContramuestras.findIndex((r) => r.id === t.id);
        if (idx !== -1) memContramuestras.splice(idx, 1);
      }
    }
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al eliminar seguimientos' });
  }
});

// ── Gestión de Usuarios (Admin) ──────────────────────────────────────────────
app.get('/api/usuarios', requireAdmin, async (_req, res) => {
  try {
    if (useSupabase && supabase) {
      const { data, error } = await supabase
        .from('usuarios_app')
        .select('id, nombre_usuario, rol')
        .order('nombre_usuario');
      if (error) throw error;
      res.json(data || []);
      return;
    }
    const list = memUsers
      .map(({ id, nombre_usuario, rol }) => ({ id, nombre_usuario, rol }))
      .sort((a, b) => a.nombre_usuario.localeCompare(b.nombre_usuario));
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al cargar usuarios' });
  }
});

app.post('/api/usuarios', requireAdmin, async (req, res) => {
  try {
    const nombre_usuario = String(req.body?.nombre_usuario || '').trim();
    const contrasena = String(req.body?.contrasena || '').trim();
    const rol = req.body?.rol === 'ADMINISTRADOR' ? 'ADMINISTRADOR' : 'OPERARIO';

    if (!nombre_usuario || !contrasena) {
      res.status(400).json({ error: 'El nombre de usuario y la contraseña son obligatorios.' });
      return;
    }
    if (nombre_usuario.includes(' ')) {
      res.status(400).json({ error: 'El nombre de usuario no puede contener espacios.' });
      return;
    }
    if (contrasena.length < 4) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
      return;
    }

    const hash = bcrypt.hashSync(contrasena, 10);
    if (useSupabase && supabase) {
      const { data: existing } = await supabase
        .from('usuarios_app')
        .select('id')
        .ilike('nombre_usuario', nombre_usuario);
      if (existing && existing.length > 0) {
        res.status(409).json({ error: `El usuario «${nombre_usuario}» ya existe.` });
        return;
      }
      const { error } = await supabase
        .from('usuarios_app')
        .insert({ nombre_usuario, contrasena: hash, rol });
      if (error) throw error;
      res.json({ ok: true });
      return;
    }

    if (memUsers.some((u) => u.nombre_usuario.toLowerCase() === nombre_usuario.toLowerCase())) {
      res.status(409).json({ error: `El usuario «${nombre_usuario}» ya existe.` });
      return;
    }
    memUsers.push({ id: nextUserId++, nombre_usuario, contrasena: hash, rol });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al crear usuario' });
  }
});

app.patch('/api/usuarios/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const currentUser: SessionUser = (req as any).user;
    const isSelf = currentUser.id === id;

    const nombre_usuario = req.body?.nombre_usuario !== undefined
      ? String(req.body.nombre_usuario).trim()
      : undefined;
    const contrasena = req.body?.contrasena !== undefined
      ? String(req.body.contrasena).trim()
      : undefined;
    const rol = req.body?.rol;

    if (nombre_usuario !== undefined) {
      if (!nombre_usuario) {
        res.status(400).json({ error: 'El nombre de usuario no puede estar vacío.' });
        return;
      }
      if (nombre_usuario.includes(' ')) {
        res.status(400).json({ error: 'El nombre de usuario no puede contener espacios.' });
        return;
      }
    }
    if (contrasena && contrasena.length < 4) {
      res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres.' });
      return;
    }

    const payload: Record<string, any> = {};
    if (nombre_usuario) payload.nombre_usuario = nombre_usuario;
    if (!isSelf && (rol === 'ADMINISTRADOR' || rol === 'OPERARIO')) payload.rol = rol;
    if (contrasena) payload.contrasena = bcrypt.hashSync(contrasena, 10);

    if (Object.keys(payload).length === 0) {
      res.json({ ok: true, unchanged: true });
      return;
    }

    if (useSupabase && supabase) {
      const { error } = await supabase.from('usuarios_app').update(payload).eq('id', id);
      if (error) throw error;
    } else {
      const user = memUsers.find((u) => u.id === id);
      if (!user) {
        res.status(404).json({ error: 'Usuario no encontrado' });
        return;
      }
      if (
        payload.nombre_usuario &&
        memUsers.some(
          (u) => u.id !== id && u.nombre_usuario.toLowerCase() === payload.nombre_usuario.toLowerCase()
        )
      ) {
        res.status(409).json({ error: `Ya existe un usuario con el nombre «${payload.nombre_usuario}».` });
        return;
      }
      Object.assign(user, payload);
    }

    if (isSelf && payload.nombre_usuario) {
      currentUser.nombre_usuario = payload.nombre_usuario;
    }
    res.json({ ok: true, updatedSelfName: isSelf ? payload.nombre_usuario : undefined });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al actualizar usuario' });
  }
});

app.delete('/api/usuarios/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const currentUser: SessionUser = (req as any).user;
    if (currentUser.id === id) {
      res.status(400).json({ error: 'No puedes eliminar tu propia cuenta mientras estás activo.' });
      return;
    }
    if (useSupabase && supabase) {
      const { error } = await supabase.from('usuarios_app').delete().eq('id', id);
      if (error) throw error;
      res.json({ ok: true });
      return;
    }
    const idx = memUsers.findIndex((u) => u.id === id);
    if (idx !== -1) memUsers.splice(idx, 1);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al eliminar usuario' });
  }
});

// ── Vite Dev / Static Production Serving ─────────────────────────────────────
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[QualiLact] Server running on http://0.0.0.0:${PORT} (storage: ${
        useSupabase ? 'Supabase' : 'In-Memory Demo'
      })`
    );
  });
}

startServer();
