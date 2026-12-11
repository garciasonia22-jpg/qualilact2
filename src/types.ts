export type UserRole = 'ADMINISTRADOR' | 'OPERARIO';

export interface UserSession {
  id: number;
  nombre_usuario: string;
  rol: UserRole;
}

export type ActivePage = 'REGISTRAR' | 'HISTORIAL' | 'DASHBOARD' | 'ADMIN_USUARIOS';
export type RegistrarType = 'RUTAS' | 'TRANSUIZA' | 'SEGUIMIENTOS' | 'ESTACIONES';

export interface StationCatalogItem {
  codigo: string;
  nombre: string;
  asesor: string;
}

export interface UploadedImage {
  name: string;
  dataUrl: string;
}

export interface RutaEstacionRow {
  codigo: string;
  grasa: number | null;
  solidos: number | null;
  proteina: number | null;
  crioscopia: string | null;
  volumen: number | null;
  alcohol: string;
  cloruros: string;
  neutralizantes: string;
  agua_pct: number | null;
  obs: string;
}

export interface HistorialRecord {
  _db_id: number;
  _db_table: 'rutas' | 'transuiza';
  tipo_seguimiento: 'RUTAS' | 'TRANSUIZA';
  fecha: string; // dd/mm/yyyy
  ruta: string;
  placa: string;
  conductor: string;
  volumen_declarado: number | null;
  vol_estaciones: number | null;
  diferencia: number | null;
  solidos_ruta: number | null;
  crioscopia_ruta: number | null;
  st_pond: number | null;
  ic_pond: number | null;
  num_estaciones: number | null;
  guardado_en: string;
  st_carrotanque: number | null;
  grasa_muestra: number | null;
  proteina_muestra: number | null;
  diferencia_solidos: number | null;
  estaciones: RutaEstacionRow[];
  fotos: string[];
  fotos_urls: string[];
}

export interface MuestraSeguimiento {
  ID: string;
  _proveedor?: string;
  _volumen?: number | null;
  _grasa: number | null;
  _st: number | null;
  _proteina: number | null;
  _ic: number | null;
  _agua: number | null;
  _alcohol: string;
  _cloruros: string;
  _neutralizantes: string;
  _obs: string;
}

export interface SeguimientoRecord {
  _db_id: number;
  _db_table: 'seguimientos_estaciones' | 'acompanamientos' | 'contramuestras';
  tipo_seguimiento: 'SEGUIMIENTOS';
  sub_tipo_seguimiento: 'ESTACIONES' | 'ACOMPAÑAMIENTOS' | 'CONTRAMUESTRAS SOLICITADAS';
  fecha: string;
  seg_codigo: string;
  seg_quien_trajo: string;
  ruta: string;
  seg_responsable: string;
  seg_id_muestra: string;
  seg_grasa: number | null;
  seg_st: number | null;
  seg_proteina: number | null;
  seg_ic: number | null;
  seg_agua: number | null;
  seg_alcohol: string;
  seg_cloruros: string;
  seg_neutralizantes: string;
  seg_observaciones: string;
  seg_vol_declarado: number | null;
  seg_vol_muestras: number | null;
  seg_diferencia_vol: number | null;
  seg_solidos_ruta: number | null;
  seg_crioscopia_ruta: number | null;
  seg_st_pond: number | null;
  seg_ic_pond: number | null;
  muestras: MuestraSeguimiento[];
  guardado_en: string;
  fotos: string[];
  fotos_urls: string[];
}

export interface AppUser {
  id: number;
  nombre_usuario: string;
  rol: UserRole;
}
