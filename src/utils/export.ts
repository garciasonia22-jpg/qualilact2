import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import type { HistorialRecord, SeguimientoRecord, StationCatalogItem } from '../types';
import { nowColFileStamp, parseNum } from './quality';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportHistorialExcel(params: {
  rutas: HistorialRecord[];
  transuiza: HistorialRecord[];
  seguimientos: SeguimientoRecord[];
  catalogo: StationCatalogItem[];
  filtroTipo: string;
  filtroSubtipo: string;
}) {
  const { rutas, transuiza, seguimientos, catalogo, filtroTipo, filtroSubtipo } = params;
  const catMap = new Map(catalogo.map((c) => [c.codigo.toUpperCase(), c.nombre]));
  const wb = XLSX.utils.book_new();
  let added = 0;

  if ((filtroTipo === 'RUTAS' || filtroTipo === 'TODOS') && rutas.length > 0) {
    const genRows = rutas.map((r) => {
      const stV = parseNum(r.solidos_ruta);
      const stP = parseNum(r.st_pond);
      const icV = parseNum(r.crioscopia_ruta);
      const icP = parseNum(r.ic_pond);
      return {
        Fecha: r.fecha,
        Ruta: r.ruta,
        Placa: r.placa,
        Conductor: r.conductor,
        Volumen: r.volumen_declarado,
        ST: stV,
        ST_Pond: stP,
        Diferencia_ST: stV !== null && stP !== null ? Number((stV - stP).toFixed(3)) : null,
        IC: icV,
        IC_Pond: icP,
        Diferencia_IC: icV !== null && icP !== null ? Number((icV - icP).toFixed(4)) : null,
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(genRows), 'General_Rutas');
    added++;

    const detRows: Record<string, any>[] = [];
    for (const r of rutas) {
      for (const e of r.estaciones || []) {
        const cod = String(e.codigo || '').trim().toUpperCase();
        detRows.push({
          Fecha: r.fecha,
          Ruta: r.ruta,
          Placa: r.placa,
          Conductor: r.conductor,
          Volumen_Declarado: r.volumen_declarado,
          Codigo_Estacion: cod,
          Nombre_Estacion: catMap.get(cod) || '',
          Grasa: parseNum(e.grasa),
          Solidos_Totales: parseNum(e.solidos),
          Proteina: parseNum(e.proteina),
          Crioscopia: parseNum(e.crioscopia),
          '%Agua': parseNum(e.agua_pct),
          Volumen_Estacion: e.volumen,
          Alcohol: e.alcohol || '',
          Cloruros: e.cloruros || '',
          Neutralizantes: e.neutralizantes || '',
          Observaciones: e.obs || '',
        });
      }
    }
    if (detRows.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detRows), 'Detalle_Estaciones');
      added++;
    }
  }

  if ((filtroTipo === 'TRANSUIZA' || filtroTipo === 'TODOS') && transuiza.length > 0) {
    const tRows = transuiza.map((r) => ({
      Fecha: r.fecha,
      Placa: r.placa,
      ST_Carrotanque: parseNum(r.st_carrotanque),
      Grasa: parseNum(r.grasa_muestra),
      ST_Contramuestra: parseNum(r.solidos_ruta),
      Proteina: parseNum(r.proteina_muestra),
      Diferencia_ST_Carr_Contra: parseNum(r.diferencia_solidos),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tRows), 'Transuiza');
    added++;
  }

  if ((filtroTipo === 'SEGUIMIENTOS' || filtroTipo === 'TODOS') && seguimientos.length > 0) {
    const est = seguimientos.filter(
      (s) =>
        s.sub_tipo_seguimiento === 'ESTACIONES' &&
        (filtroTipo !== 'SEGUIMIENTOS' || filtroSubtipo === 'TODOS' || filtroSubtipo === 'ESTACIONES')
    );
    const acomp = seguimientos.filter(
      (s) =>
        s.sub_tipo_seguimiento === 'ACOMPAÑAMIENTOS' &&
        (filtroTipo !== 'SEGUIMIENTOS' ||
          filtroSubtipo === 'TODOS' ||
          filtroSubtipo === 'ACOMPAÑAMIENTOS')
    );
    const contra = seguimientos.filter(
      (s) =>
        s.sub_tipo_seguimiento === 'CONTRAMUESTRAS SOLICITADAS' &&
        (filtroTipo !== 'SEGUIMIENTOS' ||
          filtroSubtipo === 'TODOS' ||
          filtroSubtipo === 'CONTRAMUESTRAS SOLICITADAS')
    );

    if (est.length > 0) {
      const rows = est.map((r) => ({
        Codigo_Estacion: r.seg_codigo,
        Fecha: r.fecha,
        Ruta: r.ruta,
        Entregado_Por: r.seg_quien_trajo,
        Responsable: r.seg_responsable,
        ID_Muestra: r.seg_id_muestra,
        Grasa: r.seg_grasa,
        ST: r.seg_st,
        Proteina: r.seg_proteina,
        IC: r.seg_ic,
        '%Agua': r.seg_agua,
        Alcohol: r.seg_alcohol,
        Cloruros: r.seg_cloruros,
        Neutralizantes: r.seg_neutralizantes,
        Observaciones: r.seg_observaciones,
        Guardado_En: r.guardado_en,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Seg_Estaciones');
      added++;
    }

    if (acomp.length > 0) {
      const genRows = acomp.map((r) => {
        const stV = parseNum(r.seg_solidos_ruta);
        const stP = parseNum(r.seg_st_pond);
        const icV = parseNum(r.seg_crioscopia_ruta);
        const icP = parseNum(r.seg_ic_pond);
        return {
          Fecha: r.fecha,
          Ruta: r.ruta,
          Entregado_Por: r.seg_quien_trajo,
          Responsable: r.seg_responsable,
          Volumen: r.seg_vol_declarado,
          ST: stV,
          ST_Pond: stP,
          Diferencia_ST: stV !== null && stP !== null ? Number((stV - stP).toFixed(3)) : null,
          IC: icV,
          IC_Pond: icP,
          Diferencia_IC: icV !== null && icP !== null ? Number((icV - icP).toFixed(4)) : null,
          Guardado_En: r.guardado_en,
        };
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(genRows), 'Acomp_General');
      added++;

      const detRows: Record<string, any>[] = [];
      for (const r of acomp) {
        for (const m of r.muestras || []) {
          const cod = String(m.ID || '').trim().toUpperCase();
          detRows.push({
            Fecha: r.fecha,
            Ruta: r.ruta,
            Entregado_Por: r.seg_quien_trajo,
            Responsable: r.seg_responsable,
            Volumen_Declarado: r.seg_vol_declarado,
            Codigo_Estacion: cod,
            Nombre_Estacion: catMap.get(cod) || '',
            Grasa: m._grasa,
            Solidos_Totales: m._st,
            Proteina: m._proteina,
            Crioscopia: m._ic,
            '%Agua': m._agua,
            Volumen_Estacion: m._volumen,
            Alcohol: m._alcohol,
            Cloruros: m._cloruros,
            Neutralizantes: m._neutralizantes,
            Observaciones: m._obs,
          });
        }
      }
      if (detRows.length > 0) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detRows), 'Acomp_Detalles');
        added++;
      }
    }

    if (contra.length > 0) {
      const rows: Record<string, any>[] = [];
      for (const r of contra) {
        for (const m of r.muestras || []) {
          const cod = String(m.ID || '').trim().toUpperCase();
          rows.push({
            Fecha: r.fecha,
            Codigo: cod,
            Nombre_Estacion: catMap.get(cod) || '',
            Proveedor: m._proveedor || r.seg_quien_trajo,
            Ruta: r.ruta,
            Responsable: r.seg_responsable,
            Grasa: m._grasa,
            ST: m._st,
            Proteina: m._proteina,
            IC: m._ic,
            '%Agua': m._agua,
            Alcohol: m._alcohol,
            Cloruros: m._cloruros,
            Neutralizantes: m._neutralizantes,
            Observaciones: m._obs,
            Guardado_En: r.guardado_en,
          });
        }
      }
      if (rows.length > 0) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Contramuestras');
        added++;
      }
    }
  }

  if (added === 0) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([{ Mensaje: 'No hay registros para exportar con los filtros actuales.' }]),
      'Sin_datos'
    );
  }

  XLSX.writeFile(wb, `historial_qualilact_${nowColFileStamp()}.xlsx`);
}

export async function exportEvidenciasZip(records: Array<{ fecha: string; ruta?: string; placa?: string; tipo_seguimiento: string; sub_tipo_seguimiento?: string; seg_codigo?: string; fotos_urls?: string[] }>) {
  const zip = new JSZip();
  let count = 0;

  for (const row of records) {
    const urls = row.fotos_urls || [];
    if (urls.length === 0) continue;
    const folder = (row.fecha || 'SIN_FECHA').replace(/[\\/:*?"<>|\s]+/g, '_');
    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await fetch(urls[i]);
        const blob = await res.blob();
        const ext = blob.type.includes('png') ? 'png' : 'jpg';
        const base =
          row.tipo_seguimiento === 'TRANSUIZA'
            ? `${folder}_Transuiza_${row.placa || 'SIN_PLACA'}`
            : row.tipo_seguimiento === 'SEGUIMIENTOS'
            ? `${folder}_${row.sub_tipo_seguimiento || 'SEG'}_${row.seg_codigo || row.ruta || 'REG'}`
            : `${folder}_${row.ruta || 'RUTA'}_${row.placa || 'PLACA'}`;
        const safeBase = base.replace(/[\\/:*?"<>|\s]+/g, '_');
        zip.file(`${folder}/${safeBase}_${i + 1}.${ext}`, blob);
        count++;
      } catch {
        // skip unreachable image
      }
    }
  }

  if (count === 0) return 0;
  const content = await zip.generateAsync({ type: 'blob' });
  downloadBlob(content, `Evidencias_QualiLact_${nowColFileStamp()}.zip`);
  return count;
}

export function exportAlertasCsv(rows: Record<string, any>[]) {
  const headers = rows.length > 0 ? Object.keys(rows[0]) : ['Mensaje'];
  const csvLines = [
    headers.join(','),
    ...(rows.length > 0
      ? rows.map((r) =>
          headers
            .map((h) => {
              const v = r[h] ?? '';
              const s = String(v).replace(/"/g, '""');
              return `"${s}"`;
            })
            .join(',')
        )
      : ['"Sin alertas en el período"']),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `alertas_transuiza_${nowColFileStamp()}.csv`);
}
