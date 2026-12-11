import React, { useMemo, useState } from 'react';
import type { StationCatalogItem, UserSession } from '../../types';
import { api } from '../../utils/api';

interface EstacionesCatalogoProps {
  user: UserSession;
  catalogo: StationCatalogItem[];
  onRefresh: () => Promise<void>;
}

export const EstacionesCatalogo: React.FC<EstacionesCatalogoProps> = ({
  user,
  catalogo,
  onRefresh,
}) => {
  const isAdmin = user.rol === 'ADMINISTRADOR';
  const [query, setQuery] = useState('');
  const [asesorFilter, setAsesorFilter] = useState('Todos');
  const [selectedCodigo, setSelectedCodigo] = useState<string | null>(null);
  const [action, setAction] = useState<'nueva' | 'modificar' | 'eliminar' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // New form
  const [newCod, setNewCod] = useState('');
  const [newNom, setNewNom] = useState('');
  const [newAseSel, setNewAseSel] = useState('');
  const [newAseOtro, setNewAseOtro] = useState('');

  // Edit form
  const [modCod, setModCod] = useState('');
  const [modNom, setModNom] = useState('');
  const [modAse, setModAse] = useState('');

  // Bulk import
  const [showImport, setShowImport] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const asesores = useMemo(() => {
    const uniq = Array.from(new Set(catalogo.map((c) => c.asesor).filter(Boolean))).sort();
    return ['Todos', ...uniq];
  }, [catalogo]);

  const asesorOptions = useMemo(() => {
    const uniq = Array.from(new Set(catalogo.map((c) => c.asesor.toUpperCase()).filter(Boolean))).sort();
    return [...uniq, '— OTRO —'];
  }, [catalogo]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return catalogo.filter((item) => {
      const matchQ =
        !q || item.codigo.toUpperCase().includes(q) || item.nombre.toUpperCase().includes(q);
      const matchA = asesorFilter === 'Todos' || item.asesor === asesorFilter;
      return matchQ && matchA;
    });
  }, [catalogo, query, asesorFilter]);

  const navIdx = useMemo(() => {
    if (filtered.length === 0) return -1;
    if (!selectedCodigo) return 0;
    const found = filtered.findIndex((c) => c.codigo === selectedCodigo);
    return found === -1 ? 0 : found;
  }, [filtered, selectedCodigo]);

  const currentItem = navIdx >= 0 ? filtered[navIdx] : null;

  const openNew = () => {
    const defaultAse =
      asesorOptions.find((v) => v.includes('JUAN ORTEGA')) || asesorOptions[0] || '— OTRO —';
    setNewCod('');
    setNewNom('');
    setNewAseSel(defaultAse);
    setNewAseOtro('');
    setFeedback(null);
    setAction('nueva');
  };

  const openEdit = () => {
    if (!currentItem) return;
    setSelectedCodigo(currentItem.codigo);
    setModCod(currentItem.codigo);
    setModNom(currentItem.nombre);
    setModAse(currentItem.asesor);
    setFeedback(null);
    setAction('modificar');
  };

  const handleSaveNew = async () => {
    setFeedback(null);
    const ase = newAseSel === '— OTRO —' ? newAseOtro.trim().toUpperCase() : newAseSel;
    if (!newCod.trim()) {
      setFeedback({ type: 'err', msg: 'El CÓDIGO es obligatorio.' });
      return;
    }
    if (!newNom.trim()) {
      setFeedback({ type: 'err', msg: 'El NOMBRE es obligatorio.' });
      return;
    }
    if (newAseSel === '— OTRO —' && !ase) {
      setFeedback({ type: 'err', msg: 'Escribe el nombre del asesor.' });
      return;
    }
    try {
      await api.addEstacion({
        codigo: newCod.trim().toUpperCase(),
        nombre: newNom.trim().toUpperCase(),
        asesor: ase,
      });
      await onRefresh();
      setSelectedCodigo(newCod.trim().toUpperCase());
      setAction(null);
      setFeedback({
        type: 'ok',
        msg: `✅ Estación ${newCod.trim().toUpperCase()} — ${newNom.trim().toUpperCase()} agregada.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al agregar estación.' });
    }
  };

  const handleSaveMod = async () => {
    if (!currentItem) return;
    setFeedback(null);
    if (!modCod.trim() || !modNom.trim()) {
      setFeedback({ type: 'err', msg: 'CÓDIGO y NOMBRE son obligatorios.' });
      return;
    }
    try {
      await api.updateEstacion(currentItem.codigo, {
        codigo: modCod.trim().toUpperCase(),
        nombre: modNom.trim().toUpperCase(),
        asesor: modAse.trim().toUpperCase(),
      });
      await onRefresh();
      setSelectedCodigo(modCod.trim().toUpperCase());
      setAction(null);
      setFeedback({
        type: 'ok',
        msg: `✅ Estación actualizada: ${modCod.trim().toUpperCase()} — ${modNom.trim().toUpperCase()}`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al actualizar estación.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!currentItem) return;
    setFeedback(null);
    try {
      await api.deleteEstacion(currentItem.codigo);
      await onRefresh();
      setSelectedCodigo(null);
      setAction(null);
      setFeedback({ type: 'ok', msg: '✅ Estación eliminada del catálogo.' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al eliminar estación.' });
    }
  };

  // Parse bulk paste from Excel (tab or semicolon or comma separated)
  const parsedBulk = useMemo(() => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const rows: StationCatalogItem[] = [];
    for (const line of lines) {
      const parts = line.includes('\t')
        ? line.split('\t')
        : line.includes(';')
        ? line.split(';')
        : line.split(',');
      const codigo = (parts[0] || '').trim().toUpperCase();
      const nombre = (parts[1] || '').trim().toUpperCase();
      const asesor = (parts[2] || '').trim().toUpperCase();
      if (codigo && nombre && codigo !== 'CÓDIGO' && codigo !== 'CODIGO') {
        rows.push({ codigo, nombre, asesor });
      }
    }
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const r of rows) {
      if (seen.has(r.codigo)) dupes.add(r.codigo);
      seen.add(r.codigo);
    }
    const existingSet = new Set(catalogo.map((c) => c.codigo.toUpperCase()));
    const nuevos = rows.filter((r) => !existingSet.has(r.codigo)).length;
    const actualiza = rows.filter((r) => existingSet.has(r.codigo)).length;
    return { rows, dupes: Array.from(dupes), nuevos, actualiza };
  }, [bulkText, catalogo]);

  const handleBulkImport = async () => {
    if (parsedBulk.rows.length === 0 || parsedBulk.dupes.length > 0) return;
    try {
      await api.bulkImportCatalogo(parsedBulk.rows);
      await onRefresh();
      setBulkText('');
      setFeedback({
        type: 'ok',
        msg: `✅ Importación completa: ${parsedBulk.nuevos} nuevas · ${parsedBulk.actualiza} actualizadas.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error en importación.' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5 mb-1">
        <span className="text-[1.35rem]">🏷️</span>
        <h1 className="text-[1.35rem] font-bold text-[#0056A3] tracking-[0.5px]">
          CATÁLOGO DE ESTACIONES
        </h1>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-6">
          <input
            type="text"
            className="ql-input uppercase"
            placeholder="🔍 Buscar por código o nombre…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="md:col-span-4">
          <select
            className="ql-input"
            value={asesorFilter}
            onChange={(e) => setAsesorFilter(e.target.value)}
          >
            {asesores.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2 text-sm text-[#6B7280] font-medium">
          {filtered.length} reg.
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-y-auto max-h-[290px]">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-[#EAF1FA] text-[#0056A3] sticky top-0 text-xs uppercase font-bold">
            <tr>
              <th className="px-4 py-2.5 w-32">CÓDIGO</th>
              <th className="px-4 py-2.5">NOMBRE</th>
              <th className="px-4 py-2.5">ASESOR</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-[#6B7280]">
                  No se encontraron estaciones.
                </td>
              </tr>
            ) : (
              filtered.map((item, idx) => {
                const isSel = idx === navIdx;
                return (
                  <tr
                    key={item.codigo}
                    onClick={() => setSelectedCodigo(item.codigo)}
                    className={`border-t border-[#E5E7EB] cursor-pointer transition-colors ${
                      isSel ? 'bg-[#DBEAFE] font-semibold' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="px-4 py-2 text-[#0056A3] font-bold">{item.codigo}</td>
                    <td className="px-4 py-2">{item.nombre}</td>
                    <td className="px-4 py-2 text-[#4B5563]">{item.asesor}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Nav & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={navIdx <= 0}
            onClick={() => setSelectedCodigo(filtered[navIdx - 1]?.codigo || null)}
            className="ql-btn-secondary px-3 py-1.5"
          >
            ◀
          </button>
          <button
            type="button"
            disabled={navIdx < 0 || navIdx >= filtered.length - 1}
            onClick={() => setSelectedCodigo(filtered[navIdx + 1]?.codigo || null)}
            className="ql-btn-secondary px-3 py-1.5"
          >
            ▶
          </button>
          {currentItem && (
            <div className="text-sm text-[#0056A3] font-semibold ml-1">
              <span className="text-[#6B7280] font-normal">
                {navIdx + 1}/{filtered.length}
              </span>{' '}
              &nbsp;<strong>{currentItem.codigo}</strong> — {currentItem.nombre}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openNew} className="ql-btn-primary text-sm">
            ➕ Nueva
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                disabled={!currentItem}
                onClick={openEdit}
                className="ql-btn-secondary text-sm"
              >
                ✏️ Modificar
              </button>
              <button
                type="button"
                disabled={!currentItem}
                onClick={() => {
                  setFeedback(null);
                  setAction('eliminar');
                }}
                className="ql-btn-secondary text-sm"
              >
                🗑️ Eliminar
              </button>
            </>
          )}
        </div>
      </div>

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

      {/* Bulk Import (Admin) */}
      {isAdmin && (
        <div className="bg-white rounded-[10px] border border-[#E5E7EB]">
          <button
            type="button"
            onClick={() => setShowImport((s) => !s)}
            className="w-full text-left px-4 py-3 font-semibold text-sm text-[#1F2937] flex items-center justify-between cursor-pointer"
          >
            <span>📋 Pegar / importar desde Excel</span>
            <span>{showImport ? '▾' : '▸'}</span>
          </button>
          {showImport && (
            <div className="px-4 pb-4 space-y-3 border-t border-[#E5E7EB] pt-3">
              <p className="text-xs text-[#6B7280]">
                Copia las columnas <strong>CÓDIGO · NOMBRE · ASESOR</strong> desde Excel (Ctrl+C) y
                pega (Ctrl+V) aquí (separadas por tabulador o punto y coma). Si el código ya existe
                se <strong>actualiza</strong>; si es nuevo se <strong>agrega</strong>.
              </p>
              <textarea
                rows={5}
                className="ql-input font-mono text-xs"
                placeholder={'6008\tLA JAGUA\tJUAN ORTEGA\n6099\tEL BOSQUE\tMARÍA GÓMEZ'}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              />
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#F8FAFC] border rounded-lg p-2.5 text-center">
                  <div className="text-[11px] text-[#6B7280] font-semibold">Filas válidas</div>
                  <div className="text-xl font-bold text-[#0056A3]">{parsedBulk.rows.length}</div>
                </div>
                <div className="bg-[#F8FAFC] border rounded-lg p-2.5 text-center">
                  <div className="text-[11px] text-[#6B7280] font-semibold">Nuevas</div>
                  <div className="text-xl font-bold text-emerald-700">{parsedBulk.nuevos}</div>
                </div>
                <div className="bg-[#F8FAFC] border rounded-lg p-2.5 text-center">
                  <div className="text-[11px] text-[#6B7280] font-semibold">
                    Actualizan existentes
                  </div>
                  <div className="text-xl font-bold text-amber-600">{parsedBulk.actualiza}</div>
                </div>
              </div>
              {parsedBulk.dupes.length > 0 && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                  ⚠️ Códigos repetidos en lo que pegaste: {parsedBulk.dupes.slice(0, 10).join(', ')}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={parsedBulk.rows.length === 0 || parsedBulk.dupes.length > 0}
                  onClick={handleBulkImport}
                  className="ql-btn-primary text-sm"
                >
                  💾 Importar todo
                </button>
                <button
                  type="button"
                  onClick={() => setBulkText('')}
                  className="ql-btn-secondary text-sm"
                >
                  🧹 Limpiar tabla
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Panels */}
      {action === 'nueva' && (
        <div className="ql-card space-y-3">
          <div className="ql-section-title mt-0">➕ NUEVA ESTACIÓN</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="ql-label">CÓDIGO *</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: 6008"
                value={newCod}
                onChange={(e) => setNewCod(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className="ql-label">NOMBRE DE LA ESTACIÓN *</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Ej: LA JAGUA"
                value={newNom}
                onChange={(e) => setNewNom(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className="ql-label">ASESOR</label>
              <select
                className="ql-input"
                value={newAseSel}
                onChange={(e) => setNewAseSel(e.target.value)}
              >
                {asesorOptions.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {newAseSel === '— OTRO —' && (
            <div>
              <label className="ql-label">NOMBRE DEL ASESOR *</label>
              <input
                type="text"
                className="ql-input uppercase"
                placeholder="Escribe el nombre del asesor…"
                value={newAseOtro}
                onChange={(e) => setNewAseOtro(e.target.value.toUpperCase())}
              />
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={handleSaveNew} className="ql-btn-primary text-sm">
              💾 Guardar
            </button>
            <button
              type="button"
              onClick={() => setAction(null)}
              className="ql-btn-secondary text-sm"
            >
              ✖ Cancelar
            </button>
          </div>
        </div>
      )}

      {action === 'modificar' && currentItem && (
        <div className="ql-card space-y-3">
          <div className="text-base font-bold text-[#0056A3] border-l-4 border-[#F59E0B] pl-2.5">
            ✏️ MODIFICAR ESTACIÓN
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="ql-label">CÓDIGO *</label>
              <input
                type="text"
                className="ql-input uppercase"
                value={modCod}
                onChange={(e) => setModCod(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className="ql-label">NOMBRE *</label>
              <input
                type="text"
                className="ql-input uppercase"
                value={modNom}
                onChange={(e) => setModNom(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className="ql-label">ASESOR</label>
              <input
                type="text"
                className="ql-input uppercase"
                value={modAse}
                onChange={(e) => setModAse(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleSaveMod} className="ql-btn-primary text-sm">
              💾 Guardar cambios
            </button>
            <button
              type="button"
              onClick={() => setAction(null)}
              className="ql-btn-secondary text-sm"
            >
              ✖ Cancelar
            </button>
          </div>
        </div>
      )}

      {action === 'eliminar' && currentItem && (
        <div className="rounded-[10px] bg-amber-50 border border-amber-300 p-4 space-y-3">
          <div className="text-sm text-amber-900 font-medium">
            ⚠️ ¿Eliminar la estación{' '}
            <strong>
              {currentItem.codigo} — {currentItem.nombre}
            </strong>
            ? Esta acción no se puede deshacer.
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleConfirmDelete} className="ql-btn-primary text-sm">
              🗑️ Confirmar eliminación
            </button>
            <button
              type="button"
              onClick={() => setAction(null)}
              className="ql-btn-secondary text-sm"
            >
              ✖ Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
