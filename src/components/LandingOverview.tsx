import React from 'react';
import {
  Calendar,
  DollarSign,
  Users,
  Package,
  QrCode,
  ShieldCheck,
  Zap,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  PhoneCall,
  Clock,
  ExternalLink,
  UserCheck
} from 'lucide-react';

interface LandingOverviewProps {
  onStartDemo: () => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
}

export const LandingOverview: React.FC<LandingOverviewProps> = ({
  onStartDemo,
  onOpenAuth
}) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Top Banner Navigation */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 shadow-md font-black">
              <img src="/icon-192.png" alt="Marcaí" className="w-full h-full object-cover rounded-2xl" />
            </div>
            <div>
              <span className="text-lg font-black tracking-tight text-white">Marcaí</span>
              <span className="ml-2 text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full">
                SaaS Gestão
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onStartDemo}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold border border-slate-700 transition-all flex items-center gap-1.5"
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="hidden xs:inline">Testar</span> Modo Demo
            </button>
            <button
              onClick={() => onOpenAuth('login')}
              className="px-3.5 py-2 rounded-xl text-slate-300 hover:text-white text-xs sm:text-sm font-semibold transition-all"
            >
              Entrar
            </button>
            <button
              onClick={() => onOpenAuth('signup')}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-all flex items-center gap-1.5"
            >
              Cadastrar Salão
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-12 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold mb-6">
          <Sparkles className="w-4 h-4" />
          <span>Sistema Completo para Salões, Barbearias & Clínicas de Estética</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight max-w-4xl mx-auto">
          Gestão Profissional & Agendamento Online sem Complicações
        </h1>

        <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
          Sua agenda lotada, financeiro sob controle, cálculo automatizado de comissões por profissional e com o seu próprio link público de agendamentos via WhatsApp.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={() => onOpenAuth('signup')}
            className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition-all shadow-lg hover:shadow-amber-500/25 flex items-center justify-center gap-2"
          >
            Criar Conta do Meu Salão
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            onClick={onStartDemo}
            className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-base transition-all border border-slate-700 flex items-center justify-center gap-2"
          >
            <Zap className="w-5 h-5 text-amber-400" />
            Explorar no Modo Demonstração
          </button>
        </div>

        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 text-left max-w-4xl mx-auto pt-8 border-t border-slate-800/80">
          <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
            <p className="text-2xl font-black text-amber-400">24h / 7 dias</p>
            <p className="text-xs text-slate-400 mt-1">Agendamento online sem interrupção</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
            <p className="text-2xl font-black text-emerald-400">Fácil de Usar</p>
            <p className="text-xs text-slate-400 mt-1">Interface intuitiva e moderna</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
            <p className="text-2xl font-black text-blue-400">Comissões</p>
            <p className="text-xs text-slate-400 mt-1">Cálculo automático por profissional</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
            <p className="text-2xl font-black text-purple-400">PDV & Estoque</p>
            <p className="text-xs text-slate-400 mt-1">Venda de produtos e alertas de reposição</p>
          </div>
        </div>
      </section>

      {/* Modules & Capabilities Detail Section */}
      <section className="py-16 bg-slate-900/60 border-y border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Tudo o que seu estabelecimento precisa em um só lugar
            </h2>
            <p className="text-sm sm:text-base text-slate-400 mt-3">
              Conheça os módulos integrados que facilitam o seu dia a dia e impulsionam seus faturamentos.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all group">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">1. Agenda Interativa & Atendimentos</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Visualização diária e semanal por profissional. Controle completo dos status: Agendado, Confirmado, Em Atendimento, Concluído ou Cancelado.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all group">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">2. Link Público & QR Code do Salão</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Página própria de agendamentos para enviar no WhatsApp ou Instagram. O cliente escolhe o profissional, serviço e horário sem burocracia.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all group">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <DollarSign className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">3. Financeiro & Fluxo de Caixa</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Acompanhamento em tempo real de receitas, despesas, faturamento por Pix/Cartão/Dinheiro e relatórios de lucratividade.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all group">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">4. Equipe & Comissões</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Cadastre barbeiros, cabeleireiras e esteticistas com horários flexíveis e porcentagem personalizada de comissão repassada.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all group">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Package className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">5. Estoque & Venda Direta (PDV)</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Controle o estoque de shampoos, pomadas e insumos. Venda produtos junto do serviço ou no balcão com baixa automática.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all group">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">6. Convite de Profissionais</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Gere um link exclusivo nas Configurações para convidar os profissionais da sua equipe para acessar a própria agenda e relatórios.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Step by Step Flow Explanation */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-2xl sm:text-3xl font-bold text-white mb-10">
          Como funciona o cadastro e início rápido
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 relative">
            <span className="w-8 h-8 rounded-full bg-amber-500 text-slate-950 font-black flex items-center justify-center text-sm mb-4">
              1
            </span>
            <h4 className="text-base font-bold text-white mb-2">Crie sua Conta</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Informe seu e-mail ou utilize o login rápido com Google. Seu salão recebe um identificador único e totalmente isolado.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 relative">
            <span className="w-8 h-8 rounded-full bg-amber-500 text-slate-950 font-black flex items-center justify-center text-sm mb-4">
              2
            </span>
            <h4 className="text-base font-bold text-white mb-2">Configure o Salão & Serviços</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Complete nosso assistente de inicialização de 3 passos: nome do salão, WhatsApp, seus primeiros serviços e perfil profissional.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 relative">
            <span className="w-8 h-8 rounded-full bg-amber-500 text-slate-950 font-black flex items-center justify-center text-sm mb-4">
              3
            </span>
            <h4 className="text-base font-bold text-white mb-2">Compartilhe o Link com Clientes</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Envie o link público para seus clientes e divulgue o QR Code no seu estabelecimento. Receba agendamentos no automático!
            </p>
          </div>
        </div>

        <div className="mt-12 p-8 rounded-3xl bg-gradient-to-r from-amber-500/20 via-slate-900 to-amber-500/20 border border-amber-500/30 text-center max-w-3xl mx-auto">
          <h3 className="text-xl sm:text-2xl font-black text-white mb-2">
            Pronto para transformar a gestão do seu salão?
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 mb-6">
            Leva menos de 1 minuto para configurar. Você também pode testar gratuitamente no modo demonstração.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => onOpenAuth('signup')}
              className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md"
            >
              Começar Agora Gratuitamente
            </button>
            <button
              onClick={onStartDemo}
              className="px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition-all border border-slate-700"
            >
              Acessar Modo Demonstração
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 text-center text-xs text-slate-500">
        <p>© {new Date().getFullYear()} Marcaí SaaS - Gestão Inteligente para Salões e Estética.</p>
      </footer>
    </div>
  );
};
