import React, { useState } from 'react';
import {
  Scissors,
  Building2,
  User,
  Clock,
  Sparkles,
  CheckCircle2,
  Plus,
  Trash2,
  DollarSign,
  ArrowRight,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';
import { SalonConfig, Professional, Service, ServiceCategory, DailySchedule } from '../types';
import { formatPhone } from '../utils/phoneMask';
import { RoleSelector } from './RoleSelector';
import { WorkScheduleSelector } from './WorkScheduleSelector';
import { WorkTypeCommissionSelector } from './WorkTypeCommissionSelector';

interface OnboardingWizardProps {
  initialConfig: SalonConfig;
  onComplete: (
    config: SalonConfig,
    firstPro: Professional,
    initialServices: Service[]
  ) => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialConfig,
  onComplete
}) => {
  const [step, setStep] = useState<number>(1);
  const [touchedStep1, setTouchedStep1] = useState(false);
  const [touchedStep2, setTouchedStep2] = useState(false);
  const [touchedStep3, setTouchedStep3] = useState(false);

  // Step 1: Salon Info
  const [salonName, setSalonName] = useState<string>(initialConfig.name || '');
  const [slogan, setSlogan] = useState<string>(initialConfig.slogan || '');
  const [phone, setPhone] = useState<string>(initialConfig.phone || '');
  const [whatsapp, setWhatsapp] = useState<string>(initialConfig.whatsapp || '');
  const [address, setAddress] = useState<string>(initialConfig.address || '');
  const [pixKey, setPixKey] = useState<string>(initialConfig.pixKey || '');

  // Step 2: Professional Info
  const [proName, setProName] = useState<string>('');
  const [proRole, setProRole] = useState<string[]>([]);
  const [proPhone, setProPhone] = useState<string>('');
  const [workType, setWorkType] = useState<'solo' | 'team'>('solo');
  const [proCommission, setProCommission] = useState<number>(0);
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [workStart, setWorkStart] = useState<string>('08:00');
  const [workEnd, setWorkEnd] = useState<string>('19:00');
  const [breakStart, setBreakStart] = useState<string>('12:00');
  const [breakEnd, setBreakEnd] = useState<string>('13:00');
  const [hasBreak, setHasBreak] = useState<boolean>(true);
  const [dailySchedules, setDailySchedules] = useState<Record<number, DailySchedule>>({});

  // Step 3: Custom Services created from scratch
  const [servicesList, setServicesList] = useState<
    Omit<Service, 'id' | 'professionalIds'>[]
  >([]);

  const [newSrvName, setNewSrvName] = useState<string>('');
  const [newSrvCategory, setNewSrvCategory] = useState<ServiceCategory>('cabelo');
  const [newSrvPrice, setNewSrvPrice] = useState<number | ''>('');
  const [newSrvDuration, setNewSrvDuration] = useState<number | ''>('');
  const [newSrvDesc, setNewSrvDesc] = useState<string>('');
  const [touchedAddService, setTouchedAddService] = useState<boolean>(false);

  const handleAddCustomService = (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedAddService(true);
    if (!newSrvName.trim() || newSrvPrice === '' || newSrvDuration === '') {
      return;
    }
    setServicesList([
      ...servicesList,
      {
        name: newSrvName.trim(),
        category: newSrvCategory,
        price: typeof newSrvPrice === 'number' ? newSrvPrice : 0,
        durationMinutes: typeof newSrvDuration === 'number' ? newSrvDuration : 30,
        description: newSrvDesc.trim(),
        active: true
      }
    ]);
    setNewSrvName('');
    setNewSrvPrice('');
    setNewSrvDuration('');
    setNewSrvDesc('');
    setTouchedAddService(false);
  };

  const removeService = (index: number) => {
    setServicesList(servicesList.filter((_, i) => i !== index));
  };

  const handleFinish = () => {
    setTouchedStep3(true);
    if (servicesList.length === 0) {
      return;
    }

    // 1. Build Config
    const updatedConfig: SalonConfig = {
      ...initialConfig,
      name: salonName.trim() || 'Meu Salão',
      slogan: slogan.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      address: address.trim(),
      pixKey: pixKey.trim(),
      allowMultiPro: workType === 'team',
      allowProInvites: true
    };

    // 2. Build First Professional
    const proId = 'pro-' + Date.now();
    const roleStr = proRole.join(', ') || 'Profissional do Salão';
    const firstProfessional: Professional = {
      id: proId,
      name: proName.trim() || 'Profissional',
      role: roleStr,
      roles: proRole,
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
      email: '',
      phone: proPhone.trim() || phone.trim(),
      bio: 'Profissional cadastrado no salão.',
      commissionRate: workType === 'solo' ? 0 : proCommission,
      workingDays,
      workStart,
      workEnd,
      breakStart: hasBreak ? breakStart : '',
      breakEnd: hasBreak ? breakEnd : '',
      dailySchedules,
      serviceIds: [],
      active: true
    };

    // 3. Build Services list linked to this professional
    const finalServices: Service[] = servicesList
      .filter((s) => s.active)
      .map((s, idx) => ({
        ...s,
        id: 'srv-' + (Date.now() + idx),
        professionalIds: [proId]
      }));

    firstProfessional.serviceIds = finalServices.map((s) => s.id);

    onComplete(updatedConfig, firstProfessional, finalServices);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Header Progress */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold">
            <Sparkles className="w-4 h-4" />
            <span>Configuração Inicial do Seu Salão</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white">
            {step === 1 && '1. Dados do Salão & Estabelecimento'}
            {step === 2 && '2. Seu Perfil de Profissional'}
            {step === 3 && '3. Serviços Oferecidos'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Passo {step} de 3 — leva apenas 1 minuto para deixar tudo pronto!
          </p>

          {/* Progress Bar */}
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-4">
            <div
              className="bg-amber-500 h-full transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* STEP 1: SALON INFO */}
        {step === 1 && (
          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Nome do Estabelecimento *
              </label>
              <input
                type="text"
                name="organization"
                autoComplete="organization"
                required
                value={salonName}
                onChange={(e) => setSalonName(e.target.value)}
                placeholder="Ex: Studio Bella Vita ou Barbearia Vanguarda"
                className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none ${
                  touchedStep1 && !salonName.trim()
                    ? 'border-rose-500 bg-rose-950/20 ring-2 ring-rose-500/30'
                    : 'border-slate-700 focus:border-amber-500'
                }`}
              />
              {touchedStep1 && !salonName.trim() && (
                <p className="text-xs text-rose-400 mt-1 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> O nome do estabelecimento é obrigatório.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Slogan / Descrição Curta
              </label>
              <input
                type="text"
                name="slogan"
                autoComplete="off"
                value={slogan}
                onChange={(e) => setSlogan(e.target.value)}
                placeholder="Ex: Especialistas em Cabelo, Barba e Estética"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Telefone Principal
                </label>
                <input
                  type="tel"
                  name="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  placeholder="(11) 99999-8888"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  WhatsApp (para Agendamentos)
                </label>
                <input
                  type="tel"
                  name="whatsapp"
                  autoComplete="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(formatPhone(e.target.value))}
                  placeholder="(11) 99999-8888"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Endereço Completo
              </label>
              <input
                type="text"
                name="street-address"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Rua das Flores, 123 - Centro"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Chave Pix (Opcional - para recebimento direto)
              </label>
              <input
                type="text"
                name="pixKey"
                autoComplete="off"
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder="Chave CPF/CNPJ/E-mail/Aleatória"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {touchedStep1 && !salonName.trim() && (
              <div className="p-3 bg-rose-950/30 border border-rose-500/50 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Por favor, preencha o campo obrigatório: <strong>Nome do Estabelecimento</strong> para continuar.</span>
              </div>
            )}

            <button
              onClick={() => {
                setTouchedStep1(true);
                if (!salonName.trim()) {
                  return;
                }
                setStep(2);
              }}
              className="w-full mt-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              Avançar para Passo 2 (Perfil Profissional)
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 2: PROFESSIONAL INFO */}
        {step === 2 && (
          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Seu Nome Profissional *
              </label>
              <input
                type="text"
                name="name"
                autoComplete="name"
                required
                value={proName}
                onChange={(e) => setProName(e.target.value)}
                placeholder="Ex: Carla Silva ou Roberto Barbeiro"
                className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none ${
                  touchedStep2 && !proName.trim()
                    ? 'border-rose-500 bg-rose-950/20 ring-2 ring-rose-500/30'
                    : 'border-slate-700 focus:border-amber-500'
                }`}
              />
              {touchedStep2 && !proName.trim() && (
                <p className="text-xs text-rose-400 mt-1 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> O nome do profissional é obrigatório.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Telefone / WhatsApp Profissional
              </label>
              <input
                type="text"
                value={proPhone}
                onChange={(e) => setProPhone(formatPhone(e.target.value))}
                placeholder="(11) 99999-8888"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <WorkTypeCommissionSelector
              workType={workType}
              onChangeWorkType={setWorkType}
              commissionRate={proCommission}
              onChangeCommissionRate={setProCommission}
              dark
            />

            <RoleSelector
              value={proRole}
              onChange={setProRole}
              label="Especialidade / Cargo do Profissional"
              dark
            />

            <WorkScheduleSelector
              workingDays={workingDays}
              onChangeWorkingDays={setWorkingDays}
              workStart={workStart}
              onChangeWorkStart={setWorkStart}
              workEnd={workEnd}
              onChangeWorkEnd={setWorkEnd}
              breakStart={breakStart}
              onChangeBreakStart={setBreakStart}
              breakEnd={breakEnd}
              onChangeBreakEnd={setBreakEnd}
              hasBreak={hasBreak}
              onToggleHasBreak={setHasBreak}
              dailySchedules={dailySchedules}
              onChangeDailySchedules={setDailySchedules}
              dark
            />

            {touchedStep2 && !proName.trim() && (
              <div className="p-3 bg-rose-950/30 border border-rose-500/50 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Por favor, preencha o campo obrigatório: <strong>Seu Nome Profissional</strong> para continuar.</span>
              </div>
            )}

            <div className="flex gap-3 pt-3">
              <button
                onClick={() => setStep(1)}
                className="w-1/3 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar
              </button>
              <button
                onClick={() => {
                  setTouchedStep2(true);
                  if (!proName.trim()) {
                    return;
                  }
                  setStep(3);
                }}
                className="w-2/3 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                Avançar para Passo 3 (Serviços)
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: SERVICES */}
        {step === 3 && (
          <div className="space-y-5 pt-2">
            <div>
              <p className="text-xs font-bold text-white mb-1">
                3. Cadastro de Serviços do Salão *
              </p>
              <p className="text-xs text-slate-400">
                Cadastre pelo menos 1 serviço prestado pelo seu salão para continuar.
              </p>
            </div>

            {/* Quick Add Custom Service Form */}
            <form
              onSubmit={handleAddCustomService}
              className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3"
            >
              <p className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Cadastrar Novo Serviço
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Nome do Serviço *</label>
                  <input
                    type="text"
                    placeholder="Ex: Corte de Cabelo, Barba, Unhas Gel"
                    value={newSrvName}
                    onChange={(e) => setNewSrvName(e.target.value)}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-white focus:outline-none ${
                      touchedAddService && !newSrvName.trim()
                        ? 'border-rose-500 bg-rose-950/25 ring-1 ring-rose-500'
                        : 'border-slate-700 focus:border-amber-500'
                    }`}
                  />
                  {touchedAddService && !newSrvName.trim() && (
                    <p className="text-[10px] text-rose-400 mt-0.5">Informe o nome</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Categoria</label>
                  <select
                    value={newSrvCategory}
                    onChange={(e) => setNewSrvCategory(e.target.value as ServiceCategory)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="cabelo">Cabelo</option>
                    <option value="barba">Barba</option>
                    <option value="unhas">Unhas</option>
                    <option value="estetica">Estética</option>
                    <option value="sobrancelha">Sobrancelha</option>
                    <option value="outros">Outros</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Preço (R$) *</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0.00"
                    value={newSrvPrice}
                    onChange={(e) => setNewSrvPrice(e.target.value ? Number(e.target.value) : '')}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-white focus:outline-none ${
                      touchedAddService && newSrvPrice === ''
                        ? 'border-rose-500 bg-rose-950/25 ring-1 ring-rose-500'
                        : 'border-slate-700 focus:border-amber-500'
                    }`}
                  />
                  {touchedAddService && newSrvPrice === '' && (
                    <p className="text-[10px] text-rose-400 mt-0.5">Informe o preço</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Duração (Minutos) *</label>
                  <input
                    type="number"
                    min={5}
                    placeholder="30"
                    value={newSrvDuration}
                    onChange={(e) => setNewSrvDuration(e.target.value ? Number(e.target.value) : '')}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-white focus:outline-none ${
                      touchedAddService && newSrvDuration === ''
                        ? 'border-rose-500 bg-rose-950/25 ring-1 ring-rose-500'
                        : 'border-slate-700 focus:border-amber-500'
                    }`}
                  />
                  {touchedAddService && newSrvDuration === '' && (
                    <p className="text-[10px] text-rose-400 mt-0.5">Informe a duração</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 font-bold text-xs py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar Este Serviço à Lista
              </button>
            </form>

            {/* Added Services List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 block">
                  Serviços Adicionados ({servicesList.length}): *
                </span>
                {touchedStep3 && servicesList.length === 0 && (
                  <span className="text-xs text-rose-400 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Adicione ao menos 1 serviço
                  </span>
                )}
              </div>

              {servicesList.length === 0 ? (
                <div className={`p-4 bg-slate-950/40 border rounded-xl text-center text-xs text-slate-500 ${
                  touchedStep3 ? 'border-rose-500/80 bg-rose-950/10 text-rose-300' : 'border-slate-800'
                }`}>
                  Nenhum serviço cadastrado ainda. Preencha o formulário acima e clique em "Adicionar Este Serviço à Lista".
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {servicesList.map((srv, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{srv.name}</p>
                        <p className="text-[11px] text-slate-400">
                          R$ {(typeof srv.price === 'number' ? srv.price : 0).toFixed(2)} • {srv.durationMinutes} min • {srv.category}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeService(idx)}
                        className="text-slate-500 hover:text-rose-400 p-1 transition-colors cursor-pointer"
                        title="Remover serviço"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {touchedStep3 && servicesList.length === 0 && (
              <div className="p-3 bg-rose-950/30 border border-rose-500/50 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Por favor, cadastre e adicione <strong>pelo menos 1 serviço</strong> à lista para concluir o cadastro.</span>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="w-2/3 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-sm transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                Concluir & Abrir Painel do Salão!
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
