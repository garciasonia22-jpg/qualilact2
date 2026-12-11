import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { OPCIONES_TRI_SEG } from '../../constants';
import type { MuestraSeguimiento, StationCatalogItem, UploadedImage } from '../../types';
import { api } from '../../utils/api';
import { isoToDmy, nowColFormatted, parseNum, todayIsoCol } from '../../utils/quality';
import { ImageUploader } from '../ImageUploader';

type SubTab = 'ESTACIONES' | 'ACOMPAÑAMIENTOS' | 'CONTRAMUESTRAS SOLICITADAS';

interface SeguimientosFormProps {
  catalogo: StationCatalogItem[];
  resetSignal: number;
}

export const SeguimientosForm: React.FC<SeguimientosFormProps> = ({ catalogo, resetSignal }) => {
  const [activeTab, setActiveTab] = useState<SubTab>('ESTACIONES');

  const codToNom = useMemo(
    () => new Map(catalogo.map((c) => [c.codigo.toUpperCase(), c.nombre.toUpperCase()])),
    [catalogo]
  );
  const nomToCod = useMemo(
    () => new Map(catalogo.map((c) => [c.nombre.toUpperCase(), c.codigo.toUpperCase()])),
    [catalogo]
  );

  // Common header fields
  const [fecha, setFecha] = useState(todayIsoCol());
  const [segCodigo, setSegCodigo] = useState('');
  const [segNombreEst, setSegNombreEst] = useState('');
  const [rutaAcomp, setRutaAcomp] = useState('');
  const [quienTrajo, setQuienTrajo] = useState('');
  const [volDeclarado, setVolDeclarado] = useState('');
  const [responsable, setResponsable] = useState('');

  // Acompañamiento route quality
  const [solidosRuta, setSolidosRuta] = useState('');
  const [criosRuta, setCriosRuta] = useState('-0.');

  // Sample quality inputs
  const [idMuestra, setIdMuestra] = useState('');
  const [nomMuestra, setNomMuestra] = useState('');
  const [volMuestra, setVolMuestra] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [grasa, setGrasa] = useState('');
  const [st, setSt] = useState('');
  const [proteina, setProteina] = useState('');
  const [icRaw, setIcRaw] = useState('-0.');
  const [agua, setAgua] = useState('');
  const [alcohol, setAlcohol] = useState('N/A');
  const [cloruros, setCloruros] = useState('N/A');
  const [neutralizantes, setNeutralizantes] = useState('N/A');
  const [obs, setObs] = useState('');

  // Lists for Acompañamientos / Contramuestras
  const [acompMuestras, setAcompMuestras] = useState<MuestraSeguimiento[]>([]);
  const [contraMuestras, setContraMuestras] = useState<MuestraSeguimiento[]>([]);

  // Images
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [imgsConfirmed, setImgsConfirmed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const clearQualityFields = () => {
    setIdMuestra('');
    setNomMuestra('');
    setVolMuestra('');
    setProveedor('');
    setGrasa('');
    setSt('');
    setProteina('');
    setIcRaw('-0.');
    setAgua('');
    setAlcohol('N/A');
    setCloruros('N/A');
    setNeutralizantes('N/A');
    setObs('');
  };

  const resetTabForm = () => {
    setFecha(todayIsoCol());
    setSegCodigo('');
    setSegNombreEst('');
    setRutaAcomp('');
    setQuienTrajo('');
    setVolDeclarado('');
    setResponsable('');
    setSolidosRuta('');
    setCriosRuta('-0.');
    clearQualityFields();
    setAcompMuestras([]);
    setContraMuestras([]);
    setImages([]);
    setImgsConfirmed(false);
  };

  useEffect(() => {
    if (resetSignal > 0) resetTabForm();
  }, [resetSignal]);

  const stVal = parseNum(st);
  const icVal = parseNum(icRaw);
  const icFuera = icVal !== null && icVal > -0.53;
  const icBajo = icVal !== null && icVal < -0.55;
  const positivos = [
    ['ALCOHOL', alcohol],
    ['CLORUROS', cloruros],
    ['NEUTRALIZANTES', neutralizantes],
  ]
    .filter(([, v]) => v === 'POSITIVO (+)')
    .map(([k]) => k);

  const handleAddAcompMuestra = () => {
    setAcompMuestras((prev) => [
      ...prev,
      {
        ID: idMuestra.trim().toUpperCase(),
        _volumen: parseNum(volMuestra),
        _grasa: parseNum(grasa),
        _st: stVal,
        _proteina: parseNum(proteina),
        _ic: icVal,
        _agua: icFuera ? parseNum(agua) : null,
        _alcohol: alcohol,
        _cloruros: cloruros,
        _neutralizantes: neutralizantes,
        _obs: obs.trim().toUpperCase(),
      },
    ]);
    clearQualityFields();
  };

  const handleAddContraMuestra = () => {
    setContraMuestras((prev) => [
      ...prev,
      {
        ID: segCodigo.trim().toUpperCase(),
        _proveedor: proveedor.trim().toUpperCase(),
        _grasa: parseNum(grasa),
        _st: stVal,
        _proteina: parseNum(proteina),
        _ic: icVal,
        _agua: icFuera ? parseNum(agua) : null,
        _alcohol: alcohol,
        _cloruros: cloruros,
        _neutralizantes: neutralizantes,
        _obs: obs.trim().toUpperCase(),
      },
    ]);
    clearQualityFields();
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const ts = nowColFormatted();
      const base = {
        tipo_seguimiento: 'SEGUIMIENTOS',
        sub_tipo_seguimiento: activeTab,
        fecha: isoToDmy(fecha),
        seg_codigo: activeTab === 'ESTACIONES' ? segCodigo.trim().toUpperCase() : '',
        seg_quien_trajo: activeTab === 'ACOMPAÑAMIENTOS' ? quienTrajo.trim().toUpperCase() : '',
        ruta: activeTab === 'ACOMPAÑAMIENTOS' ? rutaAcomp.trim().toUpperCase() : '',
        seg_responsable:
          activeTab === 'CONTRAMUESTRAS SOLICITADAS' ? responsable.trim().toUpperCase() : '',
        guardado_en: ts,
        images,
      };

      if (activeTab === 'ACOMPAÑAMIENTOS') {
        const volTot = acompMuestras.reduce((s, m) => s + (Number(m._volumen) || 0), 0);
        const pondStList = acompMuestras
          .filter((m) => m._volumen && m._st !== null)
          .map((m) => Number(m._volumen) * Number(m._st));
        const pondIcList = acompMuestras
          .filter((m) => m._volumen && m._ic !== null)
          .map((m) => Number(m._volumen) * Number(m._ic));
        const stPond =
          volTot && pondStList.length
            ? Number((pondStList.reduce((a, b) => a + b, 0) / volTot).toFixed(2))
            : null;
        const icPond =
          volTot && pondIcList.length
            ? Number((pondIcList.reduce((a, b) => a + b, 0) / volTot).toFixed(3))
            : null;
        const volDec = parseNum(volDeclarado);
        await api.saveSeguimiento({
          ...base,
          seg_vol_declarado: volDec !== null ? Math.round(volDec) : null,
          seg_vol_muestras: volTot || null,
          seg_diferencia_vol: volDec !== null && volTot ? Math.round(volDec) - Math.round(volTot) : null,
          seg_solidos_ruta: parseNum(solidosRuta),
          seg_crioscopia_ruta: parseNum(criosRuta),
          seg_st_pond: stPond,
          seg_ic_pond: icPond,
          muestras: acompMuestras,
        });
      } else if (activeTab === 'CONTRAMUESTRAS SOLICITADAS') {
        await api.saveSeguimiento({
          ...base,
          seg_id_muestra: contraMuestras[0]?.ID || segCodigo.trim().toUpperCase(),
          muestras: contraMuestras,
        });
      } else {
        await api.saveSeguimiento({
          ...base,
          seg_id_muestra: '',
          seg_grasa: parseNum(grasa),
          seg_st: stVal,
          seg_proteina: parseNum(proteina),
          seg_ic: icVal,
          seg_agua: icFuera ? parseNum(agua) : null,
          seg_alcohol: alcohol,
          seg_cloruros: cloruros,
          seg_neutralizantes: neutralizantes,
          seg_observaciones: obs.trim().toUpperCase(),
        });
      }

      resetTabForm();
      setFeedback({ type: 'ok', msg: `✅ Seguimiento ${activeTab} guardado en el historial.` });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al guardar seguimiento.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5 mb-1">
        <span className="text-[1.35rem]">🔬</span>
        <h1 className="text-[1.35rem] font-bold text-[#0056A3] tracking-[0.5px]">SEGUIMIENTOS</h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D1DCE7] pb-2">
        {(
          [
            ['ESTACIONES', '🏭 ESTACIONES'],
            ['ACOMPAÑAMIENTOS', '👥 ACOMPAÑAMIENTOS'],
            ['CONTRAMUESTRAS SOLICITADAS', '🧪 CONTRAMUESTRAS'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              setActiveTab(val);
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              activeTab === val
                ? 'bg-[#0056A3] text-white shadow-sm'
                : 'bg-white text-[#4B5563] border border-[#D1D5DB] hover:border-[#0056A3] hover:text-[#0056A3]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Datos de Identificación */}
      <div className="ql-section-title">📋 Datos de Identificación</div>
      <div className="ql-card">
        {activeTab === 'ESTACIONES' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="ql-label">📅 FECHA</label>
              <input
                type="date"
                className="ql-input"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">🔖 CÓDIGO</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: 6085"
                value={segCodigo}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setSegCodigo(v);
                  const found = codToNom.get(v.trim());
                  if (found) setSegNombreEst(found);
                }}
              />
            </div>
            <div className="md:col-span-2">
              <label className="ql-label">📍 NOMBRE ESTACIÓN</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: LUCERITO"
                value={segNombreEst}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setSegNombreEst(v);
                  const found = nomToCod.get(v.trim());
                  if (found) setSegCodigo(found);
                }}
              />
            </div>
          </div>
        )}

        {activeTab === 'ACOMPAÑAMIENTOS' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="ql-label">📅 FECHA</label>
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
                  value={rutaAcomp}
                  onChange={(e) => setRutaAcomp(e.target.value.toUpperCase())}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="ql-label">👤 ENTREGADO POR</label>
                <input
                  type="text"
                  className="ql-input uppercase"
                  placeholder="NOMBRE COMPLETO"
                  value={quienTrajo}
                  onChange={(e) => setQuienTrajo(e.target.value.toUpperCase())}
                />
              </div>
              <div>
                <label className="ql-label">🪣 VOLUMEN (L)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  className="ql-input"
                  placeholder="DIGITE VOLUMEN"
                  value={volDeclarado}
                  onChange={(e) => setVolDeclarado(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'CONTRAMUESTRAS SOLICITADAS' && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="ql-label">📅 FECHA DE LAS MUESTRAS</label>
              <input
                type="date"
                className="ql-input"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">👤 ENTREGADO POR</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="NOMBRE..."
                value={responsable}
                onChange={(e) => setResponsable(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className="ql-label">🔖 CÓDIGO</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: 6085"
                value={segCodigo}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setSegCodigo(v);
                  const found = codToNom.get(v.trim());
                  if (found) setSegNombreEst(found);
                }}
              />
            </div>
            <div className="md:col-span-2">
              <label className="ql-label">📍 NOMBRE ESTACIÓN</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: LUCERITO"
                value={segNombreEst}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setSegNombreEst(v);
                  const found = nomToCod.get(v.trim());
                  if (found) setSegCodigo(found);
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Calidad de Ruta for ACOMPAÑAMIENTOS */}
      {activeTab === 'ACOMPAÑAMIENTOS' && (
        <>
          <div className="ql-section-title">🔬 Análisis de Calidad de Ruta</div>
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">SÓLIDOS TOTALES (%)</label>
              <input
                type="number"
                step="0.01"
                className="ql-input"
                placeholder="Ej: 12.80"
                value={solidosRuta}
                onChange={(e) => setSolidosRuta(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">CRIOSCOPIA (°C)</label>
              <input
                type="text"
                className="ql-input"
                placeholder="-0.530"
                value={criosRuta}
                onChange={(e) => setCriosRuta(e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {/* Parámetros de Calidad */}
      <div className="ql-section-title">🧪 Parámetros de Calidad</div>
      <div className="ql-card space-y-3">
        {activeTab === 'ACOMPAÑAMIENTOS' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="ql-label">🔖 CÓDIGO</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: 6085"
                value={idMuestra}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setIdMuestra(v);
                  const found = codToNom.get(v.trim());
                  if (found) setNomMuestra(found);
                }}
              />
            </div>
            <div className="md:col-span-2">
              <label className="ql-label">📍 NOMBRE ESTACIÓN</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: LUCERITO"
                value={nomMuestra}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setNomMuestra(v);
                  const found = nomToCod.get(v.trim());
                  if (found) setIdMuestra(found);
                }}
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
                value={volMuestra}
                onChange={(e) => setVolMuestra(e.target.value)}
              />
            </div>
          </div>
        )}

        {activeTab === 'CONTRAMUESTRAS SOLICITADAS' && (
          <div>
            <label className="ql-label">🏭 PROVEEDOR</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="Nombre proveedor..."
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value.toUpperCase())}
            />
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="ql-label">GRASA (%)</label>
            <input
              type="number"
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={grasa}
              onChange={(e) => setGrasa(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">ST (%)</label>
            <input
              type="number"
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={st}
              onChange={(e) => setSt(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">PROTEÍNA (%)</label>
            <input
              type="number"
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={proteina}
              onChange={(e) => setProteina(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">IC (°C)</label>
            <input
              type="text"
              className="ql-input"
              placeholder="-0.530"
              value={icRaw}
              onChange={(e) => setIcRaw(e.target.value)}
            />
          </div>
        </div>

        {icFuera && (
          <div className="max-w-xs">
            <label className="ql-label">💧 AGUA ADICIONADA (%)</label>
            <input
              type="number"
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={agua}
              onChange={(e) => setAgua(e.target.value)}
            />
          </div>
        )}

        {stVal !== null && stVal > 0 && stVal < 12.6 && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
            🚨 ALERTA: ST FUERA DE RANGO (MENOR A 12.60%)
          </div>
        )}
        {stVal !== null && stVal >= 12.6 && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700 font-medium">
            ✅ ST dentro del parámetro
          </div>
        )}

        {icFuera && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
            🚨 ALERTA: CRIOSCOPIA FUERA DE RANGO (MAYOR A -0.530)
          </div>
        )}
        {icBajo && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
            🚨 ALERTA: CRIOSCOPIA FUERA DE RANGO (MENOR A -0.550)
          </div>
        )}
        {icVal !== null && !icFuera && !icBajo && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700 font-medium">
            ✅ Crioscopia dentro del parámetro
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="ql-label">ALCOHOL</label>
            <select
              className="ql-input"
              value={alcohol}
              onChange={(e) => setAlcohol(e.target.value)}
            >
              {OPCIONES_TRI_SEG.map((o) => (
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
              value={cloruros}
              onChange={(e) => setCloruros(e.target.value)}
            >
              {OPCIONES_TRI_SEG.map((o) => (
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
              value={neutralizantes}
              onChange={(e) => setNeutralizantes(e.target.value)}
            >
              {OPCIONES_TRI_SEG.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>

        {positivos.length > 0 && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 font-semibold">
            🚨 ALERTA: {positivos.join(', ')} POSITIVO(S) — ADULTERACIÓN
          </div>
        )}

        <div>
          <label className="ql-label">📝 OBSERVACIONES</label>
          <textarea
            rows={3}
            className="ql-input uppercase"
            placeholder="ESCRIBA AQUÍ..."
            value={obs}
            onChange={(e) => setObs(e.target.value.toUpperCase())}
          />
        </div>
      </div>

      {/* Add sample button + table for Acompañamientos */}
      {activeTab === 'ACOMPAÑAMIENTOS' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleAddAcompMuestra}
            className="ql-btn-secondary w-full py-2.5"
          >
            ➕ AGREGAR MUESTRA
          </button>

          {acompMuestras.length > 0 && (
            <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
              <div className="px-3 py-2 font-bold text-sm text-[#0056A3] border-b">
                📋 {acompMuestras.length} muestra(s) registrada(s)
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                  <tr>
                    <th className="px-2.5 py-2">ID</th>
                    <th className="px-2.5 py-2">Estación</th>
                    <th className="px-2.5 py-2">Vol (L)</th>
                    <th className="px-2.5 py-2">Grasa</th>
                    <th className="px-2.5 py-2">ST</th>
                    <th className="px-2.5 py-2">Prot.</th>
                    <th className="px-2.5 py-2">IC</th>
                    <th className="px-2.5 py-2">Agua</th>
                    <th className="px-2.5 py-2">Alc/Clor/Neut</th>
                    <th className="px-2.5 py-2">Obs</th>
                    <th className="px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {acompMuestras.map((m, idx) => (
                    <tr key={idx} className="border-t border-[#E5E7EB]">
                      <td className="px-2.5 py-2 font-semibold">{m.ID}</td>
                      <td className="px-2.5 py-2 text-[#0056A3]">
                        {codToNom.get(m.ID) || '—'}
                      </td>
                      <td className="px-2.5 py-2">{m._volumen ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._grasa?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._st?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._proteina?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._ic?.toFixed(3) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._agua?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">
                        {m._alcohol} / {m._cloruros} / {m._neutralizantes}
                      </td>
                      <td className="px-2.5 py-2">{m._obs}</td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAcompMuestras((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add contramuestra button + table */}
      {activeTab === 'CONTRAMUESTRAS SOLICITADAS' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleAddContraMuestra}
            className="ql-btn-secondary w-full py-2.5"
          >
            ➕ AGREGAR CONTRAMUESTRA
          </button>

          {contraMuestras.length > 0 && (
            <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-x-auto">
              <div className="px-3 py-2 font-bold text-sm text-[#0056A3] border-b">
                📋 {contraMuestras.length} contramuestra(s) registrada(s)
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#EAF1FA] text-[#0056A3] uppercase font-bold">
                  <tr>
                    <th className="px-2.5 py-2">ID</th>
                    <th className="px-2.5 py-2">Estación</th>
                    <th className="px-2.5 py-2">Proveedor</th>
                    <th className="px-2.5 py-2">Grasa</th>
                    <th className="px-2.5 py-2">ST</th>
                    <th className="px-2.5 py-2">Prot.</th>
                    <th className="px-2.5 py-2">IC</th>
                    <th className="px-2.5 py-2">Agua</th>
                    <th className="px-2.5 py-2">Alc/Clor/Neut</th>
                    <th className="px-2.5 py-2">Obs</th>
                    <th className="px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {contraMuestras.map((m, idx) => (
                    <tr key={idx} className="border-t border-[#E5E7EB]">
                      <td className="px-2.5 py-2 font-semibold">{m.ID}</td>
                      <td className="px-2.5 py-2 text-[#0056A3]">
                        {codToNom.get(m.ID) || '—'}
                      </td>
                      <td className="px-2.5 py-2">{m._proveedor || '—'}</td>
                      <td className="px-2.5 py-2">{m._grasa?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._st?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._proteina?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._ic?.toFixed(3) ?? '—'}</td>
                      <td className="px-2.5 py-2">{m._agua?.toFixed(2) ?? '—'}</td>
                      <td className="px-2.5 py-2">
                        {m._alcohol} / {m._cloruros} / {m._neutralizantes}
                      </td>
                      <td className="px-2.5 py-2">{m._obs}</td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            setContraMuestras((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Imágenes */}
      <div className="ql-section-title">📷 Imágenes de Muestras</div>
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
        <ImageUploader
          label="ADJUNTAR IMÁGENES"
          images={images}
          confirmed={imgsConfirmed}
          onChange={(imgs) => {
            setImages(imgs);
            setImgsConfirmed(false);
          }}
          onConfirm={() => setImgsConfirmed(true)}
        />
      </div>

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
        onClick={handleSave}
        className="ql-btn-primary w-full py-3 text-[15px]"
      >
        {saving ? 'Guardando...' : `💾 GUARDAR ${activeTab}`}
      </button>
    </div>
  );
};
