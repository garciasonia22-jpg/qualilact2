import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HistorialRecord } from '../types';
import { api } from '../utils/api';
import { exportAlertasCsv } from '../utils/export';
import { dmyToIso, parseNum } from '../utils/quality';

const ST_MIN = 12.6;
const IC_REF = -0.53;
const TRANS_ALERT = 0.5;
const SERIES_COLORS = ['#0056A3', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#EF4444'];

export const DashboardView: React.FC = () => {
  const [tab, setTab] = useState<'RUTAS' | 'ESTACIONES' | 'TRANSUIZA'>('RUTAS');
  const [loading, setLoading] = useState(true);
  const [histAll, setHistAll] = useState<HistorialRecord[]>([]);

  // Filters
  const [rDesde, setRDesde] = useState('');
  const [rHasta, setRHasta] = useState('');
  const [rRuta, setRRuta] = useState('TODAS');
  const [rPlaca, setRPlaca] = useState('TODAS');

  const [eDesde, setEDesde] = useState('');
  const [eHasta, setEHasta] = useState('');
  const [eRuta, setERuta] = useState('TODAS');
  const [eCodigo, setECodigo] = useState('TODAS');

  const [tDesde, setTDesde] = useState('');
  const [tHasta, setTHasta] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .getHistorial()
      .then((rows) => {
        setHistAll(rows);
        const rutasDates = rows
          .filter((r) => r.tipo_seguimiento === 'RUTAS')
          .map((r) => dmyToIso(r.fecha))
          .filter(Boolean)
          .sort();
        if (rutasDates.length > 0) {
          setRDesde(rutasDates[0]);
          setRHasta(rutasDates[rutasDates.length - 1]);
          setEDesde(rutasDates[0]);
          setEHasta(rutasDates[rutasDates.length - 1]);
        }
        const transDates = rows
          .filter((r) => r.tipo_seguimiento === 'TRANSUIZA')
          .map((r) => dmyToIso(r.fecha))
          .filter(Boolean)
          .sort();
        if (transDates.length > 0) {
          setTDesde(transDates[0]);
          setTHasta(transDates[transDates.length - 1]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const rutasAll = useMemo(() => histAll.filter((r) => r.tipo_seguimiento === 'RUTAS'), [histAll]);
  const transAll = useMemo(
    () => histAll.filter((r) => r.tipo_seguimiento === 'TRANSUIZA'),
    [histAll]
  );

  // Flattened station readings
  const estacAll = useMemo(() => {
    const out: Array<{
      iso: string;
      fecha: string;
      ruta: string;
      placa: string;
      codigo: string;
      solidos: number | null;
      crioscopia: number | null;
    }> = [];
    for (const r of rutasAll) {
      const iso = dmyToIso(r.fecha);
      if (!iso) continue;
      for (const e of r.estaciones || []) {
        const cod = String(e.codigo || '').trim().toUpperCase();
        if (!cod) continue;
        out.push({
          iso,
          fecha: r.fecha,
          ruta: r.ruta,
          placa: r.placa,
          codigo: cod,
          solidos: parseNum(e.solidos),
          crioscopia: parseNum(e.crioscopia),
        });
      }
    }
    return out;
  }, [rutasAll]);

  // ── TAB 1: RUTAS ───────────────────────────────────────────────────────────
  const rutaOpts = useMemo(
    () => ['TODAS', ...Array.from(new Set(rutasAll.map((r) => r.ruta).filter(Boolean))).sort()],
    [rutasAll]
  );
  const placaOpts = useMemo(
    () => ['TODAS', ...Array.from(new Set(rutasAll.map((r) => r.placa).filter(Boolean))).sort()],
    [rutasAll]
  );

  const dfr = useMemo(
    () =>
      rutasAll.filter((r) => {
        const iso = dmyToIso(r.fecha);
        if (!iso) return false;
        if (rDesde && iso < rDesde) return false;
        if (rHasta && iso > rHasta) return false;
        if (rRuta !== 'TODAS' && r.ruta !== rRuta) return false;
        if (rPlaca !== 'TODAS' && r.placa !== rPlaca) return false;
        return true;
      }),
    [rutasAll, rDesde, rHasta, rRuta, rPlaca]
  );

  const rutasKpi = useMemo(() => {
    const stVals = dfr.map((r) => r.solidos_ruta).filter((v): v is number => v !== null);
    const icVals = dfr.map((r) => r.crioscopia_ruta).filter((v): v is number => v !== null);
    const avgSt = stVals.length ? stVals.reduce((a, b) => a + b, 0) / stVals.length : 0;
    const avgIc = icVals.length ? icVals.reduce((a, b) => a + b, 0) / icVals.length : 0;
    const pctSt = stVals.length
      ? (stVals.filter((v) => v >= ST_MIN).length / stVals.length) * 100
      : 0;
    const pctIc = icVals.length
      ? (icVals.filter((v) => v <= IC_REF).length / icVals.length) * 100
      : 0;
    return { n: dfr.length, avgSt, avgIc, pctSt, pctIc };
  }, [dfr]);

  const rutasDaily = useMemo(() => {
    const map = new Map<string, { fecha: string; iso: string; stSum: number; stN: number; icSum: number; icN: number }>();
    for (const r of dfr) {
      const iso = dmyToIso(r.fecha);
      const cur = map.get(iso) || { fecha: r.fecha, iso, stSum: 0, stN: 0, icSum: 0, icN: 0 };
      if (r.solidos_ruta !== null) {
        cur.stSum += r.solidos_ruta;
        cur.stN++;
      }
      if (r.crioscopia_ruta !== null) {
        cur.icSum += r.crioscopia_ruta;
        cur.icN++;
      }
      map.set(iso, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.iso.localeCompare(b.iso))
      .map((d) => ({
        fecha: d.fecha,
        st_avg: d.stN ? Number((d.stSum / d.stN).toFixed(2)) : null,
        ic_avg: d.icN ? Number((d.icSum / d.icN).toFixed(3)) : null,
      }));
  }, [dfr]);

  const rutasByRuta = useMemo(() => {
    const map = new Map<string, { ruta: string; stSum: number; stN: number; icSum: number; icN: number }>();
    for (const r of dfr) {
      const key = r.ruta || 'SIN RUTA';
      const cur = map.get(key) || { ruta: key, stSum: 0, stN: 0, icSum: 0, icN: 0 };
      if (r.solidos_ruta !== null) {
        cur.stSum += r.solidos_ruta;
        cur.stN++;
      }
      if (r.crioscopia_ruta !== null) {
        cur.icSum += r.crioscopia_ruta;
        cur.icN++;
      }
      map.set(key, cur);
    }
    return Array.from(map.values())
      .map((d) => ({
        ruta: d.ruta,
        st_avg: d.stN ? Number((d.stSum / d.stN).toFixed(2)) : 0,
        ic_avg: d.icN ? Number((d.icSum / d.icN).toFixed(3)) : -0.53,
      }))
      .sort((a, b) => b.st_avg - a.st_avg);
  }, [dfr]);

  // ── TAB 2: ESTACIONES ──────────────────────────────────────────────────────
  const dfe = useMemo(
    () =>
      estacAll.filter((r) => {
        if (eDesde && r.iso < eDesde) return false;
        if (eHasta && r.iso > eHasta) return false;
        if (eRuta !== 'TODAS' && r.ruta !== eRuta) return false;
        if (eCodigo !== 'TODAS' && r.codigo !== eCodigo) return false;
        return true;
      }),
    [estacAll, eDesde, eHasta, eRuta, eCodigo]
  );

  const estCodOpts = useMemo(
    () => ['TODAS', ...Array.from(new Set(estacAll.map((e) => e.codigo))).sort()],
    [estacAll]
  );

  const estKpi = useMemo(() => {
    const stVals = dfe.map((e) => e.solidos).filter((v): v is number => v !== null);
    const icVals = dfe.map((e) => e.crioscopia).filter((v): v is number => v !== null);
    return {
      n: dfe.length,
      avgSt: stVals.length ? stVals.reduce((a, b) => a + b, 0) / stVals.length : 0,
      avgIc: icVals.length ? icVals.reduce((a, b) => a + b, 0) / icVals.length : 0,
      pctSt: stVals.length ? (stVals.filter((v) => v >= ST_MIN).length / stVals.length) * 100 : 0,
    };
  }, [dfe]);

  const { estCodesActive, estSeriesSt, estSeriesIc, estSummary } = useMemo(() => {
    const codes = Array.from(new Set(dfe.map((e) => e.codigo))).sort();
    const datesMap = new Map<string, { iso: string; fecha: string; st: Record<string, number>; ic: Record<string, number> }>();
    for (const r of dfe) {
      const cur = datesMap.get(r.iso) || { iso: r.iso, fecha: r.fecha, st: {}, ic: {} };
      if (r.solidos !== null) cur.st[r.codigo] = r.solidos;
      if (r.crioscopia !== null) cur.ic[r.codigo] = r.crioscopia;
      datesMap.set(r.iso, cur);
    }
    const sortedDates = Array.from(datesMap.values()).sort((a, b) => a.iso.localeCompare(b.iso));
    const seriesSt = sortedDates.map((d) => ({ fecha: d.fecha, ...d.st }));
    const seriesIc = sortedDates.map((d) => ({ fecha: d.fecha, ...d.ic }));

    const summary = codes.map((cod) => {
      const sub = dfe.filter((r) => r.codigo === cod);
      const sts = sub.map((x) => x.solidos).filter((v): v is number => v !== null);
      const ics = sub.map((x) => x.crioscopia).filter((v): v is number => v !== null);
      const stProm = sts.length ? sts.reduce((a, b) => a + b, 0) / sts.length : 0;
      const icProm = ics.length ? ics.reduce((a, b) => a + b, 0) / ics.length : 0;
      return {
        codigo: cod,
        lecturas: sub.length,
        stProm,
        stMin: sts.length ? Math.min(...sts) : 0,
        stMax: sts.length ? Math.max(...sts) : 0,
        icProm,
        icMin: ics.length ? Math.min(...ics) : 0,
        icMax: ics.length ? Math.max(...ics) : 0,
        stOk: stProm >= ST_MIN,
        icOk: icProm <= IC_REF,
      };
    });

    return { estCodesActive: codes, estSeriesSt: seriesSt, estSeriesIc: seriesIc, estSummary: summary };
  }, [dfe]);

  // ── TAB 3: TRANSUIZA ───────────────────────────────────────────────────────
  const dft = useMemo(
    () =>
      transAll
        .filter((r) => {
          const iso = dmyToIso(r.fecha);
          if (!iso) return false;
          if (tDesde && iso < tDesde) return false;
          if (tHasta && iso > tHasta) return false;
          return true;
        })
        .map((r) => {
          const stM = r.solidos_ruta ?? 0;
          const stC = r.st_carrotanque ?? 0;
          const dif = Number(Math.abs(stM - stC).toFixed(3));
          return {
            ...r,
            stMuestra: stM,
            stCarrotanque: stC,
            diferenciaAbs: dif,
            alerta: dif > TRANS_ALERT,
            labelX: `${r.fecha} — ${r.placa}`,
          };
        }),
    [transAll, tDesde, tHasta]
  );

  const alertasConsolidadas = useMemo(() => {
    const out: Array<Record<string, any>> = [];
    for (const t of dft.filter((x) => x.alerta)) {
      out.push({
        FECHA: t.fecha,
        RUTA: t.ruta,
        PLACA: t.placa,
        'ST MUESTRA (%)': t.stMuestra.toFixed(2),
        'ST CARROTANQUE (%)': t.stCarrotanque.toFixed(2),
        'DIFERENCIA (%)': t.diferenciaAbs.toFixed(3),
        'IC (°H)': '—',
        'TIPO ALERTA': `DIFERENCIA ST > ${TRANS_ALERT}%`,
      });
    }
    for (const r of rutasAll) {
      const iso = dmyToIso(r.fecha);
      if (!iso) continue;
      if (tDesde && iso < tDesde) continue;
      if (tHasta && iso > tHasta) continue;
      if (r.crioscopia_ruta !== null && r.crioscopia_ruta > IC_REF) {
        out.push({
          FECHA: r.fecha,
          RUTA: r.ruta,
          PLACA: r.placa,
          'ST MUESTRA (%)': r.solidos_ruta?.toFixed(2) ?? '—',
          'ST CARROTANQUE (%)': '—',
          'DIFERENCIA (%)': '—',
          'IC (°H)': r.crioscopia_ruta.toFixed(3),
          'TIPO ALERTA': `IC FUERA DE RANGO (> ${IC_REF} °H)`,
        });
      }
    }
    return out;
  }, [dft, rutasAll, tDesde, tHasta]);

  if (loading) {
    return (
      <div className="py-12 text-center text-[#0056A3] font-semibold">
        🐄 Cargando datos del dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D1DCE7] pb-2">
        {(
          [
            ['RUTAS', '📊 GESTIÓN DE RUTAS'],
            ['ESTACIONES', '🏠 ESTACIONES'],
            ['TRANSUIZA', '🏭 AUDITORÍA TRANSUIZA'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setTab(val)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              tab === val
                ? 'bg-[#0056A3] text-white shadow-sm'
                : 'bg-white text-[#4B5563] border border-[#D1D5DB] hover:border-[#0056A3] hover:text-[#0056A3]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: GESTIÓN DE RUTAS */}
      {tab === 'RUTAS' && (
        <div className="space-y-4">
          <div className="ql-section-title">🔎 FILTROS</div>
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="ql-label">DESDE</label>
              <input
                type="date"
                className="ql-input"
                value={rDesde}
                onChange={(e) => setRDesde(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">HASTA</label>
              <input
                type="date"
                className="ql-input"
                value={rHasta}
                onChange={(e) => setRHasta(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">RUTA</label>
              <select className="ql-input" value={rRuta} onChange={(e) => setRRuta(e.target.value)}>
                {rutaOpts.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="ql-label">PLACA</label>
              <select
                className="ql-input"
                value={rPlaca}
                onChange={(e) => setRPlaca(e.target.value)}
              >
                {placaOpts.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {dfr.length === 0 ? (
            <div className="rounded-lg bg-[#EAF1FA] border border-[#C8DEFA] px-4 py-3 text-sm text-[#0056A3]">
              Sin registros RUTAS para el período/filtros seleccionados.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">REGISTROS</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">{rutasKpi.n}</div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">ST PROM.</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {rutasKpi.avgSt.toFixed(2)}%
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">
                    {rutasKpi.avgSt >= ST_MIN ? '✔ OK' : '⚠ BAJO'} — mín {ST_MIN}%
                  </div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">IC PROM.</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {rutasKpi.avgIc.toFixed(3)} °H
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">
                    {rutasKpi.avgIc <= IC_REF ? '✔ OK' : '⚠ AGUA'} — ref {IC_REF}
                  </div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">CONF. ST / IC</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {rutasKpi.pctSt.toFixed(0)}% / {rutasKpi.pctIc.toFixed(0)}%
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">ST conforme / IC conforme</div>
                </div>
              </div>

              <div className="ql-section-title">🚛 COMPORTAMIENTO POR RUTAS</div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
                  <div className="text-xs font-bold text-[#0056A3] mb-3">
                    TENDENCIA ST — RUTAS (%)
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={rutasDaily}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                      <YAxis domain={[11.8, 13.6]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <ReferenceLine y={ST_MIN} stroke="#EF4444" strokeDasharray="5 5" label="mín 12.60%" />
                      <Line
                        type="monotone"
                        dataKey="st_avg"
                        name="ST prom. (%)"
                        stroke="#0056A3"
                        strokeWidth={2}
                        dot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
                  <div className="text-xs font-bold text-[#0056A3] mb-3">
                    TENDENCIA IC — RUTAS (°H)
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={rutasDaily}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                      <YAxis domain={[-0.56, -0.51]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <ReferenceLine y={IC_REF} stroke="#EF4444" strokeDasharray="5 5" label="ref -0.530" />
                      <Line
                        type="monotone"
                        dataKey="ic_avg"
                        name="IC prom. (°H)"
                        stroke="#10B981"
                        strokeWidth={2}
                        dot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
                <div className="text-xs font-bold text-[#0056A3] mb-3">
                  ST E IC PROMEDIO POR RUTA
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={rutasByRuta}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="ruta" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" domain={[11.5, 14.0]} tick={{ fontSize: 11 }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[-0.57, -0.5]}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Legend />
                    <ReferenceLine yAxisId="left" y={ST_MIN} stroke="#EF4444" strokeDasharray="4 4" />
                    <Bar yAxisId="left" dataKey="st_avg" name="ST prom. (%)" barSize={42}>
                      {rutasByRuta.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={entry.st_avg < ST_MIN ? '#EF4444' : '#0056A3'}
                        />
                      ))}
                    </Bar>
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="ic_avg"
                      name="IC prom. (°H)"
                      stroke="#F59E0B"
                      strokeWidth={2.5}
                      dot={{ r: 5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: ESTACIONES */}
      {tab === 'ESTACIONES' && (
        <div className="space-y-4">
          <div className="ql-section-title">🔎 FILTROS</div>
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="ql-label">DESDE</label>
              <input
                type="date"
                className="ql-input"
                value={eDesde}
                onChange={(e) => setEDesde(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">HASTA</label>
              <input
                type="date"
                className="ql-input"
                value={eHasta}
                onChange={(e) => setEHasta(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">RUTA</label>
              <select className="ql-input" value={eRuta} onChange={(e) => setERuta(e.target.value)}>
                {rutaOpts.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="ql-label">CÓDIGO DE ESTACIÓN</label>
              <select
                className="ql-input"
                value={eCodigo}
                onChange={(e) => setECodigo(e.target.value)}
              >
                {estCodOpts.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {dfe.length === 0 ? (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              Sin datos para los filtros seleccionados.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">LECTURAS</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">{estKpi.n}</div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">ST PROM.</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {estKpi.avgSt.toFixed(2)}%
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">
                    {estKpi.avgSt >= ST_MIN ? '✔ OK' : '⚠ BAJO'} — mín {ST_MIN}%
                  </div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">IC PROM.</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {estKpi.avgIc.toFixed(3)} °H
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">
                    {estKpi.avgIc <= IC_REF ? '✔ OK' : '⚠ AGUA'} — ref {IC_REF}
                  </div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">CONF. ST</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {estKpi.pctSt.toFixed(0)}%
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">Lecturas ≥ 12.60%</div>
                </div>
              </div>

              <div className="ql-section-title">📈 SÓLIDOS TOTALES POR ESTACIÓN</div>
              <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={estSeriesSt}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis domain={[11.8, 13.6]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <ReferenceLine y={ST_MIN} stroke="#EF4444" strokeDasharray="4 4" />
                    {estCodesActive.map((cod, i) => (
                      <Line
                        key={cod}
                        type="monotone"
                        dataKey={cod}
                        name={`Est. ${cod}`}
                        stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                        strokeWidth={2}
                        connectNulls
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="ql-section-title">🌡️ CRIOSCOPIA POR ESTACIÓN</div>
              <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={estSeriesIc}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis domain={[-0.56, -0.51]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <ReferenceLine y={IC_REF} stroke="#EF4444" strokeDasharray="4 4" />
                    {estCodesActive.map((cod, i) => (
                      <Line
                        key={cod}
                        type="monotone"
                        dataKey={cod}
                        name={`Est. ${cod}`}
                        stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                        strokeWidth={2}
                        connectNulls
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="ql-section-title">📋 RESUMEN POR ESTACIÓN</div>
              <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                    <tr>
                      <th className="px-3 py-2.5">CÓDIGO</th>
                      <th className="px-3 py-2.5">LECTURAS</th>
                      <th className="px-3 py-2.5">ST PROM. (%)</th>
                      <th className="px-3 py-2.5">ST MÍN. (%)</th>
                      <th className="px-3 py-2.5">ST MÁX. (%)</th>
                      <th className="px-3 py-2.5">IC PROM. (°H)</th>
                      <th className="px-3 py-2.5">IC MÍN. (°H)</th>
                      <th className="px-3 py-2.5">IC MÁX. (°H)</th>
                      <th className="px-3 py-2.5">ST ≥ 12.60</th>
                      <th className="px-3 py-2.5">IC ≤ −0.530</th>
                    </tr>
                  </thead>
                  <tbody>
                    {estSummary.map((row) => {
                      const ok = row.stOk && row.icOk;
                      return (
                        <tr
                          key={row.codigo}
                          className="border-t border-[#E5E7EB]"
                          style={{
                            backgroundColor: ok ? '#F0FDF4' : '#FEF2F2',
                            color: ok ? '#15803D' : '#B91C1C',
                          }}
                        >
                          <td className="px-3 py-2 font-bold">{row.codigo}</td>
                          <td className="px-3 py-2">{row.lecturas}</td>
                          <td className="px-3 py-2">{row.stProm.toFixed(2)}</td>
                          <td className="px-3 py-2">{row.stMin.toFixed(2)}</td>
                          <td className="px-3 py-2">{row.stMax.toFixed(2)}</td>
                          <td className="px-3 py-2">{row.icProm.toFixed(3)}</td>
                          <td className="px-3 py-2">{row.icMin.toFixed(3)}</td>
                          <td className="px-3 py-2">{row.icMax.toFixed(3)}</td>
                          <td className="px-3 py-2 font-bold">{row.stOk ? '✔' : '✖'}</td>
                          <td className="px-3 py-2 font-bold">{row.icOk ? '✔' : '✖'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: AUDITORÍA TRANSUIZA */}
      {tab === 'TRANSUIZA' && (
        <div className="space-y-4">
          <div className="ql-section-title">📅 FILTRO DE FECHA</div>
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <div>
              <label className="ql-label">DESDE</label>
              <input
                type="date"
                className="ql-input"
                value={tDesde}
                onChange={(e) => setTDesde(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">HASTA</label>
              <input
                type="date"
                className="ql-input"
                value={tHasta}
                onChange={(e) => setTHasta(e.target.value)}
              />
            </div>
          </div>

          {dft.length === 0 ? (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              No hay datos TRANSUIZA para el período seleccionado.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">REGISTROS TRANSUIZA</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">{dft.length}</div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">ST MUESTRA PROM.</div>
                  <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
                    {(dft.reduce((a, b) => a + b.stMuestra, 0) / dft.length).toFixed(2)}%
                  </div>
                </div>
                <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
                  <div className="text-xs font-bold text-[#6B7280]">ALERTAS DIFERENCIA</div>
                  <div className="text-2xl font-extrabold text-red-600 mt-1">
                    {dft.filter((x) => x.alerta).length}
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">Diferencia &gt; {TRANS_ALERT}%</div>
                </div>
              </div>

              <div className="ql-section-title">📊 ST MUESTRA vs. ST CARROTANQUE</div>
              <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
                <ResponsiveContainer width="100%" height={320}>
                  <ComposedChart data={dft}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="labelX" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" domain={[11.5, 14.5]} tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 2]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <ReferenceLine yAxisId="left" y={ST_MIN} stroke="#EF4444" strokeDasharray="4 4" />
                    <Bar yAxisId="left" dataKey="stMuestra" name="ST MUESTRA (%)" fill="#0056A3" barSize={28} />
                    <Bar yAxisId="left" dataKey="stCarrotanque" name="ST CARROTANQUE (%)" fill="#F59E0B" barSize={28} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="diferenciaAbs"
                      name="DIFERENCIA (%)"
                      stroke="#EF4444"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      dot={{ r: 5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="ql-section-title">📋 DETALLE DE REGISTROS</div>
              <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                    <tr>
                      <th className="px-3 py-2.5">FECHA</th>
                      <th className="px-3 py-2.5">PLACA</th>
                      <th className="px-3 py-2.5">ST MUESTRA (%)</th>
                      <th className="px-3 py-2.5">ST CARROTANQUE (%)</th>
                      <th className="px-3 py-2.5">DIFERENCIA (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dft.map((r) => (
                      <tr
                        key={r._db_id}
                        className="border-t border-[#E5E7EB]"
                        style={
                          r.alerta
                            ? { backgroundColor: '#FEE2E2', color: '#B91C1C', fontWeight: 600 }
                            : undefined
                        }
                      >
                        <td className="px-3 py-2">{r.fecha}</td>
                        <td className="px-3 py-2 font-bold">{r.placa}</td>
                        <td className="px-3 py-2">{r.stMuestra.toFixed(2)}</td>
                        <td className="px-3 py-2">{r.stCarrotanque.toFixed(2)}</td>
                        <td className="px-3 py-2">{r.diferenciaAbs.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ql-section-title">🚨 REPORTE DE ALERTAS</div>
              {alertasConsolidadas.length === 0 ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
                  ✅ No se encontraron alertas en el período seleccionado.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700 font-semibold">
                    ⚠️ {alertasConsolidadas.length} alerta(s) detectada(s) en el período.
                  </div>
                  <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                        <tr>
                          {Object.keys(alertasConsolidadas[0]).map((col) => (
                            <th key={col} className="px-3 py-2">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {alertasConsolidadas.map((row, idx) => (
                          <tr key={idx} className="border-t border-[#E5E7EB]">
                            {Object.values(row).map((v, vi) => (
                              <td key={vi} className="px-3 py-2">
                                {String(v)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => exportAlertasCsv(alertasConsolidadas)}
                className="ql-btn-primary text-sm"
              >
                🚨 GENERAR REPORTE DE ALERTAS (CSV)
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
