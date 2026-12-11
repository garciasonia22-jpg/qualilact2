import React, { useCallback, useEffect, useState } from 'react';
import { DATOS_LECHE } from './constants';
import type { ActivePage, RegistrarType, StationCatalogItem, UserSession } from './types';
import { api, getToken, setToken } from './utils/api';
import { Login } from './components/Login';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { RutasForm } from './components/registrar/RutasForm';
import { TransuizaForm } from './components/registrar/TransuizaForm';
import { SeguimientosForm } from './components/registrar/SeguimientosForm';
import { EstacionesCatalogo } from './components/registrar/EstacionesCatalogo';
import { HistorialView } from './components/HistorialView';
import { DashboardView } from './components/DashboardView';
import { AdminUsuariosView } from './components/AdminUsuariosView';

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [datoLeche, setDatoLeche] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<ActivePage>('REGISTRAR');
  const [registrarType, setRegistrarType] = useState<RegistrarType>('RUTAS');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [catalogo, setCatalogo] = useState<StationCatalogItem[]>([]);

  const refreshCatalogo = useCallback(async () => {
    try {
      const list = await api.getCatalogo();
      setCatalogo(list);
    } catch {
      // ignore if not logged in
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (user) {
      refreshCatalogo();
    }
  }, [user, refreshCatalogo]);

  const handleLoginSuccess = (u: UserSession) => {
    setUser(u);
    const fact = DATOS_LECHE[Math.floor(Math.random() * DATOS_LECHE.length)];
    setDatoLeche(fact);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setDatoLeche(null);
  };

  const handleNavigate = (page: ActivePage, regType?: RegistrarType) => {
    setActivePage(page);
    if (regType) setRegistrarType(regType);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F0F5F9] flex items-center justify-center text-[#0056A3] font-semibold">
        🐄 Cargando QualiLact...
      </div>
    );
  }

  if (!user) {
    return <Login onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen flex bg-[#F0F5F9]">
      <Sidebar
        user={user}
        activePage={activePage}
        registrarType={registrarType}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onResetForm={() => setResetSignal((n) => n + 1)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 pb-10">
          <Header onToggleSidebar={() => setMobileSidebarOpen(true)} />

          {datoLeche && (
            <div className="mt-4 rounded-lg bg-[#EAF1FA] border border-[#BDD7EE] px-4 py-3 text-sm text-[#0056A3] flex items-center justify-between gap-3">
              <div>
                💡 <strong>Dato curioso:</strong> {datoLeche}
              </div>
              <button
                type="button"
                onClick={() => setDatoLeche(null)}
                className="text-xs font-bold px-2 py-0.5 rounded hover:bg-[#DBEAFE] cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          <main className="mt-5">
            {activePage === 'REGISTRAR' && registrarType === 'RUTAS' && (
              <RutasForm catalogo={catalogo} resetSignal={resetSignal} />
            )}
            {activePage === 'REGISTRAR' && registrarType === 'TRANSUIZA' && (
              <TransuizaForm resetSignal={resetSignal} />
            )}
            {activePage === 'REGISTRAR' && registrarType === 'SEGUIMIENTOS' && (
              <SeguimientosForm catalogo={catalogo} resetSignal={resetSignal} />
            )}
            {activePage === 'REGISTRAR' && registrarType === 'ESTACIONES' && (
              <EstacionesCatalogo
                user={user}
                catalogo={catalogo}
                onRefresh={refreshCatalogo}
              />
            )}
            {activePage === 'HISTORIAL' && (
              <HistorialView user={user} catalogo={catalogo} />
            )}
            {activePage === 'DASHBOARD' && <DashboardView />}
            {activePage === 'ADMIN_USUARIOS' && (
              <AdminUsuariosView
                user={user}
                onSelfNameChanged={(newName) =>
                  setUser((prev) => (prev ? { ...prev, nombre_usuario: newName } : prev))
                }
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
