import React, { useMemo, useState } from 'react';
import { OPCIONES_TRI_RUTA, OPCIONES_TRI_SEG } from '../constants';
import type {
  HistorialRecord,
  MuestraSeguimiento,
  RutaEstacionRow,
  SeguimientoRecord,
  StationCatalogItem,
  UserSession,
} from '../types';
import { api } from '../utils/api';
import { exportEvidenciasZip, exportHistorialExcel } from '../utils/export';
import {
  calcularEstadoCalidad,
  dmyToIso,
  isoToDmy,
  parseNum,
  todayIsoCol,
} from '../utils/quality';

interface HistorialViewProps {
  user: UserSession;
  catalogo: StationCatalogItem[];
}

const KpiCard: React.FC<{
  label: string;
  value: string;
  badge?: string | null;
  badgeOk?: boolean;
}> = ({ label, value, badge, badgeOk = true }) => (
  <div className="bg-white border border-[#DDE6F0] rounded-lg px-3 py-2.5 text-center h-full">
    <div className="text-[0.65rem] font-bold text-[#6C8CA8] tracking-[0.06em] mb-1 uppercase">
      {label}
    </div>
    <div className="text-[1.05rem] font-extrabold text-[#0056A3] truncate">{value}</div>
    {badge && (
      <div
        className="mt-1 text-[0.65rem] font-bold rounded px-1.5 py-0.5 inline-block"
        style={{
          backgroundColor: badgeOk ? '#D4EDDA' : '#F8D7DA',
          color: badgeOk ? '#155724' : '#721C24',
        }}
      >
        {badge}
      </div>
    )}
  </div>
);

export const HistorialView: React.FC<HistorialViewProps> = ({ user, catalogo }) => {
  const isAdmin = user.rol === 'ADMINISTRADOR';
  const catMap = useMemo(
    () => new Map(catalogo.map((c) => [c.codigo.toUpperCase(), c.nombre])),
    [catalogo]
  );

  // Default range covering sample data & today
  const [fechaDesde, setFechaDesde] = useState('2026-05-01');
  const [fechaHasta, setFechaHasta] = useState(
    todayIsoCol() > '2026-05-31' ? todayIsoCol() : '2026-05-31'
  );
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'RUTAS' | 'TRANSUIZA' | 'SEGUIMIENTOS'>(
    'RUTAS'
  );
  const [filtroSubtipo, setFiltroSubtipo] = useState<string>('TODOS');
  const [filtroRuta, setFiltroRuta] = useState('');
  const [filtroPlaca, setFiltroPlaca] = useState('');
  const [filtroCodigo, setFiltroCodigo] = useState('');

  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [warn, setWarn] = useState('');
  const [histAll, setHistAll] = useState<HistorialRecord[]>([]);
  const [segAll, setSegAll] = useState<SeguimientoRecord[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);

  // Edit drafts
  const [editHist, setEditHist] = useState<Record<string, any> | null>(null);
  const [editEstaciones, setEditEstaciones] = useState<RutaEstacionRow[]>([]);
  const [editSeg, setEditSeg] = useState<Record<string, any> | null>(null);
  const [editMuestras, setEditMuestras] = useState<MuestraSeguimiento[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [h, s] = await Promise.all([api.getHistorial(), api.getSeguimientos()]);
      setHistAll(h);
      setSegAll(s);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    setWarn('');
    if (!fechaDesde || !fechaHasta) {
      setWarn('⚠️ Debes seleccionar ambas fechas para buscar.');
      return;
    }
    setSelectedKeys([]);
    setEditMode(false);
    setConfirmDelete(false);
    await loadData();
    setSearched(true);
  };

  const inDateRange = (dmy: string) => {
    const iso = dmyToIso(dmy);
    if (!iso) return false;
    return iso >= fechaDesde && iso <= fechaHasta;
  };

  const buscarPorCodigo = Boolean(filtroCodigo.trim());
  const isSegMode = filtroTipo === 'SEGUIMIENTOS';

  const filteredHist = useMemo(() => {
    const fr = filtroRuta.trim().toUpperCase();
    const fp = filtroPlaca.trim().toUpperCase();
    return histAll.filter((r) => {
      if (!inDateRange(r.fecha)) return false;
      if (filtroTipo !== 'TODOS' && filtroTipo !== 'SEGUIMIENTOS' && r.tipo_seguimiento !== filtroTipo)
        return false;
      if (fr && !r.ruta.toUpperCase().includes(fr)) return false;
      if (fp && !r.placa.toUpperCase().includes(fp)) return false;
      return true;
    });
  }, [histAll, fechaDesde, fechaHasta, filtroTipo, filtroRuta, filtroPlaca]);

  const filteredSeg = useMemo(() => {
    const fr = filtroRuta.trim().toUpperCase();
    const fc = filtroCodigo.trim().toUpperCase();
    return segAll.filter((r) => {
      if (!inDateRange(r.fecha)) return false;
      if (!fc && filtroSubtipo !== 'TODOS' && r.sub_tipo_seguimiento !== filtroSubtipo) return false;
      if (fc) {
        const matchHeader = r.seg_codigo.toUpperCase() === fc || r.seg_id_muestra.toUpperCase() === fc;
        const matchDet = (r.muestras || []).some((m) => String(m.ID || '').toUpperCase() === fc);
        if (!matchHeader && !matchDet) return false;
      }
      if (fr && !r.ruta.toUpperCase().includes(fr)) return false;
      return true;
    });
  }, [segAll, fechaDesde, fechaHasta, filtroSubtipo, filtroRuta, filtroCodigo]);

  const rutasByCode = useMemo(() => {
    const fc = filtroCodigo.trim().toUpperCase();
    if (!fc) return [];
    return histAll.filter((r) => {
      if (r.tipo_seguimiento !== 'RUTAS' || !inDateRange(r.fecha)) return false;
      return (r.estaciones || []).some((e) => String(e.codigo || '').trim().toUpperCase() === fc);
    });
  }, [histAll, fechaDesde, fechaHasta, filtroCodigo]);

  const activeRows = useMemo(() => {
    if (isSegMode) return filteredSeg;
    if (filtroTipo === 'TODOS') return [...filteredHist, ...filteredSeg];
    return filteredHist;
  }, [isSegMode, filtroTipo, filteredHist, filteredSeg]);

  const rowKey = (r: HistorialRecord | SeguimientoRecord) => `${r._db_table}:${r._db_id}`;

  const toggleRow = (key: string) => {
    setEditMode(false);
    setConfirmDelete(false);
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const singleSelected = useMemo(() => {
    if (selectedKeys.length !== 1) return null;
    const key = selectedKeys[0];
    return activeRows.find((r) => rowKey(r) === key) || null;
  }, [selectedKeys, activeRows]);

  const selectedRecords = useMemo(() => {
    if (selectedKeys.length === 0) return activeRows;
    const set = new Set(selectedKeys);
    return activeRows.filter((r) => set.has(rowKey(r)));
  }, [selectedKeys, activeRows]);

  const totalImagesCount = useMemo(
    () => selectedRecords.reduce((acc, r) => acc + (r.fotos_urls?.length || 0), 0),
    [selectedRecords]
  );

  const handleExportExcel = () => {
    const rutas = selectedRecords.filter(
      (r): r is HistorialRecord => r.tipo_seguimiento === 'RUTAS'
    );
    const transuiza = selectedRecords.filter(
      (r): r is HistorialRecord => r.tipo_seguimiento === 'TRANSUIZA'
    );
    const segs = selectedRecords.filter(
      (r): r is SeguimientoRecord => r.tipo_seguimiento === 'SEGUIMIENTOS'
    );
    exportHistorialExcel({
      rutas,
      transuiza,
      seguimientos: segs,
      catalogo,
      filtroTipo,
      filtroSubtipo,
    });
  };

  const handleExportZip = async () => {
    setZipBusy(true);
    try {
      await exportEvidenciasZip(selectedRecords as any);
    } finally {
      setZipBusy(false);
    }
  };

  const startEdit = () => {
    if (!singleSelected) return;
    setConfirmDelete(false);
    if (singleSelected.tipo_seguimiento === 'RUTAS' || singleSelected.tipo_seguimiento === 'TRANSUIZA') {
      const hr = singleSelected as HistorialRecord;
      setEditHist({
        fecha: dmyToIso(hr.fecha) || todayIsoCol(),
        ruta: hr.ruta,
        placa: hr.placa,
        conductor: hr.conductor,
        volumen_declarado: hr.volumen_declarado ?? 0,
        solidos_ruta: hr.solidos_ruta ?? 0,
        crioscopia_ruta: hr.crioscopia_ruta ?? -0.53,
        st_carrotanque: hr.st_carrotanque ?? 0,
        grasa_muestra: hr.grasa_muestra ?? 0,
        proteina_muestra: hr.proteina_muestra ?? 0,
      });
      setEditEstaciones(hr.estaciones ? hr.estaciones.map((e) => ({ ...e })) : []);
    } else {
      const sr = singleSelected as SeguimientoRecord;
      setEditSeg({
        fecha: dmyToIso(sr.fecha) || todayIsoCol(),
        ruta: sr.ruta,
        seg_codigo: sr.seg_codigo,
        seg_quien_trajo: sr.seg_quien_trajo,
        seg_responsable: sr.seg_responsable,
        seg_vol_declarado: sr.seg_vol_declarado ?? 0,
        seg_solidos_ruta: sr.seg_solidos_ruta ?? 0,
        seg_crioscopia_ruta: sr.seg_crioscopia_ruta ?? -0.53,
        seg_grasa: sr.seg_grasa ?? 0,
        seg_st: sr.seg_st ?? 0,
        seg_proteina: sr.seg_proteina ?? 0,
        seg_ic: sr.seg_ic ?? -0.53,
        seg_agua: sr.seg_agua ?? 0,
        seg_alcohol: sr.seg_alcohol || 'N/A',
        seg_cloruros: sr.seg_cloruros || 'N/A',
        seg_neutralizantes: sr.seg_neutralizantes || 'N/A',
        seg_observaciones: sr.seg_observaciones || '',
      });
      setEditMuestras(sr.muestras ? sr.muestras.map((m) => ({ ...m })) : []);
    }
    setEditMode(true);
  };

  const handleSaveEdit = async () => {
    if (!singleSelected) return;
    if (singleSelected._db_table === 'rutas' && editHist) {
      const volEst = editEstaciones.reduce((a, e) => a + (Number(e.volumen) || 0), 0);
      const sumSt = editEstaciones.reduce(
        (a, e) => a + (e.volumen && e.solidos !== null ? Number(e.volumen) * Number(e.solidos) : 0),
        0
      );
      const sumIc = editEstaciones.reduce((a, e) => {
        const ic = parseNum(e.crioscopia);
        return a + (e.volumen && ic !== null ? Number(e.volumen) * ic : 0);
      }, 0);
      await api.updateHistorial('rutas', singleSelected._db_id, {
        fecha: isoToDmy(editHist.fecha),
        ruta: String(editHist.ruta || '').toUpperCase(),
        placa: String(editHist.placa || '').toUpperCase(),
        conductor: String(editHist.conductor || '').toUpperCase(),
        volumen_declarado: Number(editHist.volumen_declarado) || 0,
        vol_estaciones: volEst,
        diferencia: volEst - (Number(editHist.volumen_declarado) || 0),
        solidos_ruta: Number(editHist.solidos_ruta) || 0,
        crioscopia_ruta: Number(editHist.crioscopia_ruta) || 0,
        st_pond: volEst ? Number((sumSt / volEst).toFixed(2)) : null,
        ic_pond: volEst ? Number((sumIc / volEst).toFixed(3)) : null,
        estaciones: editEstaciones,
      });
    } else if (singleSelected._db_table === 'transuiza' && editHist) {
      const stCar = Number(editHist.st_carrotanque) || 0;
      const stM = Number(editHist.solidos_ruta) || 0;
      await api.updateHistorial('transuiza', singleSelected._db_id, {
        fecha: isoToDmy(editHist.fecha),
        placa: String(editHist.placa || '').toUpperCase(),
        st_carrotanque: stCar,
        solidos_ruta: stM,
        grasa_muestra: Number(editHist.grasa_muestra) || 0,
        proteina_muestra: Number(editHist.proteina_muestra) || 0,
        diferencia_solidos: Number((stCar - stM).toFixed(2)),
      });
    } else if (singleSelected._db_table === 'acompanamientos' && editSeg) {
      const volTot = editMuestras.reduce((a, m) => a + (Number(m._volumen) || 0), 0);
      const sumSt = editMuestras.reduce(
        (a, m) => a + (m._volumen && m._st !== null ? Number(m._volumen) * Number(m._st) : 0),
        0
      );
      const sumIc = editMuestras.reduce(
        (a, m) => a + (m._volumen && m._ic !== null ? Number(m._volumen) * Number(m._ic) : 0),
        0
      );
      const volDec = Number(editSeg.seg_vol_declarado) || 0;
      await api.updateSeguimiento('acompanamientos', singleSelected._db_id, {
        fecha: isoToDmy(editSeg.fecha),
        ruta: String(editSeg.ruta || '').toUpperCase(),
        seg_quien_trajo: String(editSeg.seg_quien_trajo || '').toUpperCase(),
        seg_vol_declarado: volDec,
        seg_vol_muestras: volTot || null,
        seg_diferencia_vol: volTot ? volDec - volTot : null,
        seg_solidos_ruta: Number(editSeg.seg_solidos_ruta) || 0,
        seg_crioscopia_ruta: Number(editSeg.seg_crioscopia_ruta) || 0,
        seg_st_pond: volTot ? Number((sumSt / volTot).toFixed(2)) : null,
        seg_ic_pond: volTot ? Number((sumIc / volTot).toFixed(3)) : null,
        muestras: editMuestras,
      });
    } else if (singleSelected._db_table === 'contramuestras' && editSeg) {
      await api.updateSeguimiento('contramuestras', singleSelected._db_id, {
        fecha: isoToDmy(editSeg.fecha),
        seg_responsable: String(editSeg.seg_responsable || '').toUpperCase(),
        muestras: editMuestras,
      });
    } else if (singleSelected._db_table === 'seguimientos_estaciones' && editSeg) {
      await api.updateSeguimiento('seguimientos_estaciones', singleSelected._db_id, {
        fecha: isoToDmy(editSeg.fecha),
        seg_codigo: String(editSeg.seg_codigo || '').toUpperCase(),
        seg_grasa: parseNum(editSeg.seg_grasa),
        seg_st: parseNum(editSeg.seg_st),
        seg_proteina: parseNum(editSeg.seg_proteina),
        seg_ic: parseNum(editSeg.seg_ic),
        seg_agua: parseNum(editSeg.seg_agua),
        seg_alcohol: editSeg.seg_alcohol,
        seg_cloruros: editSeg.seg_cloruros,
        seg_neutralizantes: editSeg.seg_neutralizantes,
        seg_observaciones: String(editSeg.seg_observaciones || '').toUpperCase(),
      });
    }

    setEditMode(false);
    await loadData();
  };

  const handleConfirmDelete = async () => {
    const histTargets: Array<{ table: string; id: number }> = [];
    const segTargets: Array<{ table: string; id: number }> = [];
    for (const k of selectedKeys) {
      const [table, idStr] = k.split(':');
      const id = Number(idStr);
      if (table === 'rutas' || table === 'transuiza') histTargets.push({ table, id });
      else segTargets.push({ table, id });
    }
    if (histTargets.length > 0) await api.bulkDeleteHistorial(histTargets);
    if (segTargets.length > 0) await api.bulkDeleteSeguimientos(segTargets);
    setSelectedKeys([]);
    setConfirmDelete(false);
    setEditMode(false);
    await loadData();
  };

  const nDesviaciones = useMemo(
    () =>
      activeRows.filter(
        (r) => r.tipo_seguimiento === 'RUTAS' && calcularEstadoCalidad(r as HistorialRecord) === 'DESVIACIÓN'
      ).length,
    [activeRows]
  );

  return (
    <div className="space-y-4">
      <div className="ql-section-title">📊 Historial de Rutas</div>

      {/* Filters */}
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 space-y-3">
        <div className="font-semibold text-[#374151] text-sm">🔍 Filtros de búsqueda</div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="ql-label">FECHA DESDE</label>
            <input
              type="date"
              className="ql-input"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">FECHA HASTA</label>
            <input
              type="date"
              className="ql-input"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">REGISTRO</label>
            <select
              className="ql-input"
              value={filtroTipo}
              onChange={(e) => {
                setFiltroTipo(e.target.value as any);
                setSelectedKeys([]);
                setEditMode(false);
              }}
            >
              <option value="TODOS">TODOS</option>
              <option value="RUTAS">RUTAS</option>
              <option value="TRANSUIZA">TRANSUIZA</option>
              <option value="SEGUIMIENTOS">SEGUIMIENTOS</option>
            </select>
          </div>
          {filtroTipo === 'SEGUIMIENTOS' && (
            <div>
              <label className="ql-label">📋 SUB-TIPO</label>
              <select
                className="ql-input"
                value={filtroSubtipo}
                onChange={(e) => setFiltroSubtipo(e.target.value)}
              >
                <option value="TODOS">TODOS</option>
                <option value="ESTACIONES">ESTACIONES</option>
                <option value="ACOMPAÑAMIENTOS">ACOMPAÑAMIENTOS</option>
                <option value="CONTRAMUESTRAS SOLICITADAS">CONTRAMUESTRAS SOLICITADAS</option>
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="ql-label">📍 RUTA</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="Nombre de ruta…"
              value={filtroRuta}
              onChange={(e) => setFiltroRuta(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className="ql-label">🚛 PLACA</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="Ej: ABC123"
              value={filtroPlaca}
              onChange={(e) => setFiltroPlaca(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className="ql-label">🔖 CÓDIGO ESTACIÓN</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="Ej: 6008"
              value={filtroCodigo}
              onChange={(e) => setFiltroCodigo(e.target.value.toUpperCase())}
            />
          </div>
        </div>

        {warn && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
            {warn}
          </div>
        )}

        <div>
          <button
            type="button"
            disabled={loading}
            onClick={handleSearch}
            className="ql-btn-primary px-6"
          >
            {loading ? 'Buscando...' : '🔍 BUSCAR'}
          </button>
        </div>
      </div>

      {!searched ? (
        <div className="rounded-lg bg-[#EAF1FA] border border-[#C8DEFA] px-4 py-3 text-sm text-[#0056A3]">
          Selecciona el rango de fechas y presiona <strong>🔍 BUSCAR</strong> para ver el historial.
        </div>
      ) : buscarPorCodigo ? (
        /* Search by Station Code — 4 sections */
        <div className="space-y-4">
          <div className="font-bold text-[#374151]">
            🔍 Resultados para código{' '}
            <span className="text-[#0056A3]">{filtroCodigo.trim().toUpperCase()}</span> —{' '}
            {filteredSeg.length + rutasByCode.length} registro(s) en total
          </div>

          {(
            [
              ['ESTACIONES', '🏗️'],
              ['ACOMPAÑAMIENTOS', '🚌'],
              ['CONTRAMUESTRAS SOLICITADAS', '🧪'],
            ] as const
          ).map(([sub, emoji]) => {
            const items = filteredSeg.filter((s) => s.sub_tipo_seguimiento === sub);
            return (
              <div key={sub} className="space-y-2">
                <div className="ql-section-title">
                  {emoji} {sub} — {items.length} registro(s)
                </div>
                {items.length === 0 ? (
                  <div className="rounded-lg bg-[#EAF1FA] border border-[#C8DEFA] px-3.5 py-2 text-xs text-[#0056A3]">
                    No hay datos para este código en esta sección.
                  </div>
                ) : (
                  <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                        <tr>
                          <th className="px-3 py-2">Fecha</th>
                          <th className="px-3 py-2">Código</th>
                          <th className="px-3 py-2">Ruta</th>
                          <th className="px-3 py-2">Entregado Por</th>
                          <th className="px-3 py-2">Grasa (%)</th>
                          <th className="px-3 py-2">ST (%)</th>
                          <th className="px-3 py-2">IC (°C)</th>
                          <th className="px-3 py-2">Guardado En</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((r) => (
                          <tr key={rowKey(r)} className="border-t border-[#E5E7EB]">
                            <td className="px-3 py-2">{r.fecha}</td>
                            <td className="px-3 py-2 font-bold">{r.seg_codigo || r.seg_id_muestra}</td>
                            <td className="px-3 py-2">{r.ruta || '—'}</td>
                            <td className="px-3 py-2">{r.seg_quien_trajo || r.seg_responsable || '—'}</td>
                            <td className="px-3 py-2">{r.seg_grasa?.toFixed(2) ?? '—'}</td>
                            <td className="px-3 py-2">{r.seg_st?.toFixed(2) ?? '—'}</td>
                            <td className="px-3 py-2">{r.seg_ic?.toFixed(3) ?? '—'}</td>
                            <td className="px-3 py-2">{r.guardado_en}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          <div className="ql-section-title">🚛 RUTAS — {rutasByCode.length} registro(s)</div>
          {rutasByCode.length === 0 ? (
            <div className="rounded-lg bg-[#EAF1FA] border border-[#C8DEFA] px-3.5 py-2 text-xs text-[#0056A3]">
              No hay datos para este código en esta sección.
            </div>
          ) : (
            <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                  <tr>
                    <th className="px-3 py-2">Fecha</th>
                    <th className="px-3 py-2">Ruta</th>
                    <th className="px-3 py-2">Placa</th>
                    <th className="px-3 py-2">Conductor</th>
                    <th className="px-3 py-2">Vol. Decl. (L)</th>
                    <th className="px-3 py-2">Vol. Est. (L)</th>
                    <th className="px-3 py-2">ST Ruta (%)</th>
                    <th className="px-3 py-2">IC Ruta (°C)</th>
                    <th className="px-3 py-2">Guardado En</th>
                  </tr>
                </thead>
                <tbody>
                  {rutasByCode.map((r) => (
                    <tr key={rowKey(r)} className="border-t border-[#E5E7EB]">
                      <td className="px-3 py-2">{r.fecha}</td>
                      <td className="px-3 py-2 font-bold">{r.ruta}</td>
                      <td className="px-3 py-2">{r.placa}</td>
                      <td className="px-3 py-2">{r.conductor}</td>
                      <td className="px-3 py-2">{r.volumen_declarado ?? '—'}</td>
                      <td className="px-3 py-2">{r.vol_estaciones ?? '—'}</td>
                      <td className="px-3 py-2">{r.solidos_ruta?.toFixed(2) ?? '—'}</td>
                      <td className="px-3 py-2">{r.crioscopia_ruta?.toFixed(3) ?? '—'}</td>
                      <td className="px-3 py-2">{r.guardado_en}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Standard Table View */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-bold text-sm text-[#1F2937]">
              {activeRows.length} registro(s) encontrado(s)
            </div>
            {nDesviaciones > 0 && (
              <div className="text-sm font-semibold text-[#9C0006]">
                ⚠️ {nDesviaciones} desviación(es)
              </div>
            )}
          </div>

          <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
            {filtroTipo === 'TRANSUIZA' ? (
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                  <tr>
                    <th className="px-2.5 py-2.5 w-8"></th>
                    <th className="px-2.5 py-2.5">TIPO</th>
                    <th className="px-2.5 py-2.5">FECHA</th>
                    <th className="px-2.5 py-2.5">PLACA</th>
                    <th className="px-2.5 py-2.5">ST CARROTANQUE (%)</th>
                    <th className="px-2.5 py-2.5">GRASA (%)</th>
                    <th className="px-2.5 py-2.5">ST MUESTRA (%)</th>
                    <th className="px-2.5 py-2.5">PROTEÍNA (%)</th>
                    <th className="px-2.5 py-2.5">DIF. SÓLIDOS</th>
                    <th className="px-2.5 py-2.5">GUARDADO EN</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeRows as HistorialRecord[]).map((r) => {
                    const k = rowKey(r);
                    const checked = selectedKeys.includes(k);
                    return (
                      <tr
                        key={k}
                        onClick={() => toggleRow(k)}
                        className={`border-t border-[#E5E7EB] cursor-pointer ${
                          checked ? 'bg-[#DBEAFE]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="px-2.5 py-2">
                          <input type="checkbox" checked={checked} readOnly />
                        </td>
                        <td className="px-2.5 py-2 font-semibold">{r.tipo_seguimiento}</td>
                        <td className="px-2.5 py-2">{r.fecha}</td>
                        <td className="px-2.5 py-2 font-bold">{r.placa}</td>
                        <td className="px-2.5 py-2">{r.st_carrotanque?.toFixed(2) ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.grasa_muestra?.toFixed(2) ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.solidos_ruta?.toFixed(2) ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.proteina_muestra?.toFixed(2) ?? '—'}</td>
                        <td
                          className="px-2.5 py-2 font-bold"
                          style={
                            r.diferencia_solidos !== null && Math.abs(r.diferencia_solidos) > 0.5
                              ? { backgroundColor: '#FFC7CE', color: '#9C0006' }
                              : undefined
                          }
                        >
                          {r.diferencia_solidos !== null
                            ? `${r.diferencia_solidos >= 0 ? '+' : ''}${r.diferencia_solidos.toFixed(2)}`
                            : '—'}
                        </td>
                        <td className="px-2.5 py-2">{r.guardado_en}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : filtroTipo === 'RUTAS' ? (
              <table className="w-full text-xs text-left border-collapse min-w-[960px]">
                <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                  <tr>
                    <th className="px-2.5 py-2.5 w-8"></th>
                    <th className="px-2.5 py-2.5">FECHA</th>
                    <th className="px-2.5 py-2.5">RUTA</th>
                    <th className="px-2.5 py-2.5">PLACA</th>
                    <th className="px-2.5 py-2.5">CONDUCTOR</th>
                    <th className="px-2.5 py-2.5">VOL. DECL. (L)</th>
                    <th className="px-2.5 py-2.5">VOL. EST. (L)</th>
                    <th className="px-2.5 py-2.5">DIFER. (L)</th>
                    <th className="px-2.5 py-2.5">ST RUTA (%)</th>
                    <th className="px-2.5 py-2.5">IC RUTA (°C)</th>
                    <th className="px-2.5 py-2.5">ST POND</th>
                    <th className="px-2.5 py-2.5">IC POND</th>
                    <th className="px-2.5 py-2.5">Nº EST.</th>
                    <th className="px-2.5 py-2.5">GUARDADO EN</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeRows as HistorialRecord[]).map((r) => {
                    const k = rowKey(r);
                    const checked = selectedKeys.includes(k);
                    const desvSt =
                      r.solidos_ruta !== null && r.solidos_ruta > 0 && r.solidos_ruta < 12.6;
                    const desvIc =
                      r.crioscopia_ruta !== null &&
                      (r.crioscopia_ruta > -0.535 || r.crioscopia_ruta < -0.55);
                    const redStyle = {
                      backgroundColor: '#FFC7CE',
                      color: '#9C0006',
                      fontWeight: 700,
                    };
                    return (
                      <tr
                        key={k}
                        onClick={() => toggleRow(k)}
                        className={`border-t border-[#E5E7EB] cursor-pointer ${
                          checked ? 'bg-[#DBEAFE]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="px-2.5 py-2">
                          <input type="checkbox" checked={checked} readOnly />
                        </td>
                        <td className="px-2.5 py-2">{r.fecha}</td>
                        <td className="px-2.5 py-2 font-bold" style={desvSt || desvIc ? redStyle : undefined}>
                          {r.ruta}
                        </td>
                        <td className="px-2.5 py-2">{r.placa}</td>
                        <td className="px-2.5 py-2">{r.conductor}</td>
                        <td className="px-2.5 py-2">{r.volumen_declarado ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.vol_estaciones ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.diferencia ?? '—'}</td>
                        <td className="px-2.5 py-2" style={desvSt ? redStyle : undefined}>
                          {r.solidos_ruta?.toFixed(2) ?? '—'}
                        </td>
                        <td className="px-2.5 py-2" style={desvIc ? redStyle : undefined}>
                          {r.crioscopia_ruta?.toFixed(3) ?? '—'}
                        </td>
                        <td className="px-2.5 py-2">{r.st_pond?.toFixed(2) ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.ic_pond?.toFixed(3) ?? '—'}</td>
                        <td className="px-2.5 py-2">{r.num_estaciones ?? 0}</td>
                        <td className="px-2.5 py-2">{r.guardado_en}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-left border-collapse min-w-[900px]">
                <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                  <tr>
                    <th className="px-2.5 py-2.5 w-8"></th>
                    <th className="px-2.5 py-2.5">TIPO / SUB-TIPO</th>
                    <th className="px-2.5 py-2.5">FECHA</th>
                    <th className="px-2.5 py-2.5">RUTA / CÓDIGO</th>
                    <th className="px-2.5 py-2.5">PLACA / ENTREGADO POR</th>
                    <th className="px-2.5 py-2.5">ST (%)</th>
                    <th className="px-2.5 py-2.5">IC (°C)</th>
                    <th className="px-2.5 py-2.5">GUARDADO EN</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.map((r: any) => {
                    const k = rowKey(r);
                    const checked = selectedKeys.includes(k);
                    const isSeg = r.tipo_seguimiento === 'SEGUIMIENTOS';
                    return (
                      <tr
                        key={k}
                        onClick={() => toggleRow(k)}
                        className={`border-t border-[#E5E7EB] cursor-pointer ${
                          checked ? 'bg-[#DBEAFE]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="px-2.5 py-2">
                          <input type="checkbox" checked={checked} readOnly />
                        </td>
                        <td className="px-2.5 py-2 font-semibold">
                          {isSeg ? r.sub_tipo_seguimiento : r.tipo_seguimiento}
                        </td>
                        <td className="px-2.5 py-2">{r.fecha}</td>
                        <td className="px-2.5 py-2 font-bold">
                          {r.ruta || r.seg_codigo || r.seg_id_muestra || '—'}
                        </td>
                        <td className="px-2.5 py-2">
                          {r.placa || r.seg_quien_trajo || r.seg_responsable || '—'}
                        </td>
                        <td className="px-2.5 py-2">
                          {(r.solidos_ruta ?? r.seg_st ?? r.seg_solidos_ruta)?.toFixed?.(2) ?? '—'}
                        </td>
                        <td className="px-2.5 py-2">
                          {(r.crioscopia_ruta ?? r.seg_ic ?? r.seg_crioscopia_ruta)?.toFixed?.(3) ?? '—'}
                        </td>
                        <td className="px-2.5 py-2">{r.guardado_en}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Export & Admin Action Bar */}
          {activeRows.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={handleExportExcel} className="ql-btn-primary text-sm">
                ⬇️ DESCARGAR EXCEL
              </button>
              {totalImagesCount > 0 ? (
                <button
                  type="button"
                  disabled={zipBusy}
                  onClick={handleExportZip}
                  className="ql-btn-secondary text-sm"
                >
                  {zipBusy ? 'Generando ZIP...' : `📸 EVIDENCIAS (${totalImagesCount})`}
                </button>
              ) : (
                <span className="text-xs text-[#6B7280]">📷 Sin imágenes adjuntas</span>
              )}
              <span className="text-xs text-[#374151] font-medium">
                {selectedKeys.length > 0
                  ? `📋 ${selectedKeys.length} fila(s) seleccionada(s)`
                  : `📋 ${activeRows.length} registro(s) filtrados`}
              </span>
            </div>
          )}

          {selectedKeys.length > 0 && isAdmin && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={selectedKeys.length !== 1}
                onClick={startEdit}
                className="ql-btn-secondary text-sm"
              >
                ✏️ Modificar
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditMode(false);
                  setConfirmDelete(true);
                }}
                className="ql-btn-secondary text-sm text-red-700 border-red-300"
              >
                🗑️ Eliminar ({selectedKeys.length})
              </button>
            </div>
          )}

          {/* Delete Confirmation */}
          {confirmDelete && selectedKeys.length > 0 && (
            <div className="rounded-[10px] border border-red-300 bg-red-50 p-4 space-y-3">
              <div className="font-bold text-[#9C0006]">
                🗑️ ¿Confirmar eliminación de{' '}
                {selectedKeys.length === 1 ? '1 registro' : `${selectedKeys.length} registros`}?
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="ql-btn-primary bg-red-700 border-red-700 text-sm"
                >
                  🗑️ Confirmar eliminación
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="ql-btn-secondary text-sm"
                >
                  ✖ Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Detail / Edit Panel for single selected record */}
          {singleSelected && (
            <div className="space-y-3 pt-2 border-t border-[#D1DCE7]">
              <div className="bg-[#0056A3] rounded-lg px-4 py-2.5 flex flex-wrap items-center gap-3 text-white">
                <span className="font-bold tracking-wide">
                  {singleSelected.tipo_seguimiento === 'TRANSUIZA'
                    ? '🔍 DETALLE TRANSUIZA'
                    : singleSelected.tipo_seguimiento === 'RUTAS'
                    ? '🔍 DETALLE DE RUTA'
                    : `🔬 DETALLE ${(singleSelected as SeguimientoRecord).sub_tipo_seguimiento}`}
                </span>
                <span className="text-sm text-[#CCE0F5]">
                  {(singleSelected as any).placa ||
                    (singleSelected as any).ruta ||
                    (singleSelected as any).seg_codigo ||
                    '—'}{' '}
                  · {singleSelected.fecha}
                </span>
              </div>

              {editMode ? (
                <div className="ql-card space-y-4">
                  {singleSelected._db_table === 'rutas' && editHist && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                          <label className="ql-label">FECHA</label>
                          <input
                            type="date"
                            className="ql-input"
                            value={editHist.fecha}
                            onChange={(e) => setEditHist({ ...editHist, fecha: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="ql-label">RUTA</label>
                          <input
                            className="ql-input uppercase"
                            value={editHist.ruta}
                            onChange={(e) =>
                              setEditHist({ ...editHist, ruta: e.target.value.toUpperCase() })
                            }
                          />
                        </div>
                        <div>
                          <label className="ql-label">PLACA</label>
                          <input
                            className="ql-input uppercase"
                            value={editHist.placa}
                            onChange={(e) =>
                              setEditHist({ ...editHist, placa: e.target.value.toUpperCase() })
                            }
                          />
                        </div>
                        <div>
                          <label className="ql-label">CONDUCTOR</label>
                          <input
                            className="ql-input uppercase"
                            value={editHist.conductor}
                            onChange={(e) =>
                              setEditHist({ ...editHist, conductor: e.target.value.toUpperCase() })
                            }
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="ql-label">VOLUMEN DECLARADO (L)</label>
                          <input
                            type="number"
                            className="ql-input"
                            value={editHist.volumen_declarado}
                            onChange={(e) =>
                              setEditHist({ ...editHist, volumen_declarado: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <label className="ql-label">ST RUTA (%)</label>
                          <input
                            type="number"
                            step="0.01"
                            className="ql-input"
                            value={editHist.solidos_ruta}
                            onChange={(e) =>
                              setEditHist({ ...editHist, solidos_ruta: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <label className="ql-label">IC RUTA (°C)</label>
                          <input
                            type="number"
                            step="0.001"
                            className="ql-input"
                            value={editHist.crioscopia_ruta}
                            onChange={(e) =>
                              setEditHist({ ...editHist, crioscopia_ruta: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      {editEstaciones.length > 0 && (
                        <div className="overflow-x-auto bg-white border rounded-lg">
                          <table className="w-full text-xs">
                            <thead className="bg-[#EAF1FA] text-[#0056A3] font-bold">
                              <tr>
                                <th className="p-2">CÓDIGO</th>
                                <th className="p-2">GRASA</th>
                                <th className="p-2">ST</th>
                                <th className="p-2">PROT</th>
                                <th className="p-2">CRIOS</th>
                                <th className="p-2">VOL</th>
                                <th className="p-2">ALC</th>
                                <th className="p-2">CLOR</th>
                                <th className="p-2">NEUT</th>
                                <th className="p-2">OBS</th>
                              </tr>
                            </thead>
                            <tbody>
                              {editEstaciones.map((e, i) => (
                                <tr key={i} className="border-t">
                                  <td className="p-1">
                                    <input
                                      className="ql-input py-1 px-1.5 text-xs w-20 uppercase"
                                      value={e.codigo || ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i
                                              ? { ...row, codigo: ev.target.value.toUpperCase() }
                                              : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="number"
                                      step="0.01"
                                      className="ql-input py-1 px-1.5 text-xs w-16"
                                      value={e.grasa ?? ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i ? { ...row, grasa: parseNum(ev.target.value) } : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="number"
                                      step="0.01"
                                      className="ql-input py-1 px-1.5 text-xs w-16"
                                      value={e.solidos ?? ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i
                                              ? { ...row, solidos: parseNum(ev.target.value) }
                                              : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="number"
                                      step="0.01"
                                      className="ql-input py-1 px-1.5 text-xs w-16"
                                      value={e.proteina ?? ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i
                                              ? { ...row, proteina: parseNum(ev.target.value) }
                                              : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      className="ql-input py-1 px-1.5 text-xs w-20"
                                      value={e.crioscopia ?? ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i ? { ...row, crioscopia: ev.target.value } : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="number"
                                      className="ql-input py-1 px-1.5 text-xs w-20"
                                      value={e.volumen ?? ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i
                                              ? { ...row, volumen: parseNum(ev.target.value) }
                                              : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                  {(['alcohol', 'cloruros', 'neutralizantes'] as const).map((fld) => (
                                    <td key={fld} className="p-1">
                                      <select
                                        className="ql-input py-1 px-1 text-xs"
                                        value={e[fld] || 'N/A'}
                                        onChange={(ev) =>
                                          setEditEstaciones((prev) =>
                                            prev.map((row, idx) =>
                                              idx === i ? { ...row, [fld]: ev.target.value } : row
                                            )
                                          )
                                        }
                                      >
                                        {OPCIONES_TRI_RUTA.map((o) => (
                                          <option key={o} value={o}>
                                            {o}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  ))}
                                  <td className="p-1">
                                    <input
                                      className="ql-input py-1 px-1.5 text-xs w-28 uppercase"
                                      value={e.obs || ''}
                                      onChange={(ev) =>
                                        setEditEstaciones((prev) =>
                                          prev.map((row, idx) =>
                                            idx === i
                                              ? { ...row, obs: ev.target.value.toUpperCase() }
                                              : row
                                          )
                                        )
                                      }
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}

                  {singleSelected._db_table === 'transuiza' && editHist && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="ql-label">FECHA</label>
                        <input
                          type="date"
                          className="ql-input"
                          value={editHist.fecha}
                          onChange={(e) => setEditHist({ ...editHist, fecha: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="ql-label">PLACA</label>
                        <input
                          className="ql-input uppercase"
                          value={editHist.placa}
                          onChange={(e) =>
                            setEditHist({ ...editHist, placa: e.target.value.toUpperCase() })
                          }
                        />
                      </div>
                      <div>
                        <label className="ql-label">ST CARROTANQUE (%)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="ql-input"
                          value={editHist.st_carrotanque}
                          onChange={(e) =>
                            setEditHist({ ...editHist, st_carrotanque: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="ql-label">GRASA (%)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="ql-input"
                          value={editHist.grasa_muestra}
                          onChange={(e) =>
                            setEditHist({ ...editHist, grasa_muestra: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="ql-label">ST MUESTRA (%)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="ql-input"
                          value={editHist.solidos_ruta}
                          onChange={(e) =>
                            setEditHist({ ...editHist, solidos_ruta: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="ql-label">PROTEÍNA (%)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="ql-input"
                          value={editHist.proteina_muestra}
                          onChange={(e) =>
                            setEditHist({ ...editHist, proteina_muestra: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {singleSelected.tipo_seguimiento === 'SEGUIMIENTOS' && editSeg && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="ql-label">FECHA</label>
                        <input
                          type="date"
                          className="ql-input"
                          value={editSeg.fecha}
                          onChange={(e) => setEditSeg({ ...editSeg, fecha: e.target.value })}
                        />
                      </div>
                      {singleSelected._db_table === 'seguimientos_estaciones' && (
                        <>
                          <div>
                            <label className="ql-label">CÓDIGO</label>
                            <input
                              className="ql-input uppercase"
                              value={editSeg.seg_codigo}
                              onChange={(e) =>
                                setEditSeg({ ...editSeg, seg_codigo: e.target.value.toUpperCase() })
                              }
                            />
                          </div>
                          <div>
                            <label className="ql-label">ST (%)</label>
                            <input
                              type="number"
                              step="0.01"
                              className="ql-input"
                              value={editSeg.seg_st}
                              onChange={(e) => setEditSeg({ ...editSeg, seg_st: e.target.value })}
                            />
                          </div>
                          <div>
                            <label className="ql-label">IC (°C)</label>
                            <input
                              type="number"
                              step="0.001"
                              className="ql-input"
                              value={editSeg.seg_ic}
                              onChange={(e) => setEditSeg({ ...editSeg, seg_ic: e.target.value })}
                            />
                          </div>
                          <div>
                            <label className="ql-label">ALCOHOL</label>
                            <select
                              className="ql-input"
                              value={editSeg.seg_alcohol}
                              onChange={(e) =>
                                setEditSeg({ ...editSeg, seg_alcohol: e.target.value })
                              }
                            >
                              {OPCIONES_TRI_SEG.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="ql-label">OBSERVACIONES</label>
                            <input
                              className="ql-input uppercase"
                              value={editSeg.seg_observaciones}
                              onChange={(e) =>
                                setEditSeg({
                                  ...editSeg,
                                  seg_observaciones: e.target.value.toUpperCase(),
                                })
                              }
                            />
                          </div>
                        </>
                      )}
                      {singleSelected._db_table === 'acompanamientos' && (
                        <>
                          <div>
                            <label className="ql-label">RUTA</label>
                            <input
                              className="ql-input uppercase"
                              value={editSeg.ruta}
                              onChange={(e) =>
                                setEditSeg({ ...editSeg, ruta: e.target.value.toUpperCase() })
                              }
                            />
                          </div>
                          <div>
                            <label className="ql-label">ENTREGADO POR</label>
                            <input
                              className="ql-input uppercase"
                              value={editSeg.seg_quien_trajo}
                              onChange={(e) =>
                                setEditSeg({
                                  ...editSeg,
                                  seg_quien_trajo: e.target.value.toUpperCase(),
                                })
                              }
                            />
                          </div>
                          <div>
                            <label className="ql-label">VOL. DECLARADO (L)</label>
                            <input
                              type="number"
                              className="ql-input"
                              value={editSeg.seg_vol_declarado}
                              onChange={(e) =>
                                setEditSeg({ ...editSeg, seg_vol_declarado: e.target.value })
                              }
                            />
                          </div>
                          <div>
                            <label className="ql-label">ST RUTA (%)</label>
                            <input
                              type="number"
                              step="0.01"
                              className="ql-input"
                              value={editSeg.seg_solidos_ruta}
                              onChange={(e) =>
                                setEditSeg({ ...editSeg, seg_solidos_ruta: e.target.value })
                              }
                            />
                          </div>
                          <div>
                            <label className="ql-label">IC RUTA (°C)</label>
                            <input
                              type="number"
                              step="0.001"
                              className="ql-input"
                              value={editSeg.seg_crioscopia_ruta}
                              onChange={(e) =>
                                setEditSeg({ ...editSeg, seg_crioscopia_ruta: e.target.value })
                              }
                            />
                          </div>
                        </>
                      )}
                      {singleSelected._db_table === 'contramuestras' && (
                        <div>
                          <label className="ql-label">ENTREGADO POR</label>
                          <input
                            className="ql-input uppercase"
                            value={editSeg.seg_responsable}
                            onChange={(e) =>
                              setEditSeg({
                                ...editSeg,
                                seg_responsable: e.target.value.toUpperCase(),
                              })
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button type="button" onClick={handleSaveEdit} className="ql-btn-primary text-sm">
                      💾 GUARDAR CAMBIOS
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="ql-btn-secondary text-sm"
                    >
                      ✖ CANCELAR
                    </button>
                  </div>
                </div>
              ) : (
                /* Read-Only Detail View */
                <div className="space-y-3">
                  {singleSelected.tipo_seguimiento === 'RUTAS' && (() => {
                    const r = singleSelected as HistorialRecord;
                    const difOk = r.diferencia === null || Math.abs(r.diferencia) <= 20;
                    const stOk = r.solidos_ruta === null || r.solidos_ruta >= 12.6;
                    const icOk =
                      r.crioscopia_ruta === null ||
                      (r.crioscopia_ruta >= -0.55 && r.crioscopia_ruta <= -0.53);
                    return (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          <KpiCard label="RUTA" value={r.ruta || '—'} />
                          <KpiCard label="PLACA" value={r.placa || '—'} />
                          <KpiCard label="CONDUCTOR" value={r.conductor || '—'} />
                          <KpiCard label="Nº ESTACIONES" value={String(r.num_estaciones ?? 0)} />
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                          <KpiCard
                            label="VOL. DECLARADO"
                            value={r.volumen_declarado ? `${r.volumen_declarado.toLocaleString()} L` : '—'}
                          />
                          <KpiCard
                            label="VOL. ESTACIONES"
                            value={r.vol_estaciones ? `${r.vol_estaciones.toLocaleString()} L` : '—'}
                          />
                          <KpiCard
                            label="DIFERENCIA"
                            value={
                              r.diferencia !== null
                                ? `${r.diferencia >= 0 ? '+' : ''}${r.diferencia.toLocaleString()} L`
                                : '—'
                            }
                            badge={r.diferencia !== null ? (difOk ? '✔ OK' : '⚠ DIFER.') : null}
                            badgeOk={difOk}
                          />
                          <KpiCard
                            label="ST RUTA (%)"
                            value={r.solidos_ruta !== null ? `${r.solidos_ruta.toFixed(2)} %` : '—'}
                            badge={
                              r.solidos_ruta !== null ? (stOk ? '✔ CONFORME' : '✖ DESVIACIÓN') : null
                            }
                            badgeOk={stOk}
                          />
                          <KpiCard
                            label="IC RUTA (°C)"
                            value={
                              r.crioscopia_ruta !== null ? `${r.crioscopia_ruta.toFixed(3)} °C` : '—'
                            }
                            badge={
                              r.crioscopia_ruta !== null
                                ? icOk
                                  ? '✔ CONFORME'
                                  : '✖ DESVIACIÓN'
                                : null
                            }
                            badgeOk={icOk}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <KpiCard
                            label="ST PONDERADO (%)"
                            value={r.st_pond !== null ? `${r.st_pond.toFixed(2)} %` : '—'}
                          />
                          <KpiCard
                            label="IC PONDERADO (°C)"
                            value={r.ic_pond !== null ? `${r.ic_pond.toFixed(3)} °C` : '—'}
                          />
                        </div>

                        {r.estaciones && r.estaciones.length > 0 && (
                          <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
                            <div className="px-3 py-2 text-xs font-bold text-[#0056A3] border-b">
                              🏭 DETALLE DE ESTACIONES
                            </div>
                            <table className="w-full text-xs text-left border-collapse">
                              <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                                <tr>
                                  <th className="px-2.5 py-2">Código</th>
                                  <th className="px-2.5 py-2">Nombre Estación</th>
                                  <th className="px-2.5 py-2">Grasa</th>
                                  <th className="px-2.5 py-2">ST (%)</th>
                                  <th className="px-2.5 py-2">Prot.</th>
                                  <th className="px-2.5 py-2">Crios.</th>
                                  <th className="px-2.5 py-2">Agua (%)</th>
                                  <th className="px-2.5 py-2">Vol (L)</th>
                                  <th className="px-2.5 py-2">Alc</th>
                                  <th className="px-2.5 py-2">Clor</th>
                                  <th className="px-2.5 py-2">Neut</th>
                                  <th className="px-2.5 py-2">Obs</th>
                                </tr>
                              </thead>
                              <tbody>
                                {r.estaciones.map((e, idx) => {
                                  const stRed = e.solidos !== null && e.solidos > 0 && e.solidos < 12.6;
                                  const icNum = parseNum(e.crioscopia);
                                  const icRed = icNum !== null && icNum > -0.53;
                                  const aguaRed = e.agua_pct !== null && e.agua_pct > 0;
                                  const red = { backgroundColor: '#FFC7CE', color: '#9C0006', fontWeight: 700 };
                                  return (
                                    <tr key={idx} className="border-t border-[#E5E7EB]">
                                      <td className="px-2.5 py-2 font-bold">{e.codigo}</td>
                                      <td className="px-2.5 py-2 text-[#0056A3]">
                                        {catMap.get(String(e.codigo || '').toUpperCase()) || '—'}
                                      </td>
                                      <td className="px-2.5 py-2">{e.grasa?.toFixed(2) ?? '—'}</td>
                                      <td className="px-2.5 py-2" style={stRed ? red : undefined}>
                                        {e.solidos?.toFixed(2) ?? '—'}
                                      </td>
                                      <td className="px-2.5 py-2">{e.proteina?.toFixed(2) ?? '—'}</td>
                                      <td className="px-2.5 py-2" style={icRed ? red : undefined}>
                                        {icNum !== null ? icNum.toFixed(3) : '—'}
                                      </td>
                                      <td className="px-2.5 py-2" style={aguaRed ? red : undefined}>
                                        {e.agua_pct?.toFixed(1) ?? '—'}
                                      </td>
                                      <td className="px-2.5 py-2">{e.volumen ?? '—'}</td>
                                      <td className="px-2.5 py-2" style={e.alcohol === '+' ? red : undefined}>
                                        {e.alcohol}
                                      </td>
                                      <td className="px-2.5 py-2" style={e.cloruros === '+' ? red : undefined}>
                                        {e.cloruros}
                                      </td>
                                      <td className="px-2.5 py-2" style={e.neutralizantes === '+' ? red : undefined}>
                                        {e.neutralizantes}
                                      </td>
                                      <td className="px-2.5 py-2">{e.obs || '—'}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {singleSelected.tipo_seguimiento === 'TRANSUIZA' && (() => {
                    const r = singleSelected as HistorialRecord;
                    const ok = r.diferencia_solidos === null || Math.abs(r.diferencia_solidos) <= 0.5;
                    return (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                          <KpiCard label="PLACA" value={r.placa || '—'} />
                          <KpiCard label="FECHA" value={r.fecha || '—'} />
                          <KpiCard
                            label="ST CARROTANQUE (%)"
                            value={r.st_carrotanque !== null ? `${r.st_carrotanque.toFixed(2)} %` : '—'}
                          />
                          <KpiCard
                            label="ST MUESTRA (%)"
                            value={r.solidos_ruta !== null ? `${r.solidos_ruta.toFixed(2)} %` : '—'}
                          />
                          <KpiCard
                            label="DIF. SÓLIDOS"
                            value={
                              r.diferencia_solidos !== null
                                ? `${r.diferencia_solidos >= 0 ? '+' : ''}${r.diferencia_solidos.toFixed(2)} %`
                                : '—'
                            }
                            badge={r.diferencia_solidos !== null ? (ok ? '✔ OK' : '⚠ ALERTA') : null}
                            badgeOk={ok}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <KpiCard
                            label="GRASA (%)"
                            value={r.grasa_muestra !== null ? `${r.grasa_muestra.toFixed(2)} %` : '—'}
                          />
                          <KpiCard
                            label="PROTEÍNA (%)"
                            value={r.proteina_muestra !== null ? `${r.proteina_muestra.toFixed(2)} %` : '—'}
                          />
                        </div>
                      </>
                    );
                  })()}

                  {singleSelected.tipo_seguimiento === 'SEGUIMIENTOS' && (() => {
                    const s = singleSelected as SeguimientoRecord;
                    if (s.sub_tipo_seguimiento === 'ESTACIONES') {
                      return (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          <KpiCard label="CÓDIGO" value={s.seg_codigo || '—'} />
                          <KpiCard
                            label="ESTACIÓN"
                            value={catMap.get(s.seg_codigo.toUpperCase()) || '—'}
                          />
                          <KpiCard
                            label="ST (%)"
                            value={s.seg_st !== null ? `${s.seg_st.toFixed(2)} %` : '—'}
                          />
                          <KpiCard
                            label="IC (°C)"
                            value={s.seg_ic !== null ? `${s.seg_ic.toFixed(3)} °C` : '—'}
                          />
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          <KpiCard label="RUTA / EST." value={s.ruta || s.seg_id_muestra || '—'} />
                          <KpiCard
                            label="ENTREGADO POR"
                            value={s.seg_quien_trajo || s.seg_responsable || '—'}
                          />
                          <KpiCard label="MUESTRAS" value={String(s.muestras?.length || 0)} />
                          <KpiCard
                            label="ST POND (%)"
                            value={s.seg_st_pond !== null ? `${s.seg_st_pond.toFixed(2)} %` : '—'}
                          />
                        </div>
                        {s.muestras && s.muestras.length > 0 && (
                          <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
                            <table className="w-full text-xs text-left border-collapse">
                              <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                                <tr>
                                  <th className="px-2.5 py-2">Código</th>
                                  <th className="px-2.5 py-2">Nombre Estación</th>
                                  <th className="px-2.5 py-2">Vol / Prov.</th>
                                  <th className="px-2.5 py-2">Grasa</th>
                                  <th className="px-2.5 py-2">ST (%)</th>
                                  <th className="px-2.5 py-2">Prot.</th>
                                  <th className="px-2.5 py-2">IC (°C)</th>
                                  <th className="px-2.5 py-2">Agua</th>
                                  <th className="px-2.5 py-2">Alc/Clor/Neut</th>
                                  <th className="px-2.5 py-2">Obs</th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.muestras.map((m, idx) => (
                                  <tr key={idx} className="border-t border-[#E5E7EB]">
                                    <td className="px-2.5 py-2 font-bold">{m.ID}</td>
                                    <td className="px-2.5 py-2 text-[#0056A3]">
                                      {catMap.get(String(m.ID || '').toUpperCase()) || '—'}
                                    </td>
                                    <td className="px-2.5 py-2">
                                      {m._proveedor || (m._volumen ? `${m._volumen} L` : '—')}
                                    </td>
                                    <td className="px-2.5 py-2">{m._grasa?.toFixed(2) ?? '—'}</td>
                                    <td className="px-2.5 py-2">{m._st?.toFixed(2) ?? '—'}</td>
                                    <td className="px-2.5 py-2">{m._proteina?.toFixed(2) ?? '—'}</td>
                                    <td className="px-2.5 py-2">{m._ic?.toFixed(3) ?? '—'}</td>
                                    <td className="px-2.5 py-2">{m._agua?.toFixed(2) ?? '—'}</td>
                                    <td className="px-2.5 py-2">
                                      {m._alcohol} / {m._cloruros} / {m._neutralizantes}
                                    </td>
                                    <td className="px-2.5 py-2">{m._obs || '—'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {singleSelected.fotos_urls && singleSelected.fotos_urls.length > 0 && (
                    <div>
                      <div className="text-xs font-bold text-[#0056A3] mb-2">
                        📷 IMÁGENES DE MUESTRAS
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {singleSelected.fotos_urls.map((url, idx) => (
                          <img
                            key={idx}
                            src={url}
                            alt={`Evidencia ${idx + 1}`}
                            className="w-full h-40 object-cover rounded-lg border border-[#D1D5DB]"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
