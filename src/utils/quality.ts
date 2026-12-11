import type { HistorialRecord } from '../types';

export function getColombiaNow(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs - 5 * 3600000);
}

export function todayIsoCol(): string {
  const d = getColombiaNow();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isoToDmy(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function dmyToIso(dmy: string): string {
  if (!dmy) return '';
  const parts = dmy.split('/');
  if (parts.length !== 3) return '';
  return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
}

export function nowColFormatted(): string {
  const d = getColombiaNow();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function nowColFileStamp(): string {
  const d = getColombiaNow();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}_${hh}${min}`;
}

export function parseNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === '-' || s === '-0' || s === '-0.') return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function sanitizeRutaName(val: string): string {
  return val.toUpperCase().replace(/[^A-ZÁÉÍÓÚÑÜ0-9]/g, '');
}

export function sanitizePlaca(val: string): string {
  return val.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function calcularEstadoCalidad(row: Partial<HistorialRecord>): 'CONFORME' | 'DESVIACIÓN' {
  if (row.tipo_seguimiento && row.tipo_seguimiento !== 'RUTAS') {
    return 'CONFORME';
  }
  const stVal = parseNum(row.solidos_ruta);
  if (stVal !== null && stVal > 0 && stVal < 12.6) {
    return 'DESVIACIÓN';
  }
  const icVal = parseNum(row.crioscopia_ruta);
  if (icVal !== null && (icVal > -0.535 || icVal < -0.55)) {
    return 'DESVIACIÓN';
  }
  return 'CONFORME';
}

export function readFilesAsDataUrls(files: FileList | null): Promise<Array<{ name: string; dataUrl: string }>> {
  if (!files || files.length === 0) return Promise.resolve([]);
  const promises = Array.from(files).map(
    (file) =>
      new Promise<{ name: string; dataUrl: string }>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result || '') });
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      })
  );
  return Promise.all(promises);
}
