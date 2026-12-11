import React, { useEffect, useState } from 'react';
import { api, setToken } from '../utils/api';
import type { UserSession } from '../types';

interface LoginProps {
  onSuccess: (user: UserSession) => void;
}

export const Login: React.FC<LoginProps> = ({ onSuccess }) => {
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'supabase' | 'memory' | null>(null);

  useEffect(() => {
    api
      .getStatus()
      .then((res) => setMode(res.mode))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(usuario.trim(), contrasena);
      setToken(res.token);
      onSuccess(res.user);
    } catch (err: any) {
      setError(err?.message || 'Usuario o contraseña incorrectos. Verifique sus credenciales.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F5F9] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[540px]">
        <div
          className="rounded-[20px] border border-[#D6E4F5] px-8 py-7 mb-5 shadow-[0_4px_18px_rgba(0,86,163,0.10)]"
          style={{
            background: 'linear-gradient(145deg,#F0F5FB 0%,#FFFFFF 60%,#EAF2FB 100%)',
          }}
        >
          <div className="flex items-center justify-center gap-8 sm:gap-10">
            <img
              src="/assets/logo_qualilact_cropped.png"
              alt="QualiLact"
              className="h-32 w-32 sm:h-40 sm:w-40 object-contain drop-shadow-[0_3px_8px_rgba(99,79,58,0.22)]"
            />
            <div
              className="w-px h-28 sm:h-36 shrink-0"
              style={{
                background: 'linear-gradient(to bottom,transparent,#B8C9DF,transparent)',
              }}
            />
            <img
              src="/assets/nestle_logo.png"
              alt="Nestlé"
              className="h-32 w-32 sm:h-40 sm:w-40 object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.12)]"
            />
          </div>
        </div>

        <div className="text-center mb-6">
          <h2 className="text-[#0056A3] font-extrabold text-[1.9rem] m-0">QualiLact</h2>
          <p className="text-[#6B7280] text-[0.82rem] mt-1">
            Control de Calidad Láctea &nbsp;·&nbsp; TROMS - Milksourcing
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="ql-label" htmlFor="login-user">
              👤 Usuario
            </label>
            <input
              id="login-user"
              type="text"
              className="ql-input"
              placeholder="Ingrese su usuario"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label className="ql-label" htmlFor="login-pass">
              🔒 Contraseña
            </label>
            <input
              id="login-pass"
              type="password"
              className="ql-input"
              placeholder="Ingrese su contraseña"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="ql-btn-primary w-full py-2.5 text-[15px]"
          >
            {loading ? 'Ingresando...' : 'Iniciar Sesión'}
          </button>
        </form>

        {mode === 'memory' && (
          <div className="mt-4 rounded-lg border border-[#C8DEFA] bg-[#EAF2FB] px-3.5 py-2.5 text-center text-xs text-[#0056A3]">
            Modo demostración local activo — <strong>admin</strong> / <strong>admin123</strong> o{' '}
            <strong>operario</strong> / <strong>operario123</strong>
          </div>
        )}

        <div className="text-center mt-5 text-[0.72rem] text-[#9CA3AF]">
          Acceso restringido — solo personal autorizado Milksourcing
        </div>
      </div>
    </div>
  );
};
