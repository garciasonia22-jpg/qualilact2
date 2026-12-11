import React from 'react';
import { Menu } from 'lucide-react';

interface HeaderProps {
  onToggleSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  return (
    <header className="flex items-center justify-between w-full px-2 pt-3 pb-2 border-b-2 border-[#0056A3] bg-transparent">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-[#0056A3] hover:bg-[#DBEAFE] transition-colors"
          aria-label="Abrir menú"
        >
          <Menu size={22} />
        </button>
        <div className="flex flex-col items-start">
          <div className="text-[1.75rem] sm:text-[2rem] font-extrabold text-[#0056A3] tracking-[1px] leading-[1.1]">
            QualiLact
          </div>
          <div className="text-[0.85rem] sm:text-[0.9rem] text-[#6B7280] font-normal tracking-[0.5px] mt-0.5">
            Control de Calidad en Leche Fresca
          </div>
          <div className="text-[0.72rem] text-[#634F3A] font-bold tracking-[0.4px] mt-1">
            TROMS &nbsp;·&nbsp;{' '}
            <span className="font-normal italic text-[#8B7355]">
              Transformación Operativa Milksourcing
            </span>
          </div>
        </div>
      </div>
      <img
        src="/assets/nestle_logo.png"
        alt="Nestlé logo"
        className="w-12 sm:w-[90px] max-w-[90px] h-auto block object-contain"
      />
    </header>
  );
};
