import React, { useState } from 'react';
import {
  Scissors,
  Calendar,
  Users,
  ShoppingBag,
  TrendingUp,
  QrCode,
  Globe,
  Settings,
  Sparkles,
  RotateCcw,
  UserCheck,
  User as UserIcon,
  LogIn,
  Menu,
  X
} from 'lucide-react';
import { SalonConfig } from '../types';
import { User } from '../lib/firebase';
import { ApiStatusIndicator } from './ApiStatusIndicator';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  salonConfig: SalonConfig;
  onOpenSettings: () => void;
  onResetDemo: () => void;
  viewMode: 'admin' | 'public' | 'professional';
  setViewMode: (mode: 'admin' | 'public' | 'professional') => void;
  currentUser: User | null;
  onOpenAuthModal: () => void;
  mainScreen: 'app' | 'landing' | 'demo' | 'pro-join' | 'onboarding';
  setMainScreen: (screen: 'app' | 'landing' | 'demo' | 'pro-join' | 'onboarding') => void;
  isDemoMode?: boolean;
  isTeamMember?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  salonConfig,
  onOpenSettings,
  onResetDemo,
  viewMode,
  setViewMode,
  currentUser,
  onOpenAuthModal,
  mainScreen,
  setMainScreen,
  isDemoMode,
  isTeamMember = false
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-lg">

      {/* Top Banner Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2">
        {/* Marcaí Platform & Salon Branding */}
        <div className="flex items-center gap-3">
          {/* Marcaí App Brand */}
          <button
            onClick={() => setMainScreen(currentUser ? 'app' : 'landing')}
            title={currentUser ? "Ir para o Painel do Seu Salão" : "Ver Apresentação e Recursos do Sistema"}
            className="flex items-center gap-1.5 bg-slate-950/60 hover:bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 hover:border-amber-500/50 transition-all group"
          >
            <span className="text-sm font-black tracking-tight text-white flex items-center gap-1">
              <span className="text-amber-400 group-hover:text-amber-300">Marcaí</span>
              <span className="text-[10px] uppercase font-bold tracking-widest bg-amber-400/15 text-amber-300 px-1.5 py-0.5 rounded-md hidden xs:inline-block">
                {currentUser ? 'Painel' : 'Apresentação'}
              </span>
            </span>
          </button>

          {isDemoMode && !currentUser && (
            <button
              onClick={() => setMainScreen('demo')}
              className="hidden sm:flex items-center gap-1 bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-xl text-[11px] font-bold"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Modo Demo</span>
            </button>
          )}

          <div className="h-6 w-px bg-slate-800 hidden sm:block" />

          {/* Salon Specific Branding */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-bold overflow-hidden shadow-xs shrink-0">
              {salonConfig?.logoUrl ? (
                <img
                  src={salonConfig.logoUrl}
                  alt={salonConfig?.name || 'Salão'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Scissors className="w-4 h-4" />
              )}
            </div>
            <div className="leading-tight">
              <h1 className="font-bold text-xs sm:text-sm text-slate-100 flex items-center gap-1.5 truncate max-w-[140px] sm:max-w-xs">
                {salonConfig?.name || 'Marcaí'}
              </h1>
              <p className="text-[10px] text-slate-400 hidden sm:block truncate max-w-[180px]">
                {salonConfig?.slogan}
              </p>
            </div>
          </div>
        </div>

        {/* View Switcher: Admin vs Public vs Professional (Desktop) */}
        {isTeamMember ? (
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-bold gap-2">
            <Users className="w-3.5 h-3.5 text-purple-400" />
            <span>Perfil Profissional: {salonConfig?.name || 'Salão'}</span>
          </div>
        ) : (
          <div className="hidden lg:flex items-center gap-1.5 bg-slate-800/90 p-1 rounded-xl border border-slate-700">
            <button
              onClick={() => setViewMode('admin')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'admin'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Painel do Salão
            </button>
            <button
              onClick={() => setViewMode('professional')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'professional'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Área do Profissional
            </button>
            <button
              onClick={() => setViewMode('public')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'public'
                  ? 'bg-emerald-500 text-slate-950 shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Página Pública de Agendamento
            </button>
          </div>
        )}

        {/* Actions (Login / Account, Settings, Reset Demo) */}
        <div className="hidden sm:flex items-center gap-2">
          {viewMode === 'admin' && <ApiStatusIndicator />}
          {/* User Auth Button */}
          <button
            onClick={onOpenAuthModal}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
              currentUser
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                : 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 border-amber-500 hover:brightness-110 shadow-xs'
            }`}
          >
            {currentUser ? (
              <>
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'User'}
                    className="w-4 h-4 rounded-full border border-amber-400 object-cover"
                  />
                ) : (
                  <UserIcon className="w-3.5 h-3.5" />
                )}
                <span className="max-w-[90px] truncate hidden md:inline">
                  {currentUser.displayName || currentUser.email?.split('@')[0] || 'Minha Conta'}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                <span>Entrar / Cadastrar</span>
              </>
            )}
          </button>

          {!isTeamMember && (
            <button
              onClick={onOpenSettings}
              title="Configurações do Salão"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors border border-transparent hover:border-slate-700"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          {!currentUser && (
            <button
              onClick={onResetDemo}
              title="Restaurar Dados de Exemplo"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded-xl border border-slate-800 hover:border-slate-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Resetar Demo</span>
            </button>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex sm:hidden items-center gap-1.5">
          {!isTeamMember && (
            <button
              onClick={onOpenSettings}
              title="Configurações"
              className="p-2 text-slate-300 hover:text-white bg-slate-800/80 rounded-xl"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl"
            aria-label="Menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Dropdown Menu */}
      {isMobileMenuOpen && (
        <div className="sm:hidden bg-slate-950 border-t border-slate-800 p-4 space-y-3 animate-fadeIn">
          <div className="space-y-1.5">
            <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 px-1">Modos de Visualização</p>
            {isTeamMember ? (
              <div className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-bold">
                <Users className="w-4 h-4 text-purple-400" />
                <span>Perfil Profissional: {salonConfig?.name || 'Salão'}</span>
              </div>
            ) : (
              <>
                <button
                  onClick={() => { setViewMode('admin'); setIsMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    viewMode === 'admin' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  Painel do Salão (Admin)
                </button>
                <button
                  onClick={() => { setViewMode('professional'); setIsMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    viewMode === 'professional' ? 'bg-purple-600 text-white' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  Área do Profissional
                </button>
                <button
                  onClick={() => { setViewMode('public'); setIsMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    viewMode === 'public' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  Página Pública de Agendamento
                </button>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <button
              onClick={() => { onOpenAuthModal(); setIsMobileMenuOpen(false); }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
            >
              <LogIn className="w-4 h-4" />
              {currentUser ? 'Minha Conta / Sair' : 'Entrar / Cadastrar Salão'}
            </button>

            {!currentUser && (
              <button
                onClick={() => { onResetDemo(); setIsMobileMenuOpen(false); }}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 text-xs font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar Dados de Exemplo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Admin Navigation Tabs */}
      {viewMode === 'admin' && (
        <div className="bg-slate-950/80 border-t border-slate-800/80 overflow-x-auto scrollbar-none">
          <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 min-w-max">
            <NavTab
              id="dashboard"
              label="Visão Geral"
              icon={<Sparkles className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="agenda"
              label="Agenda & Horários"
              icon={<Calendar className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="professionals"
              label="Equipe / Profissionais"
              icon={<Users className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="services"
              label="Serviços & Catálogo"
              icon={<Scissors className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="inventory"
              label="Estoque & PDV"
              icon={<ShoppingBag className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="financial"
              label="Financeiro & Relatórios"
              icon={<TrendingUp className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="clients"
              label="Clientes"
              icon={<UserCheck className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
            <NavTab
              id="marketing"
              label="Divulgação & QR Code"
              icon={<QrCode className="w-4 h-4" />}
              current={currentTab}
              onClick={setCurrentTab}
            />
          </div>
        </div>
      )}
    </header>
  );
};

const NavTab: React.FC<{
  id: string;
  label: string;
  icon: React.ReactNode;
  current: string;
  onClick: (id: string) => void;
}> = ({ id, label, icon, current, onClick }) => {
  const active = current === id;
  return (
    <button
      onClick={() => onClick(id)}
      className={`flex items-center gap-2 px-3.5 py-3 text-xs font-medium border-b-2 transition-all whitespace-nowrap ${
        active
          ? 'border-amber-400 text-amber-400 bg-slate-900/80 font-semibold'
          : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/30'
      }`}
    >
      {icon}
      {label}
    </button>
  );
};

