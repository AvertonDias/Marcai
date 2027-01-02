import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
  X,
  Gift,
  ChevronLeft,
  ChevronRight,
  Store,
  Flame,
  LayoutDashboard
} from 'lucide-react';
import { SalonConfig } from '../types';
import { User } from '../lib/firebase';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  children?: React.ReactNode;
  notificationCenter?: React.ReactNode;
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

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  category: 'gerencial' | 'servicos' | 'vendas';
}

export const Navbar: React.FC<NavbarProps> = ({
  children,
  notificationCenter,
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
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;

          // At the top of page, always show header
          if (currentScrollY <= 20) {
            setIsHeaderVisible(true);
          } else if (currentScrollY > lastScrollY + 8) {
            // Scrolling down -> hide header on mobile
            setIsHeaderVisible(false);
          } else if (currentScrollY < lastScrollY - 8) {
            // Scrolling up -> show header
            setIsHeaderVisible(true);
          }

          lastScrollY = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on tab click or view mode change
  const handleTabSelect = (tabId: string) => {
    setCurrentTab(tabId);
    setIsMobileOpen(false);
  };

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Visão Geral',
      icon: <LayoutDashboard className="w-5 h-5" />,
      category: 'gerencial'
    },
    {
      id: 'agenda',
      label: 'Agenda & Horários',
      icon: <Calendar className="w-5 h-5" />,
      category: 'gerencial'
    },
    {
      id: 'professionals',
      label: 'Equipe / Profissionais',
      icon: <Users className="w-5 h-5" />,
      category: 'gerencial'
    },
    {
      id: 'services',
      label: 'Serviços & Catálogo',
      icon: <Scissors className="w-5 h-5" />,
      category: 'servicos'
    },
    {
      id: 'clients',
      label: 'Clientes',
      icon: <UserCheck className="w-5 h-5" />,
      category: 'servicos'
    },
    {
      id: 'promotions',
      label: 'Promoções & Fidelidade',
      icon: <Gift className="w-5 h-5" />,
      category: 'servicos'
    },
    {
      id: 'inventory',
      label: 'Estoque e Vendas',
      icon: <ShoppingBag className="w-5 h-5" />,
      category: 'vendas'
    },
    {
      id: 'financial',
      label: 'Financeiro & Relatórios',
      icon: <TrendingUp className="w-5 h-5" />,
      category: 'vendas'
    },
    {
      id: 'marketing',
      label: 'Divulgação & QR Code',
      icon: <QrCode className="w-5 h-5" />,
      category: 'vendas'
    }
  ];

  const categories = [
    { id: 'gerencial', title: 'Gestão Geral' },
    { id: 'servicos', title: 'Atendimento & Clientes' },
    { id: 'vendas', title: 'Vendas & Marketing' }
  ];

  return (
    <>
      {/* DESKTOP ANIMATED SIDEBAR (Fixed Left) */}
      <motion.aside
        initial={false}
        animate={{ width: isCollapsed ? 80 : 270 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="hidden lg:flex flex-col h-screen sticky top-0 z-40 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800/80 shadow-2xl shrink-0 select-none overflow-hidden transition-colors duration-300"
      >
        {/* Decorative Barbershop / Salon Stripe Accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 shadow-sm" />

        {/* Sidebar Header: Brand & Salon Logo */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 overflow-hidden">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.05 }}
              className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-black shrink-0 shadow-lg shadow-amber-500/20 overflow-hidden relative cursor-pointer"
              onClick={() => setMainScreen(currentUser ? 'app' : 'landing')}
              title={salonConfig?.name || 'Marcaí'}
            >
              {salonConfig?.logoUrl ? (
                <img
                  src={salonConfig.logoUrl}
                  alt={salonConfig?.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <img src="/icon-192.png" alt="Marcaí" className="w-full h-full object-cover" />
              )}
            </motion.div>

            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="leading-tight overflow-hidden"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight truncate">
                    {salonConfig?.name || 'Marcaí'}
                  </span>
                </div>
                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium truncate">
                  {salonConfig?.slogan || 'Barbearia & Salão'}
                </p>
              </motion.div>
            )}
          </div>

          {/* Collapse Toggle Button */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer border border-slate-200 dark:border-slate-800"
            title={isCollapsed ? 'Expandir Menu' : 'Recolher Menu'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Sidebar Navigation Items List */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-none">
          {categories.map((cat) => {
            const catItems = navItems.filter((item) => item.category === cat.id);
            if (catItems.length === 0) return null;

            return (
              <div key={cat.id} className="space-y-1">
                {!isCollapsed && (
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-3 mb-1.5">
                    {cat.title}
                  </p>
                )}

                {catItems.map((item) => {
                  const isActive = currentTab === item.id && viewMode === 'admin';

                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (viewMode !== 'admin') setViewMode('admin');
                        handleTabSelect(item.id);
                      }}
                      className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-all cursor-pointer group ${
                        isActive
                          ? 'text-amber-700 dark:text-amber-300 font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900/60'
                      }`}
                      title={isCollapsed ? item.label : undefined}
                    >
                      {/* Active Pill Glow Background */}
                      {isActive && (
                        <motion.div
                          layoutId="sidebarActivePill"
                          transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                          className="absolute inset-0 bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-l-4 border-amber-400 rounded-xl"
                        />
                      )}

                      <span className={`relative z-10 transition-transform group-hover:scale-110 ${isActive ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-400'}`}>
                        {item.icon}
                      </span>

                      {!isCollapsed && (
                        <span className="relative z-10 truncate flex-1 text-left">
                          {item.label}
                        </span>
                      )}

                      {!isCollapsed && item.badge && (
                        <span className="relative z-10 text-[9px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-700 dark:text-amber-300 border border-amber-400/40 dark:border-amber-400/30 px-1.5 py-0.5 rounded-md">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer: Mode Switcher & Quick Actions */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950 space-y-2">
          {!isCollapsed ? (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase font-bold text-slate-500 px-1">Modo de Acesso</p>
              <div className="grid grid-cols-1 gap-1 text-[11px]">
                <button
                  onClick={() => setViewMode('admin')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl font-bold transition-all ${
                    viewMode === 'admin'
                      ? 'bg-amber-500 text-slate-950 shadow-md'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Painel do Salão</span>
                </button>

                <button
                  onClick={() => setViewMode('professional')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl font-bold transition-all ${
                    viewMode === 'professional'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-purple-300" />
                  <span>Área do Profissional</span>
                </button>

                <button
                  onClick={() => setViewMode('public')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl font-bold transition-all ${
                    viewMode === 'public'
                      ? 'bg-emerald-500 text-slate-950 shadow-md'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Ver Agendamento Público</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={() => setViewMode('admin')}
                className={`p-2 rounded-xl transition-all ${viewMode === 'admin' ? 'bg-amber-500 text-slate-950' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'}`}
                title="Painel Admin"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('public')}
                className={`p-2 rounded-xl transition-all ${viewMode === 'public' ? 'bg-emerald-500 text-slate-950' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'}`}
                title="Página Pública"
              >
                <Globe className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </motion.aside>

      {/* RIGHT CONTENT WRAPPER */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* TOP NAVBAR HEADER (Persistent for Actions, User Profile & Mobile Trigger) */}
        <header className={`bg-white/90 dark:bg-slate-950/95 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800/80 sticky top-0 z-30 shadow-xs backdrop-blur-md transition-all duration-300 transform ${
          isHeaderVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none lg:translate-y-0 lg:opacity-100 lg:pointer-events-auto'
        }`}>
          <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          {/* Mobile Hamburger & Salon Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden p-2 text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl hover:bg-amber-500/20 transition-all cursor-pointer"
              aria-label="Abrir Menu Lateral"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex lg:hidden items-center justify-center text-slate-950 font-bold overflow-hidden shadow-xs shrink-0">
                {salonConfig?.logoUrl ? (
                  <img src={salonConfig.logoUrl} alt={salonConfig?.name} className="w-full h-full object-cover" />
                ) : (
                  <img src="/icon-192.png" alt="Marcaí" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="leading-tight min-w-0">
                <h1 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                  <span className="text-amber-600 dark:text-amber-400 break-words leading-tight">{salonConfig?.name || 'Marcaí'}</span>
                  {isDemoMode && (
                    <span className="text-[9px] uppercase font-bold bg-amber-500/15 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-md hidden xs:inline-block">
                      Demo
                    </span>
                  )}
                </h1>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                  {viewMode === 'admin'
                    ? `Painel Admin — ${navItems.find((n) => n.id === currentTab)?.label || 'Gestão'}`
                    : viewMode === 'professional'
                    ? 'Área do Profissional'
                    : 'Página Pública'}
                </p>
              </div>
            </div>
          </div>

          {/* Desktop Right Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Notification Bell / Push Center */}
            {notificationCenter}

            {/* Cool Animated Dark / Light Theme Toggle */}
            <ThemeToggle />

            {/* Auth Button */}
            <button
              onClick={onOpenAuthModal}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                currentUser
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                  : 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 border-amber-400 hover:brightness-110 shadow-xs'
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
                  <span className="max-w-[100px] truncate hidden sm:inline">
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
                className="p-2 shrink-0 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            {!currentUser && (
              <button
                onClick={onResetDemo}
                title="Restaurar Dados de Exemplo"
                className="hidden md:flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* PAGE MAIN CONTENT */}
      <div className="flex-1 pb-20 lg:pb-0">
        {children}
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      {viewMode === 'admin' && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 border-t border-slate-200 dark:border-slate-800/80 backdrop-blur-lg lg:hidden flex justify-around items-center px-1 py-1.5 shadow-2xl safe-area-bottom">
          <button
            onClick={() => handleTabSelect('dashboard')}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all ${
              currentTab === 'dashboard'
                ? 'text-amber-600 dark:text-amber-400 font-bold scale-105'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Início</span>
          </button>

          <button
            onClick={() => handleTabSelect('agenda')}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all ${
              currentTab === 'agenda'
                ? 'text-amber-600 dark:text-amber-400 font-bold scale-105'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Calendar className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Agenda</span>
          </button>

          <button
            onClick={() => handleTabSelect('inventory')}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all ${
              currentTab === 'inventory'
                ? 'text-amber-600 dark:text-amber-400 font-bold scale-105'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ShoppingBag className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Estoque</span>
          </button>

          <button
            onClick={() => handleTabSelect('financial')}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all ${
              currentTab === 'financial'
                ? 'text-amber-600 dark:text-amber-400 font-bold scale-105'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Finanças</span>
          </button>

          <button
            onClick={() => setIsMobileOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-all"
          >
            <Menu className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">Menu</span>
          </button>
        </nav>
      )}
    </div>

      {/* MOBILE SLIDE-OVER DRAWER MENU */}
      <AnimatePresence>
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            {/* Backdrop Blur Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileOpen(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            {/* Slide-in Sidebar Panel */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="absolute top-0 left-0 bottom-0 w-80 max-w-[85vw] bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white flex flex-col shadow-2xl z-10"
            >
              {/* Header */}
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-bold overflow-hidden">
                    {salonConfig?.logoUrl ? (
                      <img src={salonConfig.logoUrl} alt={salonConfig?.name} className="w-full h-full object-cover" />
                    ) : (
                      <img src="/icon-192.png" alt="Marcaí" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{salonConfig?.name || 'Marcaí'}</h3>
                    <p className="text-[10px] text-amber-600 dark:text-amber-400">{salonConfig?.slogan}</p>
                  </div>
                </div>

                <button
                  onClick={() => setIsMobileOpen(false)}
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mode Selector Mobile */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="text-[10px] font-bold uppercase text-slate-500 px-1">Modo de Visualização</p>
                <div className="grid grid-cols-1 gap-1 text-xs">
                  <button
                    onClick={() => { setViewMode('admin'); setIsMobileOpen(false); }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold ${
                      viewMode === 'admin' ? 'bg-amber-500 text-slate-950' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent'
                    }`}
                  >
                    <Settings className="w-4 h-4" />
                    Painel do Salão (Admin)
                  </button>
                  <button
                    onClick={() => { setViewMode('professional'); setIsMobileOpen(false); }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold ${
                      viewMode === 'professional' ? 'bg-purple-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    Área do Profissional
                  </button>
                  <button
                    onClick={() => { setViewMode('public'); setIsMobileOpen(false); }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold ${
                      viewMode === 'public' ? 'bg-emerald-500 text-slate-950' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                    Página Pública de Agendamento
                  </button>
                </div>
              </div>

              {/* Navigation Items */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {categories.map((cat) => {
                  const catItems = navItems.filter((i) => i.category === cat.id);
                  return (
                    <div key={cat.id} className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-2 mb-1">
                        {cat.title}
                      </p>
                      {catItems.map((item) => {
                        const isActive = currentTab === item.id && viewMode === 'admin';
                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              if (viewMode !== 'admin') setViewMode('admin');
                              handleTabSelect(item.id);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                              isActive
                                ? 'bg-amber-500 text-slate-950 shadow-md'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              {item.icon}
                              <span>{item.label}</span>
                            </div>
                            {item.badge && (
                              <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-black ${
                                isActive ? 'bg-slate-950 text-amber-300' : 'bg-amber-400/20 text-amber-700 dark:text-amber-300'
                              }`}>
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Mobile Drawer Footer */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Aparência</span>
                  <ThemeToggle showLabel />
                </div>
                <button
                  onClick={() => { onOpenAuthModal(); setIsMobileOpen(false); }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                >
                  <LogIn className="w-4 h-4" />
                  {currentUser ? 'Minha Conta / Sair' : 'Entrar / Cadastrar Salão'}
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
