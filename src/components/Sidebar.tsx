import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ActivePage, RegistrarType, UserSession } from '../types';
import { getColombiaNow } from '../utils/quality';

interface SidebarProps {
  user: UserSession;
  activePage: ActivePage;
  registrarType: RegistrarType;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (page: ActivePage, regType?: RegistrarType) => void;
  onLogout: () => void;
  onResetForm: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  activePage,
  registrarType,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onLogout,
  onResetForm,
}) => {
  const [submenuOpen, setSubmenuOpen] = useState(false);

  const hour = getColombiaNow().getHours();
  const saludo = hour < 12 ? 'Buenos días' : hour < 18 ? 'Buenas tardes' : 'Buenas noches';
  const isAdmin = user.rol === 'ADMINISTRADOR';

  const navBtnClass = (active: boolean) =>
    `w-full text-left rounded-lg font-semibold text-[0.93rem] px-3.5 py-2.5 mb-1.5 border-2 transition-all cursor-pointer ${
      active
        ? 'bg-[#0056A3] text-white border-[#003D7A] hover:bg-[#003D7A]'
        : 'bg-[#F0F4FA] text-[#1F2937] border-transparent hover:bg-[#DBEAFE] hover:border-[#0056A3] hover:text-[#0056A3]'
    }`;

  const regActive = activePage === 'REGISTRAR' && registrarType !== 'ESTACIONES';
  const estActive = activePage === 'REGISTRAR' && registrarType === 'ESTACIONES';

  const content = (
    <aside className="w-[270px] shrink-0 bg-[#E8EFF5] min-h-screen p-4 flex flex-col border-r border-[#D6E2EE] overflow-y-auto">
      <div className="flex justify-end lg:hidden mb-2">
        <button
          type="button"
          onClick={onCloseMobile}
          className="p-1.5 rounded-lg text-[#4B5563] hover:bg-[#DBEAFE]"
          aria-label="Cerrar menú"
        >
          <X size={20} />
        </button>
      </div>

      {/* Logo Card */}
      <div
        className="text-center px-3.5 pt-4 pb-4 rounded-[14px] border-b-[3px] border-[#0056A3] mb-5 shadow-[0_3px_12px_rgba(0,86,163,0.10)]"
        style={{ background: 'linear-gradient(160deg,#EAF2FB 0%,#F6F9FC 100%)' }}
      >
        <div className="my-1 mb-2">
          <img
            src="/assets/logo_qualilact_brown.png"
            alt="QualiLact logo"
            className="w-[175px] h-auto block mx-auto drop-shadow-[0_3px_8px_rgba(99,79,58,0.25)]"
          />
        </div>
        <div className="text-[0.74rem] text-[#6B7280] tracking-[0.3px] mb-2.5">
          Control de Calidad Láctea
        </div>
        <div
          className="h-px mx-4 mb-3"
          style={{ background: 'linear-gradient(90deg,transparent,#B8966A,transparent)' }}
        />
        <div className="inline-block bg-[#634F3A] text-[#FFF8F0] text-[0.65rem] font-extrabold tracking-[2px] px-3.5 py-0.5 rounded-[20px] mb-1.5 shadow-[0_2px_6px_rgba(99,79,58,0.30)]">
          TROMS
        </div>
        <div className="text-[0.63rem] text-[#8B7355] italic leading-[1.5]">
          Transformación Operativa Milk Sourcing
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1">
        <button
          type="button"
          className={navBtnClass(regActive)}
          onClick={() => {
            if (activePage === 'REGISTRAR' && registrarType !== 'ESTACIONES') {
              setSubmenuOpen((o) => !o);
            } else {
              onNavigate('REGISTRAR', registrarType === 'ESTACIONES' ? 'RUTAS' : registrarType);
              setSubmenuOpen(true);
            }
          }}
        >
          📝 Registrar {submenuOpen ? '▾' : '▸'}
        </button>

        {submenuOpen && (
          <div className="ml-2.5 pl-2 border-l-[3px] border-[#0056A3] my-1.5 space-y-1">
            <div className="text-[0.68rem] font-bold text-[#6B7280] tracking-[0.06em] mb-1">
              TIPO DE ANÁLISIS
            </div>
            {(
              [
                ['RUTAS', '🚛'],
                ['TRANSUIZA', '🏭'],
                ['SEGUIMIENTOS', '🔬'],
              ] as const
            ).map(([t, icon]) => (
              <button
                key={t}
                type="button"
                className={navBtnClass(activePage === 'REGISTRAR' && registrarType === t)}
                onClick={() => {
                  onNavigate('REGISTRAR', t);
                  setSubmenuOpen(false);
                  onCloseMobile();
                }}
              >
                {icon} {t}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          className={navBtnClass(activePage === 'HISTORIAL')}
          onClick={() => {
            setSubmenuOpen(false);
            onNavigate('HISTORIAL');
            onCloseMobile();
          }}
        >
          🗂️ Historial
        </button>

        <button
          type="button"
          className={navBtnClass(activePage === 'DASHBOARD')}
          onClick={() => {
            setSubmenuOpen(false);
            onNavigate('DASHBOARD');
            onCloseMobile();
          }}
        >
          📊 Dashboard
        </button>

        <button
          type="button"
          className={navBtnClass(estActive)}
          onClick={() => {
            setSubmenuOpen(false);
            onNavigate('REGISTRAR', 'ESTACIONES');
            onCloseMobile();
          }}
        >
          🏷️ Estaciones
        </button>

        {isAdmin && (
          <button
            type="button"
            className={navBtnClass(activePage === 'ADMIN_USUARIOS')}
            onClick={() => {
              setSubmenuOpen(false);
              onNavigate('ADMIN_USUARIOS');
              onCloseMobile();
            }}
          >
            👥 Gestión de Usuarios
          </button>
        )}
      </nav>

      <hr className="border-[#D1DCE7] my-4" />

      <div className="text-[0.72rem] text-[#9CA3AF] text-center mb-3">
        Sección activa:
        <br />
        <strong className="text-[#0056A3]">
          {activePage === 'REGISTRAR' ? `${activePage} · ${registrarType}` : activePage}
        </strong>
      </div>

      {/* User Card */}
      <div
        className="rounded-[14px] border border-[#C8DEFA] px-3.5 py-3 mb-2.5 shadow-[0_2px_8px_rgba(0,86,163,0.08)]"
        style={{ background: 'linear-gradient(135deg,#EAF2FB 0%,#F0F7FF 100%)' }}
      >
        <div className="text-[0.74rem] text-[#6B7280] leading-tight">{saludo},</div>
        <div className="text-[0.98rem] font-bold text-[#0056A3] mt-0.5 mb-2 truncate">
          {user.nombre_usuario}
        </div>
        <div
          className="inline-flex items-center gap-1.5 text-white text-[0.62rem] font-bold tracking-[0.06em] px-2.5 py-0.5 rounded-[20px]"
          style={{ backgroundColor: isAdmin ? '#0056A3' : '#059669' }}
        >
          {isAdmin ? '🔑 Administrador' : '👤 Operador'}
        </div>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="ql-btn-secondary w-full text-sm py-2 mb-1.5"
      >
        🚪 Cerrar Sesión
      </button>

      <button
        type="button"
        onClick={() => {
          onResetForm();
          onCloseMobile();
        }}
        className="ql-btn-secondary w-full text-xs py-2 tracking-wide"
      >
        REINICIAR FORMULARIO
      </button>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10">{content}</div>
        </div>
      )}
    </>
  );
};
