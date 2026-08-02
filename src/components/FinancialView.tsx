import React, { useState } from 'react';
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
  FileText
} from 'lucide-react';
import {
  FinancialRecord,
  FinancialCategory,
  PaymentMethod,
  Professional
} from '../types';
import { formatCurrency, formatDateBR } from '../utils/storage';

interface FinancialViewProps {
  financialRecords: FinancialRecord[];
  professionals: Professional[];
  onAddFinancialRecord: (rec: FinancialRecord) => void;
}

export const FinancialView: React.FC<FinancialViewProps> = ({
  financialRecords = [],
  professionals = [],
  onAddFinancialRecord
}) => {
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

  // Filter records by Month & Year
  const filteredRecords = financialRecords.filter((rec) => {
    if (!rec.date) return false;
    const [y, m] = rec.date.split('-').map(Number);
    return y === selectedYear && m === selectedMonth;
  });

  // Aggregations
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

  const completedCount = filteredRecords.filter((r) => r.type === 'income').length;
  const averageTicket = completedCount > 0 ? totalIncome / completedCount : 0;

  // Breakdown by Payment Method
  const paymentBreakdown = {
    pix: filteredRecords.filter((r) => r.paymentMethod === 'pix').reduce((a, c) => a + c.amount, 0),
    credit: filteredRecords.filter((r) => r.paymentMethod === 'credit').reduce((a, c) => a + c.amount, 0),
    debit: filteredRecords.filter((r) => r.paymentMethod === 'debit').reduce((a, c) => a + c.amount, 0),
    cash: filteredRecords.filter((r) => r.paymentMethod === 'cash').reduce((a, c) => a + c.amount, 0)
  };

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
      {/* Header & Month Selector */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-amber-500" />
            Controle Financeiro & Relatórios Mensais
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Demonstrativo do resultado, receitas de serviços e vendas de produtos, fluxo de caixa e comissões
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month / Year Selector */}
          <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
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
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Imprimir Relatório
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <PlusCircle className="w-4 h-4 text-amber-400" />
            Nova Lançamento
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Gross Income */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Faturamento Bruto</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900">
            {formatCurrency(totalIncome)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Serviços ({formatCurrency(serviceIncome)}) + Produtos ({formatCurrency(productIncome)})
          </p>
        </div>

        {/* Card 2: Total Expenses */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Despesas Totais</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900">
            {formatCurrency(totalExpense)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Aluguel, contas, insumos e comissões
          </p>
        </div>

        {/* Card 3: Net Profit */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm bg-gradient-to-br from-slate-900 to-slate-800 text-white">
          <div className="flex items-center justify-between text-slate-300 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Lucro Líquido</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-xl font-bold ${netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatCurrency(netProfit)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Sobra real do salão
          </p>
        </div>

        {/* Card 4: Commissions */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Comissões Pagas</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900">
            {formatCurrency(totalCommissionsPaid)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Repasse à equipe
          </p>
        </div>

        {/* Card 5: Ticket Médio */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ticket Médio</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <BarChart2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900">
            {formatCurrency(averageTicket)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Média por atendimento
          </p>
        </div>
      </div>

      {/* Revenue Breakdown Charts & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods Distribution */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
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
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-amber-500" />
            Origem da Receita: Serviços vs. Produtos
          </h3>

          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium block">Serviços do Salão</span>
              <span className="text-lg font-extrabold text-slate-900 block mt-1">
                {formatCurrency(serviceIncome)}
              </span>
              <span className="text-[11px] text-emerald-600 font-bold">
                {totalIncome > 0 ? Math.round((serviceIncome / totalIncome) * 100) : 0}% da receita
              </span>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <span className="text-xs text-slate-500 font-medium block">Venda de Produtos</span>
              <span className="text-lg font-extrabold text-slate-900 block mt-1">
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
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Extrato Detalhado de Lançamentos ({filteredRecords.length})
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="p-4">Data</th>
                <th className="p-4">Tipo & Categoria</th>
                <th className="p-4">Descrição</th>
                <th className="p-4">Pagamento</th>
                <th className="p-4 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    Nenhum lançamento registrado neste mês.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => {
                  const isIncome = r.type === 'income';

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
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
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD TRANSACTION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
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
    </div>
  );
};
