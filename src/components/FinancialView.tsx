import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  PlusCircle,
  Calendar,
  CreditCard,
  Users,
  Printer,
  PieChart,
  BarChart2,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  FileText,
  User,
  ShoppingBag,
  Scissors,
  ChevronDown,
  Filter,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  FinancialRecord,
  FinancialCategory,
  PaymentMethod,
  Professional,
  Appointment,
  Service,
  Product,
  SalonConfig
} from '../types';
import { formatCurrency, formatDateBR } from '../utils/storage';

interface FinancialViewProps {
  financialRecords: FinancialRecord[];
  professionals: Professional[];
  appointments?: Appointment[];
  services?: Service[];
  products?: Product[];
  salonConfig?: SalonConfig;
  onAddFinancialRecord: (rec: FinancialRecord) => void;
  onDeleteFinancialRecord?: (id: string) => void;
}

export const FinancialView: React.FC<FinancialViewProps> = ({
  financialRecords = [],
  professionals = [],
  appointments = [],
  services = [],
  products = [],
  salonConfig,
  onAddFinancialRecord,
  onDeleteFinancialRecord
}) => {
  // Main Tab State: 'salon' = Relatório Geral | 'monthly_summary' = Resumo Mensal & Gráfico 6M | 'pro' = Relatório por Profissional | 'ledger' = Extrato / Lançamentos
  const [reportTab, setReportTab] = useState<'salon' | 'monthly_summary' | 'pro' | 'ledger'>('monthly_summary');
  const [recordToDelete, setRecordToDelete] = useState<FinancialRecord | null>(null);

  // Selected Professional for Per-Professional Report
  const [selectedProId, setSelectedProId] = useState<string>(() =>
    professionals.length > 0 ? professionals[0].id : ''
  );

  // Month/Year Filter (default to current month/year)
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1); // 1-12

  // Add Expense / Income Modal
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState<FinancialCategory>('aluguel');
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<number>(100);
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');

  // Calculation of last 6 months data for monthly summary chart & comparison
  const last6MonthsData = useMemo(() => {
    const monthNames = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
    ];

    const result = [];

    for (let i = 5; i >= 0; i--) {
      let m = selectedMonth - i;
      let y = selectedYear;
      while (m <= 0) {
        m += 12;
        y -= 1;
      }

      const monthStr = String(m).padStart(2, '0');
      const monthYearPrefix = `${y}-${monthStr}`;

      // Financial records in that month
      const recordsInMonth = financialRecords.filter((r) => r.date && r.date.startsWith(monthYearPrefix));

      // Completed appointments in that month
      const aptsInMonth = appointments.filter((a) => a.status === 'completed' && a.date && a.date.startsWith(monthYearPrefix));

      // Service revenue from appointments
      const aptServicesSum = aptsInMonth.reduce((acc, a) => acc + (a.price || 0), 0);

      // Product revenue from appointments
      let aptProductsSum = 0;
      aptsInMonth.forEach((a) => {
        if (a.itemsPurchased) {
          a.itemsPurchased.forEach((item) => {
            aptProductsSum += (item.quantity || 1) * (item.unitPrice || 0);
          });
        }
      });

      // Financial records revenue
      const finServicesSum = recordsInMonth
        .filter((r) => r.type === 'income' && r.category === 'servicos')
        .reduce((acc, r) => acc + r.amount, 0);

      const finProductsSum = recordsInMonth
        .filter((r) => r.type === 'income' && r.category === 'venda_produtos')
        .reduce((acc, r) => acc + r.amount, 0);

      const finOtherIncome = recordsInMonth
        .filter((r) => r.type === 'income' && r.category !== 'servicos' && r.category !== 'venda_produtos')
        .reduce((acc, r) => acc + r.amount, 0);

      const expenses = recordsInMonth
        .filter((r) => r.type === 'expense')
        .reduce((acc, r) => acc + r.amount, 0);

      // Best match for services and products
      const servicesTotal = Math.max(finServicesSum, aptServicesSum);
      const productsTotal = Math.max(finProductsSum, aptProductsSum);
      const totalIncome = servicesTotal + productsTotal + finOtherIncome;
      const netProfit = totalIncome - expenses;

      result.push({
        year: y,
        month: m,
        label: `${monthNames[m - 1]}/${String(y).slice(2)}`,
        servicesTotal,
        productsTotal,
        otherIncome: finOtherIncome,
        totalIncome,
        expenses,
        netProfit
      });
    }

    return result;
  }, [selectedYear, selectedMonth, financialRecords, appointments]);

  // Filter financial records by Month & Year
  const filteredRecords = useMemo(() => {
    return financialRecords.filter((rec) => {
      if (!rec.date) return false;
      const [y, m] = rec.date.split('-').map(Number);
      return y === selectedYear && m === selectedMonth;
    });
  }, [financialRecords, selectedYear, selectedMonth]);

  // Filter completed appointments by Month & Year
  const completedAppointmentsInMonth = useMemo(() => {
    return appointments.filter((apt) => {
      if (apt.status !== 'completed' || !apt.date) return false;
      const [y, m] = apt.date.split('-').map(Number);
      return y === selectedYear && m === selectedMonth;
    });
  }, [appointments, selectedYear, selectedMonth]);

  // Financial Ledger Aggregations
  const totalIncome = filteredRecords
    .filter((r) => r.type === 'income')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalExpense = filteredRecords
    .filter((r) => r.type === 'expense')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const netProfit = totalIncome - totalExpense;

  const serviceIncome = filteredRecords
    .filter((r) => r.type === 'income' && r.category === 'servicos')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const productIncome = filteredRecords
    .filter((r) => r.type === 'income' && r.category === 'venda_produtos')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalCommissionsPaid = filteredRecords
    .filter((r) => r.type === 'expense' && r.category === 'comissoes')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const completedCount = completedAppointmentsInMonth.length;
  const averageTicket = completedCount > 0 ? (serviceIncome + productIncome) / completedCount : 0;

  // Breakdown by Payment Method
  const paymentBreakdown = {
    pix: filteredRecords.filter((r) => r.paymentMethod === 'pix').reduce((a, c) => a + c.amount, 0),
    credit: filteredRecords.filter((r) => r.paymentMethod === 'credit').reduce((a, c) => a + c.amount, 0),
    debit: filteredRecords.filter((r) => r.paymentMethod === 'debit').reduce((a, c) => a + c.amount, 0),
    cash: filteredRecords.filter((r) => r.paymentMethod === 'cash').reduce((a, c) => a + c.amount, 0)
  };

  // -------------------------------------------------------------
  // DETAILED SALON REPORT CALCULATIONS
  // -------------------------------------------------------------
  // Services Breakdown (Quantity & Total R$)
  const salonServicesBreakdown = useMemo(() => {
    const map: Record<string, { name: string; category: string; count: number; totalRevenue: number }> = {};

    completedAppointmentsInMonth.forEach((apt) => {
      const srvObj = services.find((s) => s.id === apt.serviceId);
      const name = srvObj ? srvObj.name : 'Serviço Personalizado';
      const cat = srvObj ? srvObj.category : 'Outros';

      if (!map[apt.serviceId]) {
        map[apt.serviceId] = { name, category: cat, count: 0, totalRevenue: 0 };
      }
      map[apt.serviceId].count += 1;
      map[apt.serviceId].totalRevenue += apt.price;
    });

    return Object.values(map).sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [completedAppointmentsInMonth, services]);

  // Products Sold Breakdown (Quantity & Total R$)
  const salonProductsBreakdown = useMemo(() => {
    const map: Record<string, { name: string; quantity: number; totalRevenue: number }> = {};

    completedAppointmentsInMonth.forEach((apt) => {
      if (apt.itemsPurchased && apt.itemsPurchased.length > 0) {
        apt.itemsPurchased.forEach((item) => {
          if (!map[item.productId]) {
            map[item.productId] = { name: item.productName, quantity: 0, totalRevenue: 0 };
          }
          map[item.productId].quantity += item.quantity;
          map[item.productId].totalRevenue += item.quantity * item.unitPrice;
        });
      }
    });

    return Object.values(map).sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [completedAppointmentsInMonth]);

  // Team Comparison Breakdown
  const teamPerformanceList = useMemo(() => {
    return professionals.map((pro) => {
      const proApts = completedAppointmentsInMonth.filter((a) => a.professionalId === pro.id);
      const servicesRevenue = proApts.reduce((sum, a) => sum + a.price, 0);

      let productsRevenue = 0;
      let totalProductsSold = 0;
      proApts.forEach((a) => {
        if (a.itemsPurchased) {
          a.itemsPurchased.forEach((item) => {
            productsRevenue += item.quantity * item.unitPrice;
            totalProductsSold += item.quantity;
          });
        }
      });

      const totalCommission = proApts.reduce((sum, a) => {
        return sum + (a.commissionAmount !== undefined ? a.commissionAmount : (a.price * pro.commissionRate) / 100);
      }, 0);

      const netForSalon = servicesRevenue + productsRevenue - totalCommission;

      return {
        pro,
        appointmentsCount: proApts.length,
        servicesRevenue,
        productsRevenue,
        totalProductsSold,
        totalCommission,
        netForSalon
      };
    }).sort((a, b) => (b.servicesRevenue + b.productsRevenue) - (a.servicesRevenue + a.productsRevenue));
  }, [professionals, completedAppointmentsInMonth]);

  // -------------------------------------------------------------
  // PER-PROFESSIONAL REPORT CALCULATIONS
  // -------------------------------------------------------------
  const activePro = useMemo(() => {
    return professionals.find((p) => p.id === selectedProId) || (professionals.length > 0 ? professionals[0] : null);
  }, [professionals, selectedProId]);

  const activeProAptsInMonth = useMemo(() => {
    if (!activePro) return [];
    return completedAppointmentsInMonth.filter((a) => a.professionalId === activePro.id);
  }, [completedAppointmentsInMonth, activePro]);

  const activeProStats = useMemo(() => {
    if (!activePro) return { servicesTotal: 0, productsTotal: 0, commissionTotal: 0, aptCount: 0 };

    let servicesTotal = 0;
    let productsTotal = 0;
    let commissionTotal = 0;

    activeProAptsInMonth.forEach((a) => {
      servicesTotal += a.price;
      const comm = a.commissionAmount !== undefined ? a.commissionAmount : (a.price * activePro.commissionRate) / 100;
      commissionTotal += comm;

      if (a.itemsPurchased) {
        a.itemsPurchased.forEach((i) => {
          productsTotal += i.quantity * i.unitPrice;
        });
      }
    });

    return {
      servicesTotal,
      productsTotal,
      commissionTotal,
      aptCount: activeProAptsInMonth.length,
      grandTotal: servicesTotal + productsTotal
    };
  }, [activePro, activeProAptsInMonth]);

  // Products sold individually by activePro
  const activeProProductsSold = useMemo(() => {
    const map: Record<string, { name: string; quantity: number; totalRevenue: number }> = {};
    activeProAptsInMonth.forEach((a) => {
      if (a.itemsPurchased) {
        a.itemsPurchased.forEach((item) => {
          if (!map[item.productId]) {
            map[item.productId] = { name: item.productName, quantity: 0, totalRevenue: 0 };
          }
          map[item.productId].quantity += item.quantity;
          map[item.productId].totalRevenue += item.quantity * item.unitPrice;
        });
      }
    });
    return Object.values(map).sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [activeProAptsInMonth]);

  const handleSaveTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || amount <= 0) return;

    const newRec: FinancialRecord = {
      id: 'fin-' + Date.now(),
      type,
      category,
      description,
      amount,
      date,
      paymentMethod
    };

    onAddFinancialRecord(newRec);
    setIsModalOpen(false);
    setDescription('');
    setAmount(100);
  };

  const handlePrintReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Main Tabs */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-amber-500" />
            Relatórios Detalhados & Financeiro
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Relatórios minuciosos de serviços prestados, produtos vendidos e comissões por profissional ou do salão inteiro
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month / Year Selector */}
          <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-200">
            <Calendar className="w-4 h-4 text-slate-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            >
              <option value={1}>Janeiro</option>
              <option value={2}>Fevereiro</option>
              <option value={3}>Março</option>
              <option value={4}>Abril</option>
              <option value={5}>Maio</option>
              <option value={6}>Junho</option>
              <option value={7}>Julho</option>
              <option value={8}>Agosto</option>
              <option value={9}>Setembro</option>
              <option value={10}>Outubro</option>
              <option value={11}>Novembro</option>
              <option value={12}>Dezembro</option>
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            >
              <option value={2025}>2025</option>
              <option value={2026}>2026</option>
              <option value={2027}>2027</option>
            </select>
          </div>

          <button
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-2xl border border-slate-200 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Imprimir Relatório
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-2xl shadow-md transition-all active:scale-95"
          >
            <PlusCircle className="w-4 h-4 text-amber-400" />
            Novo Lançamento
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap border-b border-slate-200 gap-2 pb-1">
        <button
          onClick={() => setReportTab('monthly_summary')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs rounded-t-2xl transition-all border-b-2 ${
            reportTab === 'monthly_summary'
              ? 'bg-white border-amber-500 text-slate-900 shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <PieChart className="w-4 h-4 text-emerald-500" />
          Resumo Mensal & Gráfico (6 Meses)
        </button>

        <button
          onClick={() => setReportTab('salon')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs rounded-t-2xl transition-all border-b-2 ${
            reportTab === 'salon'
              ? 'bg-white border-amber-500 text-slate-900 shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <BarChart2 className="w-4 h-4 text-amber-500" />
          Relatório Geral do Salão
        </button>

        <button
          onClick={() => setReportTab('pro')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs rounded-t-2xl transition-all border-b-2 ${
            reportTab === 'pro'
              ? 'bg-white border-amber-500 text-slate-900 shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <User className="w-4 h-4 text-purple-500" />
          Relatório por Profissional
        </button>

        <button
          onClick={() => setReportTab('ledger')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs rounded-t-2xl transition-all border-b-2 ${
            reportTab === 'ledger'
              ? 'bg-white border-amber-500 text-slate-900 shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4 text-emerald-500" />
          Fluxo de Caixa & Lançamentos ({filteredRecords.length})
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB: RESUMO MENSAL & GRÁFICO 6 MESES                           */}
      {/* ------------------------------------------------------------- */}
      {reportTab === 'monthly_summary' && (() => {
        const currMonthData = last6MonthsData[5] || {
          servicesTotal: 0,
          productsTotal: 0,
          otherIncome: 0,
          totalIncome: 0,
          expenses: 0,
          netProfit: 0,
          label: ''
        };
        const currTotal = currMonthData.totalIncome || 1;
        const servicePercent = Math.min(100, Math.round((currMonthData.servicesTotal / currTotal) * 100));
        const productPercent = Math.min(100, Math.round((currMonthData.productsTotal / currTotal) * 100));
        const max6MValue = Math.max(...last6MonthsData.map((d) => Math.max(d.servicesTotal + d.productsTotal, d.totalIncome, d.expenses)), 1000);

        return (
          <div className="space-y-6 animate-fadeIn">
            {/* KPI Metric Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">Receita Total ({currMonthData.label})</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {formatCurrency(currMonthData.totalIncome)}
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                  Faturamento bruto do mês
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">Receita de Serviços</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Scissors className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {formatCurrency(currMonthData.servicesTotal)}
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between font-medium">
                  <span>{servicePercent}% do total</span>
                  <span className="font-bold text-amber-600">💇‍♀️ Serviços</span>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">Receita de Produtos</span>
                  <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {formatCurrency(currMonthData.productsTotal)}
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between font-medium">
                  <span>{productPercent}% do total</span>
                  <span className="font-bold text-purple-600">🛍️ Produtos</span>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">Lucro Líquido</span>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${currMonthData.netProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className={`text-2xl font-black ${currMonthData.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {formatCurrency(currMonthData.netProfit)}
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                  Despesas: {formatCurrency(currMonthData.expenses)}
                </div>
              </div>
            </div>

            {/* 6-MONTH COMPARISON BAR CHART */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-amber-500" />
                    Comparativo de Performance (Últimos 6 Meses)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Evolução mensal das receitas agrupadas por Serviços vs Produtos e Faturamento Total
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold shrink-0 bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-amber-500"></span>
                    <span className="text-slate-700">Serviços</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-purple-500"></span>
                    <span className="text-slate-700">Produtos</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-slate-900"></span>
                    <span className="text-slate-700">Total</span>
                  </div>
                </div>
              </div>

              {/* Bar Chart Canvas / Visual */}
              <div className="pt-4 pb-2">
                <div className="h-64 flex items-end justify-between gap-2 sm:gap-6 pt-8 border-b border-slate-200">
                  {last6MonthsData.map((m, idx) => {
                    const servHeight = max6MValue > 0 ? Math.max((m.servicesTotal / max6MValue) * 100, 4) : 4;
                    const prodHeight = max6MValue > 0 ? Math.max((m.productsTotal / max6MValue) * 100, 4) : 4;
                    const totalHeight = max6MValue > 0 ? Math.max((m.totalIncome / max6MValue) * 100, 4) : 4;
                    const isCurrentMonth = idx === 5;

                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                        {/* Value Hover Tooltip */}
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-12 z-20 bg-slate-900 text-white text-[10px] font-bold py-1.5 px-3 rounded-xl shadow-xl pointer-events-none whitespace-nowrap">
                          <div>Total: {formatCurrency(m.totalIncome)}</div>
                          <div className="text-amber-300">Serviços: {formatCurrency(m.servicesTotal)}</div>
                          <div className="text-purple-300">Produtos: {formatCurrency(m.productsTotal)}</div>
                        </div>

                        {/* Bars group */}
                        <div className="w-full flex items-end justify-center gap-1 sm:gap-2 h-full">
                          {/* Services Bar */}
                          <div className="w-full max-w-[20px] bg-amber-100 hover:bg-amber-200 rounded-t-lg transition-all relative flex flex-col justify-end overflow-hidden" style={{ height: `${servHeight}%` }}>
                            <div className="w-full bg-amber-500 rounded-t-lg transition-all" style={{ height: '100%' }}></div>
                          </div>

                          {/* Products Bar */}
                          <div className="w-full max-w-[20px] bg-purple-100 hover:bg-purple-200 rounded-t-lg transition-all relative flex flex-col justify-end overflow-hidden" style={{ height: `${prodHeight}%` }}>
                            <div className="w-full bg-purple-500 rounded-t-lg transition-all" style={{ height: '100%' }}></div>
                          </div>

                          {/* Total Bar */}
                          <div className="w-full max-w-[12px] bg-slate-200 rounded-t-lg transition-all relative flex flex-col justify-end" style={{ height: `${totalHeight}%` }}>
                            <div className="w-full bg-slate-900 rounded-t-lg" style={{ height: '100%' }}></div>
                          </div>
                        </div>

                        {/* Month Label */}
                        <div className="mt-3 text-center">
                          <span className={`text-[11px] font-extrabold block ${isCurrentMonth ? 'text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60' : 'text-slate-600'}`}>
                            {m.label}
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold block mt-0.5">
                            {formatCurrency(m.totalIncome)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* REVENUE BY CATEGORY DETAILED BREAKDOWN */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Services Breakdown Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                      <Scissors className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-sm">Receita de Serviços</h4>
                      <p className="text-[11px] text-slate-500">Agrupado por categoria e tipo de serviço</p>
                    </div>
                  </div>
                  <span className="text-base font-black text-amber-600">
                    {formatCurrency(currMonthData.servicesTotal)}
                  </span>
                </div>

                {/* Services Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-slate-700">
                    <span>Participação nas Receitas</span>
                    <span>{servicePercent}%</span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${servicePercent}%` }}
                    ></div>
                  </div>
                </div>

                {/* Services List Breakdown */}
                <div className="space-y-2 pt-2">
                  <h5 className="text-[11px] font-extrabold uppercase text-slate-400 tracking-wider">
                    Detalhamento por Serviço ({salonServicesBreakdown.length})
                  </h5>
                  {salonServicesBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">Nenhum serviço realizado neste mês.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {salonServicesBreakdown.map((s, i) => (
                        <div key={i} className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs">
                          <div>
                            <span className="font-bold text-slate-900 block">{s.name}</span>
                            <span className="text-[10px] text-slate-500 font-medium">{s.count} atendimentos</span>
                          </div>
                          <span className="font-extrabold text-slate-900">{formatCurrency(s.totalRevenue)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Products Breakdown Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-sm">Receita de Produtos</h4>
                      <p className="text-[11px] text-slate-500">Vendas de cosméticos e home care</p>
                    </div>
                  </div>
                  <span className="text-base font-black text-purple-600">
                    {formatCurrency(currMonthData.productsTotal)}
                  </span>
                </div>

                {/* Products Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-slate-700">
                    <span>Participação nas Receitas</span>
                    <span>{productPercent}%</span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 rounded-full transition-all duration-500"
                      style={{ width: `${productPercent}%` }}
                    ></div>
                  </div>
                </div>

                {/* Products List Breakdown */}
                <div className="space-y-2 pt-2">
                  <h5 className="text-[11px] font-extrabold uppercase text-slate-400 tracking-wider">
                    Detalhamento por Produto ({salonProductsBreakdown.length})
                  </h5>
                  {salonProductsBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">Nenhum produto vendido neste mês.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {salonProductsBreakdown.map((p, i) => (
                        <div key={i} className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs">
                          <div>
                            <span className="font-bold text-slate-900 block">{p.name}</span>
                            <span className="text-[10px] text-slate-500 font-medium">{p.quantity} unidades vendidas</span>
                          </div>
                          <span className="font-extrabold text-slate-900">{formatCurrency(p.totalRevenue)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: RELATÓRIO GERAL DO SALÃO                                */}
      {/* ------------------------------------------------------------- */}
      {reportTab === 'salon' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Executive Key Metric Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Card 1: Gross Revenue */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">Faturamento Bruto</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl font-black text-slate-900">
                {formatCurrency(totalIncome)}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Serviços: {formatCurrency(serviceIncome)} | Produtos: {formatCurrency(productIncome)}
              </p>
            </div>

            {/* Card 2: Total Expenses */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">Despesas Totais</span>
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <ArrowDownRight className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl font-black text-slate-900">
                {formatCurrency(totalExpense)}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Comissões, fornecedores e taxas
              </p>
            </div>

            {/* Card 3: Net Profit */}
            <div className="bg-amber-50 dark:bg-slate-950 text-slate-900 dark:text-white rounded-3xl p-5 border border-amber-200/80 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">Lucro Líquido</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className={`text-xl font-black ${netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {formatCurrency(netProfit)}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                Sobra real do salão
              </p>
            </div>

            {/* Card 4: Total Commissions */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">Comissões Pagas</span>
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl font-black text-slate-900">
                {formatCurrency(totalCommissionsPaid)}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Repasse à equipe
              </p>
            </div>

            {/* Card 5: Atendimentos & Ticket Médio */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">Atendimentos</span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl font-black text-slate-900">
                {completedCount}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Ticket Médio: {formatCurrency(averageTicket)}
              </p>
            </div>
          </div>

          {/* Detailed Breakdown Grids */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Services Detailed List */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-amber-500" />
                  Serviços Mais Realizados ({salonServicesBreakdown.length})
                </h3>
                <span className="text-xs text-slate-400 font-semibold">Total R$</span>
              </div>

              {salonServicesBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Nenhum serviço concluído neste período.</p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {salonServicesBreakdown.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <p className="text-[10px] text-slate-500 capitalize">{item.count} atendimento(s) realizados</p>
                      </div>
                      <span className="font-extrabold text-slate-900 text-sm">
                        {formatCurrency(item.totalRevenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Products Detailed List */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-purple-500" />
                  Produtos Vendidos no Caixa ({salonProductsBreakdown.length})
                </h3>
                <span className="text-xs text-slate-400 font-semibold">Total R$</span>
              </div>

              {salonProductsBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Nenhum produto vendido neste período.</p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {salonProductsBreakdown.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <p className="text-[10px] text-purple-600 font-semibold">{item.quantity} unidade(s) vendida(s)</p>
                      </div>
                      <span className="font-extrabold text-slate-900 text-sm">
                        {formatCurrency(item.totalRevenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Team Comparison Ranking Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-500" />
                  Desempenho por Profissional no Mês
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Resumo detalhado de serviços, vendas e comissões por profissional</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100 font-bold">
                  <tr>
                    <th className="p-3">Profissional</th>
                    <th className="p-3 text-center">Atendimentos</th>
                    <th className="p-3 text-right">Serviços (R$)</th>
                    <th className="p-3 text-right">Produtos (R$)</th>
                    <th className="p-3 text-right">Comissão ({' % '})</th>
                    <th className="p-3 text-right">Comissão R$</th>
                    <th className="p-3 text-right">Líquido Salão</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamPerformanceList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        Nenhum profissional cadastrado ou sem atendimentos no período.
                      </td>
                    </tr>
                  ) : (
                    teamPerformanceList.map(({ pro, appointmentsCount, servicesRevenue, productsRevenue, totalCommission, netForSalon }) => (
                      <tr key={pro.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <td className="p-3 font-bold text-slate-900 flex items-center gap-2.5">
                          <img
                            src={pro.avatar}
                            alt={pro.name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div>
                            <p className="font-bold text-slate-900">{pro.name}</p>
                            <p className="text-[10px] text-slate-400 font-normal">{pro.role}</p>
                          </div>
                        </td>
                        <td className="p-3 text-center font-bold text-slate-800">{appointmentsCount}</td>
                        <td className="p-3 text-right font-bold text-slate-900">{formatCurrency(servicesRevenue)}</td>
                        <td className="p-3 text-right font-semibold text-purple-600">{formatCurrency(productsRevenue)}</td>
                        <td className="p-3 text-right font-semibold text-slate-500">{pro.commissionRate}%</td>
                        <td className="p-3 text-right font-extrabold text-amber-600">{formatCurrency(totalCommission)}</td>
                        <td className="p-3 text-right font-black text-emerald-600">{formatCurrency(netForSalon)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: RELATÓRIO INDIVIDUAL POR PROFISSIONAL                    */}
      {/* ------------------------------------------------------------- */}
      {reportTab === 'pro' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Professional Selector Header */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600 shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-400 tracking-wider">
                  Selecione o Profissional
                </label>
                <select
                  value={selectedProId}
                  onChange={(e) => setSelectedProId(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-sm font-extrabold text-slate-900 rounded-2xl px-3.5 py-2 mt-0.5 focus:outline-none cursor-pointer"
                >
                  {professionals.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.role}) - Comissão {p.commissionRate}%
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activePro && (
              <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs">
                <img
                  src={activePro.avatar}
                  alt={activePro.name}
                  className="w-10 h-10 rounded-2xl object-cover border border-slate-300"
                />
                <div>
                  <p className="font-black text-slate-900">{activePro.name}</p>
                  <p className="text-[11px] text-slate-500">{activePro.email} • {activePro.phone}</p>
                </div>
              </div>
            )}
          </div>

          {activePro ? (
            <>
              {/* Individual Professional Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                    Atendimentos Concluídos
                  </span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {activeProStats.aptCount}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">No mês selecionado</p>
                </div>

                <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                    Total em Serviços
                  </span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {formatCurrency(activeProStats.servicesTotal)}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Valor bruto cobrado dos clientes</p>
                </div>

                <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                    Vendas de Produtos
                  </span>
                  <div className="text-2xl font-black text-purple-600 mt-1">
                    {formatCurrency(activeProStats.productsTotal)}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Vendidos nos atendimentos</p>
                </div>

                <div className="bg-amber-50 dark:bg-slate-950 text-slate-900 dark:text-white rounded-3xl p-5 border border-amber-200/80 dark:border-slate-800 shadow-sm">
                  <span className="text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-400 tracking-wider block">
                    Comissão Total a Receber
                  </span>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                    {formatCurrency(activeProStats.commissionTotal)}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Taxa de repasse: {activePro.commissionRate}%</p>
                </div>
              </div>

              {/* Detailed Appointments Ledger for this Professional */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Scissors className="w-4 h-4 text-amber-500" />
                      Detalhamento de Atendimentos Realizados ({activeProAptsInMonth.length})
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Lista completa de serviços e vendas geradas por {activePro.name}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100 font-bold">
                      <tr>
                        <th className="p-3">Data / Hora</th>
                        <th className="p-3">Cliente</th>
                        <th className="p-3">Serviço Prestado</th>
                        <th className="p-3 text-right">Valor Serviço</th>
                        <th className="p-3">Produtos Vendidos</th>
                        <th className="p-3 text-right">Comissão R$</th>
                        <th className="p-3 text-center">Pagamento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeProAptsInMonth.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-slate-400">
                            Nenhum atendimento concluído para este profissional no mês selecionado.
                          </td>
                        </tr>
                      ) : (
                        activeProAptsInMonth.map((apt) => {
                          const srvObj = services.find((s) => s.id === apt.serviceId);
                          const commVal = apt.commissionAmount !== undefined ? apt.commissionAmount : (apt.price * activePro.commissionRate) / 100;

                          return (
                            <tr key={apt.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                              <td className="p-3 font-semibold text-slate-900 whitespace-nowrap">
                                {formatDateBR(apt.date)} às {apt.time}
                              </td>
                              <td className="p-3">
                                <p className="font-bold text-slate-900">{apt.clientName}</p>
                                <p className="text-[10px] text-slate-400">{apt.clientPhone}</p>
                              </td>
                              <td className="p-3 font-medium text-slate-800">
                                {srvObj ? srvObj.name : 'Serviço'}
                              </td>
                              <td className="p-3 text-right font-bold text-slate-900">
                                {formatCurrency(apt.price)}
                              </td>
                              <td className="p-3">
                                {apt.itemsPurchased && apt.itemsPurchased.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {apt.itemsPurchased.map((it, idx) => (
                                      <p key={idx} className="text-[11px] font-semibold text-purple-700">
                                        • {it.productName} ({it.quantity}x {formatCurrency(it.unitPrice)})
                                      </p>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">-</span>
                                )}
                              </td>
                              <td className="p-3 text-right font-black text-amber-600 whitespace-nowrap">
                                {formatCurrency(commVal)}
                              </td>
                              <td className="p-3 text-center uppercase font-bold text-[10px] text-slate-600">
                                {apt.paymentMethod || 'PIX'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Products Sold List for Active Pro */}
              {activeProProductsSold.length > 0 && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-purple-500" />
                    Produtos Comercializados por {activePro.name}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeProProductsSold.map((p, idx) => (
                      <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{p.name}</p>
                          <p className="text-[10px] text-purple-600 font-semibold">{p.quantity} unidade(s) sold</p>
                        </div>
                        <span className="font-black text-slate-900">{formatCurrency(p.totalRevenue)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-center text-slate-400 py-10">Nenhum profissional selecionado.</p>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 3: FLUXO DE CAIXA & EXTRATO DE LANÇAMENTOS                 */}
      {/* ------------------------------------------------------------- */}
      {reportTab === 'ledger' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Revenue Breakdown Charts & Payment Method Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Methods Distribution */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-500" />
                Distribuição por Forma de Pagamento
              </h3>

              <div className="space-y-3">
                {[
                  { label: 'PIX', amount: paymentBreakdown.pix, color: 'bg-emerald-500' },
                  { label: 'Cartão de Crédito', amount: paymentBreakdown.credit, color: 'bg-purple-500' },
                  { label: 'Cartão de Débito', amount: paymentBreakdown.debit, color: 'bg-blue-500' },
                  { label: 'Dinheiro', amount: paymentBreakdown.cash, color: 'bg-amber-500' }
                ].map((pm) => {
                  const pct = totalIncome > 0 ? Math.round((pm.amount / totalIncome) * 100) : 0;
                  return (
                    <div key={pm.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-slate-700">
                        <span>{pm.label}</span>
                        <span>
                          {formatCurrency(pm.amount)} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className={`${pm.color} h-full transition-all duration-300`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Revenue Origin: Services vs Products */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-amber-500" />
                Origem da Receita: Serviços vs. Produtos
              </h3>

              <div className="grid grid-cols-2 gap-4 text-center">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <span className="text-xs text-slate-500 font-medium block">Serviços do Salão</span>
                  <span className="text-lg font-black text-slate-900 block mt-1">
                    {formatCurrency(serviceIncome)}
                  </span>
                  <span className="text-[11px] text-emerald-600 font-bold">
                    {totalIncome > 0 ? Math.round((serviceIncome / totalIncome) * 100) : 0}% da receita
                  </span>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <span className="text-xs text-slate-500 font-medium block">Venda de Produtos</span>
                  <span className="text-lg font-black text-slate-900 block mt-1">
                    {formatCurrency(productIncome)}
                  </span>
                  <span className="text-[11px] text-purple-600 font-bold">
                    {totalIncome > 0 ? Math.round((productIncome / totalIncome) * 100) : 0}% da receita
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Financial Ledger Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Extrato Detalhado de Lançamentos ({filteredRecords.length})
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100 font-bold">
                  <tr>
                    <th className="p-4">Data</th>
                    <th className="p-4">Tipo & Categoria</th>
                    <th className="p-4">Descrição</th>
                    <th className="p-4">Pagamento</th>
                    <th className="p-4 text-right">Valor</th>
                    {onDeleteFinancialRecord && <th className="p-4 text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={onDeleteFinancialRecord ? 6 : 5} className="p-8 text-center text-slate-400">
                        Nenhum lançamento registrado neste mês.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r) => {
                      const isIncome = r.type === 'income';

                      return (
                        <tr key={r.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                          <td className="p-4 font-semibold text-slate-900">{formatDateBR(r.date)}</td>
                          <td className="p-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                                isIncome
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {isIncome ? 'Entrada' : 'Saída'} - {r.category}
                            </span>
                          </td>
                          <td className="p-4 font-medium text-slate-800">{r.description}</td>
                          <td className="p-4 font-semibold text-slate-600 uppercase">{r.paymentMethod}</td>
                          <td
                            className={`p-4 text-right font-bold text-sm ${
                              isIncome ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isIncome ? '+' : '-'} {formatCurrency(r.amount)}
                          </td>
                          {onDeleteFinancialRecord && (
                            <td className="p-4 text-right">
                              <button
                                onClick={() => setRecordToDelete(r)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                                title="Excluir Lançamento"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ADD TRANSACTION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Novo Lançamento Financeiro</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType('expense')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    type === 'expense'
                      ? 'bg-rose-500 text-white border-rose-400 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  - Despesa (Saída)
                </button>

                <button
                  type="button"
                  onClick={() => setType('income')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    type === 'income'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  + Receita (Entrada)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FinancialCategory)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                >
                  <option value="aluguel">Aluguel do Imóvel</option>
                  <option value="utilidades">Água, Energia, Internet</option>
                  <option value="fornecedores">Fornecedores / Cosméticos</option>
                  <option value="comissoes">Comissões Profissionais</option>
                  <option value="marketing">Anúncios / Marketing</option>
                  <option value="equipamentos">Equipamentos e Ferramentas</option>
                  <option value="servicos">Receita de Serviços</option>
                  <option value="venda_produtos">Venda de Produtos</option>
                  <option value="outros">Outros</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição do Lançamento *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Conta de luz do mês"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Valor (R$) *
                  </label>
                  <input
                    type="number"
                    min={0.01}
                    step={0.01}
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                >
                  <option value="pix">PIX</option>
                  <option value="credit">Cartão de Crédito</option>
                  <option value="debit">Cartão de Débito</option>
                  <option value="cash">Dinheiro</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
                >
                  Salvar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE FINANCIAL RECORD CONFIRMATION MODAL */}
      {recordToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 animate-fadeIn my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="w-12 h-12 bg-rose-100 rounded-2xl flex items-center justify-center mx-auto text-rose-600">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Excluir Lançamento</h3>
              <p className="text-xs text-slate-600">
                Tem certeza que deseja excluir o lançamento{' '}
                <strong className="text-slate-900">"{recordToDelete.description}"</strong> de{' '}
                <strong className="text-emerald-600 font-extrabold">{formatCurrency(recordToDelete.amount)}</strong>?
                Esta ação é permanente e não poderá ser desfeita.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteFinancialRecord) onDeleteFinancialRecord(recordToDelete.id);
                  setRecordToDelete(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md transition-all"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
