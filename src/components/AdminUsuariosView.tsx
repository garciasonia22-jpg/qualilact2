import React, { useEffect, useState } from 'react';
import type { AppUser, UserSession } from '../types';
import { api } from '../utils/api';

interface AdminUsuariosViewProps {
  user: UserSession;
  onSelfNameChanged: (newName: string) => void;
}

export const AdminUsuariosView: React.FC<AdminUsuariosViewProps> = ({
  user,
  onSelfNameChanged,
}) => {
  const [tab, setTab] = useState<'LISTA' | 'CREAR' | 'MODIFICAR'>('LISTA');
  const [usuarios, setUsuarios] = useState<AppUser[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Create form
  const [nuUsuario, setNuUsuario] = useState('');
  const [nuRol, setNuRol] = useState<'OPERARIO' | 'ADMINISTRADOR'>('OPERARIO');
  const [nuPass, setNuPass] = useState('');

  // Modify form
  const [selId, setSelId] = useState<string>('');
  const [edNombre, setEdNombre] = useState('');
  const [edRol, setEdRol] = useState<'OPERARIO' | 'ADMINISTRADOR'>('OPERARIO');
  const [edPass, setEdPass] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  const loadUsers = async () => {
    try {
      const list = await api.getUsuarios();
      setUsuarios(list);
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al cargar usuarios.' });
    }
  };

  useEffect(() => {
    if (user.rol === 'ADMINISTRADOR') {
      loadUsers();
    }
  }, [user.rol]);

  if (user.rol !== 'ADMINISTRADOR') {
    return (
      <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 font-medium">
        ⛔ Acceso restringido. Solo los administradores pueden gestionar usuarios.
      </div>
    );
  }

  const nAdmins = usuarios.filter((u) => u.rol === 'ADMINISTRADOR').length;
  const nOper = usuarios.length - nAdmins;
  const selectedUser = usuarios.find((u) => String(u.id) === selId) || null;
  const isSelf = selectedUser ? selectedUser.id === user.id : false;

  const handleSelectEdit = (idStr: string) => {
    setSelId(idStr);
    setConfirmDel(false);
    setFeedback(null);
    const found = usuarios.find((u) => String(u.id) === idStr);
    if (found) {
      setEdNombre(found.nombre_usuario);
      setEdRol(found.rol);
      setEdPass('');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.createUsuario({
        nombre_usuario: nuUsuario.trim(),
        contrasena: nuPass.trim(),
        rol: nuRol,
      });
      setNuUsuario('');
      setNuPass('');
      setNuRol('OPERARIO');
      await loadUsers();
      setFeedback({
        type: 'ok',
        msg: `✅ Usuario creado correctamente.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al crear usuario.' });
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFeedback(null);
    try {
      const res = await api.updateUsuario(selectedUser.id, {
        nombre_usuario: edNombre.trim(),
        rol: isSelf ? undefined : edRol,
        contrasena: edPass.trim() || undefined,
      });
      if (res.updatedSelfName) {
        onSelfNameChanged(res.updatedSelfName);
      }
      setEdPass('');
      await loadUsers();
      setFeedback({
        type: 'ok',
        msg: `✅ Datos de «${edNombre.trim()}» actualizados correctamente.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al actualizar usuario.' });
    }
  };

  const handleDelete = async () => {
    if (!selectedUser || isSelf || !confirmDel) return;
    setFeedback(null);
    try {
      await api.deleteUsuario(selectedUser.id);
      setSelId('');
      setConfirmDel(false);
      await loadUsers();
      setFeedback({
        type: 'ok',
        msg: `✅ Usuario «${selectedUser.nombre_usuario}» eliminado correctamente.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Error al eliminar usuario.' });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-[#0056A3] mb-1">👥 Gestión de Usuarios</h2>
        <p className="text-xs text-[#6B7280]">
          Centro de control de acceso · Crea, modifica o elimina cuentas del sistema.
        </p>
      </div>

      {/* Active Admin Banner */}
      <div
        className="rounded-xl border border-[#C8DBF0] border-l-[5px] border-l-[#0056A3] px-5 py-3.5 flex items-center justify-between shadow-sm"
        style={{ background: 'linear-gradient(135deg,#EAF2FB 0%,#F8FAFC 100%)' }}
      >
        <div className="flex items-center gap-3.5">
          <div className="text-2xl">🔑</div>
          <div>
            <div className="text-[#0056A3] font-bold text-sm">Sesión Administrativa Activa</div>
            <div className="text-xs text-[#374151] mt-0.5">
              Conectado como <strong className="text-[#0056A3]">{user.nombre_usuario}</strong>
            </div>
          </div>
        </div>
        <div className="bg-[#0056A3] text-white text-[11px] font-bold px-3 py-1 rounded-full tracking-wider">
          ADMIN
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D1DCE7] pb-2">
        {(
          [
            ['LISTA', '📋 Listado y Control'],
            ['CREAR', '➕ Crear Usuario'],
            ['MODIFICAR', '✏️ Modificar / Eliminar'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              setTab(val);
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer ${
              tab === val
                ? 'bg-[#0056A3] text-white'
                : 'bg-white text-[#4B5563] border border-[#D1D5DB] hover:border-[#0056A3]'
            }`}
          >
            {label}
          </button>
        ))}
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

      {/* TAB: LISTA */}
      {tab === 'LISTA' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
              <div className="text-xs font-bold text-[#6B7280]">👥 Total</div>
              <div className="text-2xl font-extrabold text-[#0056A3] mt-1">{usuarios.length}</div>
            </div>
            <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
              <div className="text-xs font-bold text-[#6B7280]">🔑 Administradores</div>
              <div className="text-2xl font-extrabold text-[#0056A3] mt-1">{nAdmins}</div>
            </div>
            <div className="bg-white rounded-[10px] border border-[#DDE6F0] p-4">
              <div className="text-xs font-bold text-[#6B7280]">👤 Operarios</div>
              <div className="text-2xl font-extrabold text-[#0056A3] mt-1">{nOper}</div>
            </div>
          </div>

          <div className="bg-white rounded-[10px] border border-[#E5E7EB] overflow-hidden">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-[#EAF1FA] text-[#0056A3] text-xs uppercase font-bold">
                <tr>
                  <th className="px-4 py-2.5">👤 Usuario</th>
                  <th className="px-4 py-2.5">🎯 Rol</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id} className="border-t border-[#E5E7EB]">
                    <td className="px-4 py-2.5 font-semibold">{u.nombre_usuario}</td>
                    <td className="px-4 py-2.5">
                      {u.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Operario'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CREAR */}
      {tab === 'CREAR' && (
        <form onSubmit={handleCreate} className="ql-card space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">👤 Nombre de Usuario</label>
              <input
                type="text"
                className="ql-input"
                placeholder="ej. jperez"
                value={nuUsuario}
                onChange={(e) => setNuUsuario(e.target.value)}
              />
            </div>
            <div>
              <label className="ql-label">🎯 Rol</label>
              <select
                className="ql-input"
                value={nuRol}
                onChange={(e) => setNuRol(e.target.value as any)}
              >
                <option value="OPERARIO">Operario</option>
                <option value="ADMINISTRADOR">Administrador</option>
              </select>
            </div>
          </div>
          <div>
            <label className="ql-label">🔒 Contraseña</label>
            <input
              type="password"
              className="ql-input"
              placeholder="Mínimo 4 caracteres"
              value={nuPass}
              onChange={(e) => setNuPass(e.target.value)}
            />
          </div>
          <button type="submit" className="ql-btn-primary w-full">
            ➕ Crear Usuario
          </button>
        </form>
      )}

      {/* TAB: MODIFICAR / ELIMINAR */}
      {tab === 'MODIFICAR' && (
        <div className="space-y-4 max-w-2xl">
          <div>
            <label className="ql-label">👤 Selecciona un usuario</label>
            <select
              className="ql-input"
              value={selId}
              onChange={(e) => handleSelectEdit(e.target.value)}
            >
              <option value="">— Seleccionar —</option>
              {usuarios.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.nombre_usuario}
                </option>
              ))}
            </select>
          </div>

          {selectedUser && (
            <>
              <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-[10px] px-4 py-3">
                <span className="text-xs text-[#6B7280]">Datos actuales:</span>
                <div className="mt-1">
                  <strong className="text-[#0056A3]">{selectedUser.nombre_usuario}</strong> ·{' '}
                  <span className="text-[#374151]">
                    {selectedUser.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Operario'}
                  </span>
                  {isSelf && (
                    <span className="ml-2 bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold px-2 py-0.5 rounded-full">
                      TU CUENTA
                    </span>
                  )}
                </div>
              </div>

              <form onSubmit={handleUpdate} className="ql-card space-y-4">
                <div className="font-bold text-sm text-[#1F2937]">✏️ Editar datos</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="ql-label">👤 Nombre de Usuario</label>
                    <input
                      type="text"
                      className="ql-input"
                      value={edNombre}
                      onChange={(e) => setEdNombre(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="ql-label">🎯 Rol</label>
                    <select
                      className="ql-input"
                      disabled={isSelf}
                      value={edRol}
                      onChange={(e) => setEdRol(e.target.value as any)}
                    >
                      <option value="ADMINISTRADOR">Administrador</option>
                      <option value="OPERARIO">Operario</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="ql-label">🔒 Nueva Contraseña</label>
                  <input
                    type="password"
                    className="ql-input"
                    placeholder="Dejar en blanco para mantener la actual"
                    value={edPass}
                    onChange={(e) => setEdPass(e.target.value)}
                  />
                </div>
                <button type="submit" className="ql-btn-primary w-full">
                  💾 Actualizar Datos
                </button>
              </form>

              {isSelf ? (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
                  ⚠️ No puedes eliminar tu propia cuenta mientras estás activo.
                </div>
              ) : (
                <div className="rounded-[10px] border border-red-200 bg-red-50/70 p-4 space-y-3">
                  <div className="text-sm text-[#991B1B] font-semibold">
                    🗑️ Eliminar Usuario (acción irreversible)
                  </div>
                  <p className="text-xs text-[#991B1B]">
                    Vas a eliminar permanentemente al usuario{' '}
                    <strong>{selectedUser.nombre_usuario}</strong>. Esta acción no se puede
                    deshacer.
                  </p>
                  <label className="flex items-center gap-2 text-sm text-[#374151] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmDel}
                      onChange={(e) => setConfirmDel(e.target.checked)}
                    />
                    Confirmo que quiero eliminar a «{selectedUser.nombre_usuario}»
                  </label>
                  <button
                    type="button"
                    disabled={!confirmDel}
                    onClick={handleDelete}
                    className="ql-btn-primary w-full bg-red-700 border-red-700"
                  >
                    🗑️ Eliminar Usuario Definitivamente
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
