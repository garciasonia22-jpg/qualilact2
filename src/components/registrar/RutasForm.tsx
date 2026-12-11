import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { OPCIONES_TRI_RUTA } from '../../constants';
import type { RutaEstacionRow, StationCatalogItem, UploadedImage } from '../../types';
import { api } from '../../utils/api';
import {
  isoToDmy,
  nowColFormatted,
  parseNum,
  sanitizePlaca,
  sanitizeRutaName,
  todayIsoCol,
} from '../../utils/quality';
import { ImageUploader } from '../ImageUploader';

const DRAFT_KEY = 'qualilact_draft_rutas_v1';

interface RutasFormProps {
  catalogo: StationCatalogItem[];
  resetSignal: number;
}

export const RutasForm: React.FC<RutasFormProps> = ({ catalogo, resetSignal }) => {
  const catMap = useMemo(
    () => new Map(catalogo.map((c) => [c.codigo.toUpperCase(), c.nombre])),
    [catalogo]
  );

  const [fecha, setFecha] = useState(todayIsoCol());
  const [nombreRuta, setNombreRuta] = useState('');
  const [placa, setPlaca] = useState('');
  const [conductor, setConductor] = useState('');
  const [volumen, setVolumen] = useState('');
  const [solidosRaw, setSolidosRaw] = useState('');
  const [crioscopiaRaw, setCrioscopiaRaw] = useState('-0.');
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [imgsConfirmed, setImgsConfirmed] = useState(false);

  // New station sub-form
  const [stCodigo, setStCodigo] = useState('');
  const [stVol, setStVol] = useState('');
  const [stGrasa, setStGrasa] = useState('');
  const [stSolidos, setStSolidos] = useState('');
  const [stProteina, setStProteina] = useState('');
  const [stCrio, setStCrio] = useState('-0.');
  const [stAgua, setStAgua] = useState('');
  const [stAlcohol, setStAlcohol] = useState('N/A');
  const [stCloruros, setStCloruros] = useState('N/A');
  const [stNeutral, setStNeutral] = useState('N/A');
  const [stObs, setStObs] = useState('');

  const [estaciones, setEstaciones] = useState<RutaEstacionRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Restore draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.fecha) setFecha(d.fecha);
      if (d.nombreRuta) setNombreRuta(d.nombreRuta);
      if (d.placa) setPlaca(d.placa);
      if (d.conductor) setConductor(d.conductor);
      if (d.volumen) setVolumen(d.volumen);
      if (d.solidosRaw) setSolidosRaw(d.solidosRaw);
      if (d.crioscopiaRaw) setCrioscopiaRaw(d.crioscopiaRaw);
      if (Array.isArray(d.estaciones)) setEstaciones(d.estaciones);
    } catch {
      // ignore corrupted draft
    }
  }, []);

  // Autosave draft
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          fecha,
          nombreRuta,
          placa,
          conductor,
          volumen,
          solidosRaw,
          crioscopiaRaw,
          estaciones,
        })
      );
    } catch {
      // ignore storage full
    }
  }, [fecha, nombreRuta, placa, conductor, volumen, solidosRaw, crioscopiaRaw, estaciones]);

  const resetAll = () => {
    setFecha(todayIsoCol());
    setNombreRuta('');
    setPlaca('');
    setConductor('');
    setVolumen('');
    setSolidosRaw('');
    setCrioscopiaRaw('-0.');
    setImages([]);
    setImgsConfirmed(false);
    setEstaciones([]);
    clearSubForm();
    localStorage.removeItem(DRAFT_KEY);
  };

  useEffect(() => {
    if (resetSignal > 0) resetAll();
  }, [resetSignal]);

  const clearSubForm = () => {
    setStCodigo('');
    setStVol('');
    setStGrasa('');
    setStSolidos('');
    setStProteina('');
    setStCrio('-0.');
    setStAgua('');
    setStAlcohol('N/A');
    setStCloruros('N/A');
    setStNeutral('N/A');
    setStObs('');
  };

  const solidosVal = parseNum(solidosRaw);
  const solidosInvalid = solidosRaw.trim() !== '' && solidosVal === null;
  const solidosBajo = solidosVal !== null && solidosVal > 0 && solidosVal < 12.6;

  const crioVal = parseNum(crioscopiaRaw);
  const crioInvalid =
    crioscopiaRaw.trim() !== '' &&
    !['-', '-0', '-0.'].includes(crioscopiaRaw.trim()) &&
    crioVal === null;

  const stSolidosVal = parseNum(stSolidos);
  const stCrioVal = parseNum(stCrio);
  const stNombreResuelto = catMap.get(stCodigo.trim().toUpperCase()) || '';

  const handleAddEstacion = () => {
    setEstaciones((prev) => [
      ...prev,
      {
        codigo: stCodigo.trim().toUpperCase(),
        grasa: parseNum(stGrasa),
        solidos: stSolidosVal,
        proteina: parseNum(stProteina),
        crioscopia: stCrioVal !== null ? stCrio.trim() : null,
        volumen: parseNum(stVol) !== null ? Math.round(Number(parseNum(stVol))) : null,
        alcohol: stAlcohol,
        cloruros: stCloruros,
        neutralizantes: stNeutral,
        agua_pct: stCrioVal !== null && stCrioVal > -0.53 ? parseNum(stAgua) : null,
        obs: stObs.trim().toUpperCase(),
      },
    ]);
    clearSubForm();
  };

  const updateRowField = (idx: number, field: keyof RutaEstacionRow, value: any) => {
    setEstaciones((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const removeRow = (idx: number) => {
    setEstaciones((prev) => prev.filter((_, i) => i !== idx));
  };

  // Calculations
  const volRuta = parseNum(volumen) ? Math.round(Number(parseNum(volumen))) : 0;
  const volEstTotal = estaciones.reduce((acc, e) => acc + (Number(e.volumen) || 0), 0);
  const diferencia = volRuta ? volEstTotal - volRuta : 0;

  const { stPond, icPond } = useMemo(() => {
    let volTot = 0;
    let sumSt = 0;
    let sumIc = 0;
    let hasSt = false;
    let hasIc = false;
    for (const e of estaciones) {
      const v = parseNum(e.volumen) || 0;
      volTot += v;
      const s = parseNum(e.solidos);
      const cr = parseNum(e.crioscopia);
      if (v > 0 && s !== null) {
        sumSt += v * s;
        hasSt = true;
      }
      if (v > 0 && cr !== null) {
        sumIc += v * cr;
        hasIc = true;
      }
    }
    return {
      stPond: volTot && hasSt ? Number((sumSt / volTot).toFixed(2)) : null,
      icPond: volTot && hasIc ? Number((sumIc / volTot).toFixed(3)) : null,
    };
  }, [estaciones]);

  const handleSaveRuta = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await api.saveHistorial({
        tipo_seguimiento: 'RUTAS',
        fecha: isoToDmy(fecha),
        ruta: nombreRuta,
        placa,
        conductor: conductor.toUpperCase(),
        volumen_declarado: volRuta || null,
        vol_estaciones: volEstTotal || null,
        diferencia: volRuta ? diferencia : null,
        solidos_ruta: solidosVal,
        crioscopia_ruta: crioVal,
        st_pond: stPond,
        ic_pond: icPond,
        num_estaciones: estaciones.length,
        guardado_en: nowColFormatted(),
        estaciones,
        images,
      });
      resetAll();
      setFeedback({ type: 'ok', msg: '✅ Ruta guardada en el historial correctamente.' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al guardar la ruta.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5 mb-1">
        <span className="text-[1.35rem]">📋</span>
        <h1 className="text-[1.35rem] font-bold text-[#0056A3] tracking-[0.5px]">
          SEGUIMIENTO DE RUTAS
        </h1>
      </div>

      {/* Datos de Identificación */}
      <div className="ql-section-title">📋 Datos de Identificación</div>
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="ql-label">📅 FECHA DE LA RUTA</label>
            <input
              type="date"
              className="ql-input"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">📍 NOMBRE DE LA RUTA</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="ESCRIBA AQUÍ..."
              value={nombreRuta}
              onChange={(e) => setNombreRuta(sanitizeRutaName(e.target.value))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="ql-label">🚚 PLACA DE VEHÍCULO</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="AAA000"
              value={placa}
              onChange={(e) => setPlaca(sanitizePlaca(e.target.value))}
            />
          </div>
          <div>
            <label className="ql-label">👤 CONDUCTOR</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="NOMBRE COMPLETO"
              value={conductor}
              onChange={(e) => setConductor(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className="ql-label">📦 VOLUMEN (L)</label>
            <input
              type="number"
              min={0}
              step={1}
              className="ql-input"
              placeholder="DIGITE VOLUMEN"
              value={volumen}
              onChange={(e) => setVolumen(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Análisis de Calidad de Ruta */}
      <div className="ql-section-title">🧪 Análisis de Calidad de Ruta</div>
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="ql-label">SÓLIDOS TOTALES (%)</label>
            <input
              type="text"
              className={`ql-input ${solidosBajo ? 'ql-input-error' : ''}`}
              placeholder="Ej: 12.80"
              value={solidosRaw}
              onChange={(e) => setSolidosRaw(e.target.value)}
            />
            {solidosInvalid && (
              <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
                ⚠️ Ingrese un número válido
              </div>
            )}
            {solidosBajo && (
              <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
                🚨 ALERTA: SÓLIDOS POR DEBAJO DE 12.60%
              </div>
            )}
            {solidosVal !== null && solidosVal >= 12.6 && (
              <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700 font-medium">
                ✅ Sólidos dentro del parámetro
              </div>
            )}
          </div>

          <div>
            <label className="ql-label">CRIOSCOPIA (°C)</label>
            <input
              type="text"
              className="ql-input"
              placeholder="-0.530"
              value={crioscopiaRaw}
              onChange={(e) => setCrioscopiaRaw(e.target.value)}
            />
            {crioInvalid && (
              <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
                ⚠️ Ingrese un número válido
              </div>
            )}
            {crioVal !== null && crioVal > -0.535 && (
              <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
                🚨 ALERTA: CRIOSCOPIA FUERA DE RANGO (MAYOR A -0.535)
              </div>
            )}
            {crioVal !== null && crioVal < -0.55 && (
              <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
                🚨 ALERTA: CRIOSCOPIA FUERA DE RANGO (MENOR A -0.550)
              </div>
            )}
            {crioVal !== null && crioVal <= -0.535 && crioVal >= -0.55 && (
              <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700 font-medium">
                ✅ Crioscopia dentro del parámetro
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Imágenes */}
      <div className="ql-section-title">📷 Imágenes de Muestras</div>
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
        <ImageUploader
          label="ADJUNTAR IMÁGENES DE MUESTRAS DE LA RUTA"
          images={images}
          confirmed={imgsConfirmed}
          onChange={(imgs) => {
            setImages(imgs);
            setImgsConfirmed(false);
          }}
          onConfirm={() => setImgsConfirmed(true)}
        />
      </div>

      {/* Agregar Estación */}
      <div className="ql-card space-y-3">
        <div className="font-bold text-[#1F2937] text-[15px]">
          Agregar Estación — #{estaciones.length + 1}
          {stNombreResuelto && (
            <span className="text-[#0056A3] ml-2">· {stNombreResuelto}</span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="ql-label">CÓDIGO</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="CÓDIGO"
              value={stCodigo}
              onChange={(e) => setStCodigo(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className="ql-label">VOLUMEN (L)</label>
            <input
              type="number"
              min={0}
              step={1}
              className="ql-input"
              placeholder="0"
              value={stVol}
              onChange={(e) => setStVol(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">GRASA (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={stGrasa}
              onChange={(e) => setStGrasa(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">SÓL. TOT. (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={stSolidos}
              onChange={(e) => setStSolidos(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">PROTEÍNA (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={stProteina}
              onChange={(e) => setStProteina(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">CRIOSCOPIA (°C)</label>
            <input
              type="text"
              className="ql-input"
              placeholder="-0.530"
              value={stCrio}
              onChange={(e) => setStCrio(e.target.value)}
            />
          </div>
        </div>

        {stSolidosVal !== null && stSolidosVal > 0 && stSolidosVal < 12.6 && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
            🚨 SÓLIDOS POR DEBAJO DE 12.60%
          </div>
        )}

        {stCrioVal !== null && stCrioVal > -0.53 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
            <div className="md:col-span-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-sm text-amber-800 font-semibold">
              💧 ALERTA: PRESENCIA DE AGUA — CRIOSCOPIA MAYOR A -0.530
            </div>
            <div>
              <label className="ql-label">% AGUA AÑADIDA</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                className="ql-input"
                placeholder="0.0"
                value={stAgua}
                onChange={(e) => setStAgua(e.target.value)}
              />
            </div>
          </div>
        )}

        {stCrioVal !== null && stCrioVal < -0.55 && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
            🚨 ALERTA: CRIOSCOPIA FUERA DE RANGO (MENOR A -0.550)
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="ql-label">ALCOHOL</label>
            <select
              className="ql-input"
              value={stAlcohol}
              onChange={(e) => setStAlcohol(e.target.value)}
            >
              {OPCIONES_TRI_RUTA.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ql-label">CLORUROS</label>
            <select
              className="ql-input"
              value={stCloruros}
              onChange={(e) => setStCloruros(e.target.value)}
            >
              {OPCIONES_TRI_RUTA.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ql-label">NEUTRALIZANTES</label>
            <select
              className="ql-input"
              value={stNeutral}
              onChange={(e) => setStNeutral(e.target.value)}
            >
              {OPCIONES_TRI_RUTA.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="ql-label">OBSERVACIONES</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="Ingrese observaciones..."
              value={stObs}
              onChange={(e) => setStObs(e.target.value.toUpperCase())}
            />
          </div>
        </div>

        <button type="button" onClick={handleAddEstacion} className="ql-btn-primary w-full">
          💾 GUARDAR ESTACIÓN
        </button>
      </div>

      {/* Calidad por Estación Table */}
      <div className="ql-section-title">📦 Calidad por Estación ({estaciones.length})</div>
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse min-w-[920px]">
          <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
            <tr>
              <th className="px-2.5 py-2.5 border-b">Código</th>
              <th className="px-2.5 py-2.5 border-b">Nombre Estación</th>
              <th className="px-2.5 py-2.5 border-b">Grasa (%)</th>
              <th className="px-2.5 py-2.5 border-b">Sól.Tot. (%)</th>
              <th className="px-2.5 py-2.5 border-b">Proteína (%)</th>
              <th className="px-2.5 py-2.5 border-b">Crioscopia</th>
              <th className="px-2.5 py-2.5 border-b">% Agua</th>
              <th className="px-2.5 py-2.5 border-b">Volumen (L)</th>
              <th className="px-2.5 py-2.5 border-b">Alc.</th>
              <th className="px-2.5 py-2.5 border-b">Clor.</th>
              <th className="px-2.5 py-2.5 border-b">Neut.</th>
              <th className="px-2.5 py-2.5 border-b">Obs</th>
              <th className="px-2 py-2.5 border-b text-center">Acción</th>
            </tr>
          </thead>
          <tbody>
            {estaciones.length === 0 ? (
              <tr>
                <td colSpan={13} className="px-4 py-6 text-center text-[#6B7280]">
                  Agregue estaciones usando el formulario superior.
                </td>
              </tr>
            ) : (
              estaciones.map((e, idx) => (
                <tr key={idx} className="border-b border-[#E5E7EB] hover:bg-[#F8FAFC]">
                  <td className="p-1.5">
                    <input
                      className="ql-input py-1 px-2 text-xs uppercase w-20"
                      value={e.codigo}
                      onChange={(ev) =>
                        updateRowField(idx, 'codigo', ev.target.value.toUpperCase())
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5 font-semibold text-[#0056A3]">
                    {catMap.get(e.codigo.trim().toUpperCase()) || '—'}
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step="0.01"
                      className="ql-input py-1 px-2 text-xs w-16"
                      value={e.grasa ?? ''}
                      onChange={(ev) => updateRowField(idx, 'grasa', parseNum(ev.target.value))}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step="0.01"
                      className="ql-input py-1 px-2 text-xs w-16"
                      value={e.solidos ?? ''}
                      onChange={(ev) => updateRowField(idx, 'solidos', parseNum(ev.target.value))}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step="0.01"
                      className="ql-input py-1 px-2 text-xs w-16"
                      value={e.proteina ?? ''}
                      onChange={(ev) => updateRowField(idx, 'proteina', parseNum(ev.target.value))}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="text"
                      className="ql-input py-1 px-2 text-xs w-20"
                      value={e.crioscopia ?? ''}
                      onChange={(ev) => updateRowField(idx, 'crioscopia', ev.target.value)}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step="0.1"
                      className="ql-input py-1 px-2 text-xs w-16"
                      value={e.agua_pct ?? ''}
                      onChange={(ev) => updateRowField(idx, 'agua_pct', parseNum(ev.target.value))}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step="1"
                      className="ql-input py-1 px-2 text-xs w-20"
                      value={e.volumen ?? ''}
                      onChange={(ev) => updateRowField(idx, 'volumen', parseNum(ev.target.value))}
                    />
                  </td>
                  <td className="p-1.5">
                    <select
                      className="ql-input py-1 px-1.5 text-xs"
                      value={e.alcohol}
                      onChange={(ev) => updateRowField(idx, 'alcohol', ev.target.value)}
                    >
                      {OPCIONES_TRI_RUTA.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1.5">
                    <select
                      className="ql-input py-1 px-1.5 text-xs"
                      value={e.cloruros}
                      onChange={(ev) => updateRowField(idx, 'cloruros', ev.target.value)}
                    >
                      {OPCIONES_TRI_RUTA.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1.5">
                    <select
                      className="ql-input py-1 px-1.5 text-xs"
                      value={e.neutralizantes}
                      onChange={(ev) => updateRowField(idx, 'neutralizantes', ev.target.value)}
                    >
                      {OPCIONES_TRI_RUTA.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1.5">
                    <input
                      type="text"
                      className="ql-input py-1 px-2 text-xs w-28 uppercase"
                      value={e.obs}
                      onChange={(ev) =>
                        updateRowField(idx, 'obs', ev.target.value.toUpperCase())
                      }
                    />
                  </td>
                  <td className="p-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      title="Eliminar fila"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Volume Reconciliation & Weighted Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-3 text-center">
          <div className="text-[11px] font-bold text-[#6C8CA8] uppercase">
            VOLUMEN DECLARADO DE RUTA (L)
          </div>
          <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
            {volRuta ? volRuta.toLocaleString() : '—'}
          </div>
        </div>
        <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-3 text-center">
          <div className="text-[11px] font-bold text-[#6C8CA8] uppercase">
            VOLUMEN SUMA ESTACIONES (L)
          </div>
          <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
            {volEstTotal ? volEstTotal.toLocaleString() : '—'}
          </div>
        </div>
        <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-3 text-center">
          <div className="text-[11px] font-bold text-[#6C8CA8] uppercase">DIFERENCIA (L)</div>
          <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
            {volRuta ? `${diferencia >= 0 ? '+' : ''}${diferencia.toLocaleString()}` : '—'}
          </div>
        </div>
        <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-3 text-center">
          <div className="text-[11px] font-bold text-[#6C8CA8] uppercase">ST PONDERADO (%)</div>
          <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
            {stPond !== null ? `${stPond.toFixed(2)}%` : '—'}
          </div>
        </div>
        <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-3 text-center">
          <div className="text-[11px] font-bold text-[#6C8CA8] uppercase">IC PONDERADO (°C)</div>
          <div className="text-2xl font-extrabold text-[#0056A3] mt-1">
            {icPond !== null ? icPond.toFixed(3) : '—'}
          </div>
        </div>
      </div>

      {volRuta > 0 && volEstTotal > 0 && volRuta !== volEstTotal && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm text-amber-800 font-medium">
          ⚠️ El volumen de estaciones ({volEstTotal.toLocaleString()} L) no coincide con el volumen
          declarado de la ruta ({volRuta.toLocaleString()} L). Diferencia:{' '}
          {diferencia >= 0 ? '+' : ''}
          {diferencia.toLocaleString()} L
        </div>
      )}
      {volRuta > 0 && volEstTotal > 0 && volRuta === volEstTotal && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-800 font-medium">
          ✅ El volumen de estaciones coincide con el volumen de la ruta.
        </div>
      )}

      {/* Save */}
      <div className="ql-section-title">💾 Guardar en Historial</div>
      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.msg}
        </div>
      )}
      <button
        type="button"
        disabled={saving}
        onClick={handleSaveRuta}
        className="ql-btn-primary w-full py-3 text-[15px]"
      >
        {saving ? 'Guardando...' : '💾 GUARDAR RUTA'}
      </button>
    </div>
  );
};
