import React, { useEffect, useState } from 'react';
import type { UploadedImage } from '../../types';
import { api } from '../../utils/api';
import { isoToDmy, nowColFormatted, parseNum, sanitizePlaca, todayIsoCol } from '../../utils/quality';
import { ImageUploader } from '../ImageUploader';

interface TransuizaFormProps {
  resetSignal: number;
}

export const TransuizaForm: React.FC<TransuizaFormProps> = ({ resetSignal }) => {
  const [fecha, setFecha] = useState(todayIsoCol());
  const [placa, setPlaca] = useState('');
  const [stCarrotanque, setStCarrotanque] = useState('');
  const [grasa, setGrasa] = useState('');
  const [stMuestra, setStMuestra] = useState('');
  const [proteina, setProteina] = useState('');
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [imgsConfirmed, setImgsConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; msg: string } | null>(null);

  const resetAll = () => {
    setFecha(todayIsoCol());
    setPlaca('');
    setStCarrotanque('');
    setGrasa('');
    setStMuestra('');
    setProteina('');
    setImages([]);
    setImgsConfirmed(false);
  };

  useEffect(() => {
    if (resetSignal > 0) resetAll();
  }, [resetSignal]);

  const stCarVal = parseNum(stCarrotanque);
  const stMueVal = parseNum(stMuestra);
  const difSolidos =
    stCarVal !== null && stMueVal !== null ? Number((stCarVal - stMueVal).toFixed(2)) : null;

  const handleSave = async () => {
    setFeedback(null);
    if (!placa.trim()) {
      setFeedback({ type: 'warn', msg: '⚠️ Ingrese la placa del vehículo.' });
      return;
    }
    setSaving(true);
    try {
      await api.saveHistorial({
        tipo_seguimiento: 'TRANSUIZA',
        fecha: isoToDmy(fecha),
        ruta: 'ENTRERIOS',
        placa: placa.toUpperCase(),
        st_carrotanque: stCarVal,
        solidos_ruta: stMueVal,
        grasa_muestra: parseNum(grasa),
        proteina_muestra: parseNum(proteina),
        diferencia_solidos: difSolidos,
        guardado_en: nowColFormatted(),
        images,
      });
      resetAll();
      setFeedback({ type: 'ok', msg: '✅ Registro TRANSUIZA guardado en el historial.' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al guardar registro.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5 mb-1">
        <span className="text-[1.35rem]">🚛</span>
        <h1 className="text-[1.35rem] font-bold text-[#0056A3] tracking-[0.5px]">
          SEGUIMIENTO TRANSUIZA
        </h1>
      </div>

      <div className="ql-section-title">📋 Datos de Identificación</div>
      <div className="ql-card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            <label className="ql-label">🚚 PLACA DEL VEHÍCULO</label>
            <input
              type="text"
              className="ql-input uppercase"
              placeholder="AAA000"
              value={placa}
              onChange={(e) => setPlaca(sanitizePlaca(e.target.value))}
            />
          </div>
          <div>
            <label className="ql-label">🏷️ ST DEL CARROTANQUE (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={stCarrotanque}
              onChange={(e) => setStCarrotanque(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="ql-section-title">🧪 Calidad de la Muestra</div>
      <div className="ql-card space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="ql-label">GRASA (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={grasa}
              onChange={(e) => setGrasa(e.target.value)}
            />
          </div>
          <div>
            <label className="ql-label">ST MUESTRA (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              className="ql-input"
              placeholder="0.00"
              value={stMuestra}
              onChange={(e) => setStMuestra(e.target.value)}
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
              value={proteina}
              onChange={(e) => setProteina(e.target.value)}
            />
          </div>
        </div>

        {difSolidos !== null ? (
          <div className="p-3.5 bg-[#F8FAFC] rounded-[10px] border-[1.5px] border-[#D1D5DB] text-center">
            <div className="text-[11px] font-semibold text-[#6B7280] tracking-[0.4px] mb-1">
              DIFERENCIA DE SÓLIDOS (ST Carrotanque − ST Muestra)
            </div>
            <div
              className="text-[2rem] font-extrabold"
              style={{ color: Math.abs(difSolidos) > 0.5 ? '#9C0006' : '#006100' }}
            >
              {difSolidos >= 0 ? '+' : ''}
              {difSolidos.toFixed(2)} %
            </div>
          </div>
        ) : (
          <div className="rounded-lg bg-[#EAF1FA] border border-[#C8DEFA] px-3.5 py-2.5 text-sm text-[#0056A3]">
            💡 Ingrese ST del Carrotanque y ST Muestra para calcular la diferencia.
          </div>
        )}
      </div>

      <div className="ql-section-title">📷 Imágenes de Muestras</div>
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
        <ImageUploader
          label="ADJUNTAR IMÁGENES DE MUESTRAS TRANSUIZA"
          images={images}
          confirmed={imgsConfirmed}
          onChange={(imgs) => {
            setImages(imgs);
            setImgsConfirmed(false);
          }}
          onConfirm={() => setImgsConfirmed(true)}
        />
      </div>

      <div className="ql-section-title">💾 Guardar en Historial</div>
      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedback.type === 'warn'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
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
        {saving ? 'Guardando...' : '💾 GUARDAR TRANSUIZA'}
      </button>
    </div>
  );
};
