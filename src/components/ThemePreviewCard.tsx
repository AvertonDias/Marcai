import React, { useState } from 'react';
import { ThemePalette } from '../utils/themeEngine';
import { Calendar, CheckCircle2, Clock, User, Sparkles, Sun, Moon } from 'lucide-react';

interface ThemePreviewCardProps {
  palette: ThemePalette;
  className?: string;
}

export const ThemePreviewCard: React.FC<ThemePreviewCardProps> = ({ palette, className = '' }) => {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div
      className={`rounded-2xl p-4 border transition-all duration-300 shadow-lg ${className}`}
      style={{
        backgroundColor: palette.cardBg,
        borderColor: palette.cardBorder,
        color: palette.text
      }}
    >
      {/* Header bar */}
      <div className="flex items-center justify-between pb-3 border-b mb-3" style={{ borderColor: palette.cardBorder }}>
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shadow-xs"
            style={{ backgroundColor: palette.primary, color: palette.buttonText }}
          >
            <Calendar className="w-3.5 h-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-bold leading-none" style={{ color: palette.text }}>
              Agenda
            </h4>
            <span className="text-[10px]" style={{ color: palette.textMuted }}>
              Marcaí Preview
            </span>
          </div>
        </div>

        {/* Mode pill badge */}
        <div
          className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border"
          style={{
            backgroundColor: palette.primaryLight,
            borderColor: palette.cardBorder,
            color: palette.primary
          }}
        >
          {palette.mode === 'dark' ? (
            <>
              <Moon className="w-2.5 h-2.5 text-amber-400" /> 🌙 Escuro
            </>
          ) : (
            <>
              <Sun className="w-2.5 h-2.5 text-amber-500" /> ☀ Claro
            </>
          )}
        </div>
      </div>

      {/* Item Card Mockup */}
      <div
        className="rounded-xl p-3 border space-y-2.5 transition-colors"
        style={{
          backgroundColor: palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
          borderColor: palette.cardBorder
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ backgroundColor: palette.primaryLight, color: palette.primary }}
            >
              <User className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold leading-tight" style={{ color: palette.text }}>
                João
              </p>
              <p className="text-[10px]" style={{ color: palette.textMuted }}>
                Corte de Cabelo & Barba
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium"
            style={{ backgroundColor: palette.primaryLight, color: palette.primary }}
          >
            <Clock className="w-2.5 h-2.5" />
            09:00
          </div>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={() => setConfirmed(!confirmed)}
          className="w-full py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: confirmed ? '#10B981' : palette.buttonBg,
            color: confirmed ? '#FFFFFF' : palette.buttonText
          }}
        >
          {confirmed ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Confirmado
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 opacity-80" />
              Confirmar
            </>
          )}
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[10px]" style={{ color: palette.textMuted }}>
        <span>Tema: <strong>{palette.name}</strong></span>
        <span>Modo: <strong className="capitalize">{palette.mode}</strong></span>
      </div>
    </div>
  );
};
