import React from 'react';
import {
  Calendar,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  PlusCircle,
  ShoppingBag,
  QrCode,
  Users,
  CheckCircle2,
  Clock,
  ArrowRight,
  User,
  Scissors
} from 'lucide-react';
import {
  Appointment,
  Product,
  Professional,
  Service,
  SalonConfig
} from '../types';
import { formatCurrency, formatDateBR, TODAY_STR } from '../utils/storage';

interface DashboardViewProps {
  appointments: Appointment[];
  products: Product[];
  professionals: Professional[];
  services: Service[];
  salonConfig: SalonConfig;
  onNavigateTab: (tab: string) => void;
  onOpenNewAppointment: () => void;
  onOpenQuickSale: () => void;
  onOpenCheckout: (appointment: Appointment) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  appointments = [],
  products = [],
  professionals = [],
  services = [],
  salonConfig,
  onNavigateTab,
  onOpenNewAppointment,
  onOpenQuickSale,
  onOpenCheckout
}) => {
  // Compute Stats for TODAY
  const todayAppointments = appointments.filter((apt) => apt.date === TODAY_STR);
  const completedToday = todayAppointments.filter((apt) => apt.status === 'completed');
  const revenueToday = completedToday.reduce((acc, curr) => {
    let serviceTotal = curr.price;
    let productTotal = curr.itemsPurchased?.reduce((pAcc, item) => pAcc + (item.quantity * item.unitPrice), 0) || 0;
    return acc + serviceTotal + productTotal;
  }, 0);

  // Compute Low Stock
  const lowStockProducts = products.filter((p) => p.stock <= p.minStockAlert);

  // Compute Pending Commissions for Completed appointments
  const totalCommissionsToday = completedToday.reduce((acc, curr) => acc + (curr.commissionAmount || 0), 0);

  const getService = (id: string) => services.find((s) => s.id === id);
  const getPro = (id: string) => professionals.find((p) => p.id === id);

  return (
    <div className="space-y-6">
      {/* Welcome & Salon Status Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 text-white border border-slate-800 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-400 text-xs px-2.5 py-1 rounded-full border border-emerald-500/30 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Salão Aberto & Operando
            </span>
            <span className="text-xs text-slate-400">
              Hoje: {formatDateBR(TODAY_STR)}
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Painel Principal do Salão
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Gerencie os atendimentos do dia, acompanhe as vendas de produtos no balcão e receba agendamentos online automaticamente através da página pública e QR Code.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onOpenNewAppointment}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            Novo Agendamento
          </button>
          <button
            onClick={onOpenQuickSale}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 transition-all active:scale-95"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            Venda Rápida (PDV)
          </button>
          <button
            onClick={() => onNavigateTab('marketing')}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 transition-all active:scale-95"
          >
            <QrCode className="w-4 h-4 text-amber-400" />
            QR Code Público
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Revenue Today */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Receita Hoje</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {formatCurrency(revenueToday)}
          </div>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            {completedToday.length} atendimento(s) concluído(s)
          </p>
        </div>

        {/* Card 2: Appointments Today */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Agendamentos Hoje</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {todayAppointments.length}
          </div>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            {todayAppointments.filter((a) => a.status === 'scheduled' || a.status === 'confirmed').length} pendente(s)
          </p>
        </div>

        {/* Card 3: Commissions Today */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Comissões Geradas</span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {formatCurrency(totalCommissionsToday)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Repasse aos profissionais hoje
          </p>
        </div>

        {/* Card 4: Low Stock Alert */}
        <div
          onClick={() => onNavigateTab('inventory')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">Alerta de Estoque</span>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              lowStockProducts.length > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-500'
            }`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            {lowStockProducts.length}
            {lowStockProducts.length > 0 && (
              <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-medium">
                Repor
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 group-hover:text-amber-600 flex items-center gap-1 transition-colors">
            Produtos com estoque baixo
            <ArrowRight className="w-3 h-3" />
          </p>
        </div>
      </div>

      {/* Main Content Grid: Today's Appointments Timeline & Sidebar widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Schedule Column (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-amber-500" />
                Agenda do Dia ({formatDateBR(TODAY_STR)})
              </h3>
              <p className="text-xs text-slate-500">
                Acompanhe e altere o status dos clientes em atendimento
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('agenda')}
              className="text-xs text-amber-600 font-semibold hover:text-amber-700 flex items-center gap-1"
            >
              Ver Agenda Completa
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayAppointments.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600">
                Nenhum agendamento para hoje ainda.
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Compartilhe o QR Code do salão para seus clientes agendarem!
              </p>
              <button
                onClick={onOpenNewAppointment}
                className="mt-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl transition-all"
              >
                Agendar Manualmente
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {todayAppointments
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((apt) => {
                  const srv = getService(apt.serviceId);
                  const pro = getPro(apt.professionalId);

                  return (
                    <div
                      key={apt.id}
                      className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="bg-slate-900 text-white font-bold text-xs px-2.5 py-1.5 rounded-lg flex flex-col items-center min-w-[55px] text-center shadow-sm">
                          <span>{apt.time}</span>
                          <span className="text-[10px] font-normal text-slate-400">{apt.durationMinutes}m</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{apt.clientName}</span>
                            <span className="text-xs text-slate-500">{apt.clientPhone}</span>
                          </div>
                          <p className="text-xs text-slate-700 font-medium mt-0.5 flex items-center gap-1">
                            <Scissors className="w-3.5 h-3.5 text-amber-500" />
                            {srv?.name || 'Serviço'} ({formatCurrency(apt.price)})
                          </p>
                          {pro && (
                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                              <User className="w-3 h-3 text-slate-400" />
                              Profissional: <span className="font-medium text-slate-700">{pro.name}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <AppointmentStatusBadge status={apt.status} />

                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            onClick={() => onOpenCheckout(apt)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors shadow-sm"
                          >
                            Concluir & Pagar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Sidebar Widgets (Low Stock & Team Overview) */}
        <div className="space-y-6">
          {/* Low Stock Warning Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Produtos para Reposição
              </h3>
              <button
                onClick={() => onNavigateTab('inventory')}
                className="text-xs text-amber-600 font-semibold hover:underline"
              >
                Gerenciar
              </button>
            </div>

            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-slate-500 bg-emerald-50 p-3 rounded-xl border border-emerald-100 text-emerald-800">
                ✓ Todo o estoque de cosméticos está em nível seguro!
              </p>
            ) : (
              <div className="space-y-2.5">
                {lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Preço venda: {formatCurrency(p.sellingPrice)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-amber-700 text-sm">
                        {p.stock} un.
                      </span>
                      <p className="text-[10px] text-amber-600">
                        mín. {p.minStockAlert}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Professionals Summary */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-500" />
                Equipe Ativa
              </h3>
              <button
                onClick={() => onNavigateTab('professionals')}
                className="text-xs text-purple-600 font-semibold hover:underline"
              >
                Ver todos
              </button>
            </div>

            <div className="space-y-3">
              {professionals.map((pro) => (
                <div
                  key={pro.id}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    {pro.avatar ? (
                      <img
                        src={pro.avatar}
                        alt={pro.name}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center border border-amber-200 shrink-0">
                        {pro.name?.charAt(0) || 'P'}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-slate-900">{pro.name}</p>
                      <p className="text-[11px] text-slate-500">{pro.role}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md border border-purple-100">
                    {pro.commissionRate}% Comissão
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AppointmentStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  switch (status) {
    case 'scheduled':
      return (
        <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full border border-blue-200">
          Agendado
        </span>
      );
    case 'confirmed':
      return (
        <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full border border-indigo-200">
          Confirmado
        </span>
      );
    case 'in_progress':
      return (
        <span className="text-[11px] font-semibold bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full border border-amber-200 animate-pulse">
          Em Atendimento
        </span>
      );
    case 'completed':
      return (
        <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200">
          Concluído & Pago
        </span>
      );
    case 'cancelled':
      return (
        <span className="text-[11px] font-semibold bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full border border-rose-200">
          Cancelado
        </span>
      );
    default:
      return (
        <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
          {status}
        </span>
      );
  }
};
