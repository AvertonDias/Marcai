import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { UserCheck, Search, Phone, Mail, PlusCircle, MessageCircle, Calendar, Pencil, Edit3, Trash2 } from 'lucide-react';
import { Client, SalonConfig, Promotion, Appointment } from '../types';
import { formatCurrency, formatDateBR, formatWhatsAppNumber } from '../utils/storage';
import { formatPhone } from '../utils/phoneMask';
import { LoyaltyCard } from './LoyaltyCard';

interface ClientsViewProps {
  clients: Client[];
  salonConfig?: SalonConfig;
  onAddClient: (client: Client) => void;
  onUpdateClient?: (client: Client) => void;
  onDeleteClient?: (clientId: string) => void;
  appointments?: Appointment[];
  promotions?: Promotion[];
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients = [],
  salonConfig,
  onAddClient,
  onUpdateClient,
  onDeleteClient,
  appointments = [],
  promotions = []
}) => {
  const { isDark } = useTheme();
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);

  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const filteredClients = clients.filter((c) => {
    return (
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm)
    );
  });

  const handleOpenAddModal = () => {
    setEditingClient(null);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (client: Client) => {
    setEditingClient(client);
    setName(client.name);
    setPhone(client.phone);
    setEmail(client.email || '');
    setNotes(client.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) return;

    if (editingClient) {
      const updatedCli: Client = {
        ...editingClient,
        name,
        phone,
        email,
        notes
      };
      if (onUpdateClient) {
        onUpdateClient(updatedCli);
      }
    } else {
      const newCli: Client = {
        id: 'cli-' + Date.now(),
        name,
        phone,
        email,
        notes,
        totalVisits: 0,
        totalSpent: 0,
        createdAt: new Date().toISOString().split('T')[0]
      };
      onAddClient(newCli);
    }

    setIsModalOpen(false);
    setEditingClient(null);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
  };

  const getWhatsAppLink = (cliPhone: string, cliName: string) => {
    const formattedPhone = formatWhatsAppNumber(cliPhone);
    const msg = `Olá, ${cliName}! Tudo bem? Passando para te convidar para agendar seu próximo horário conosco no ${salonConfig?.name || 'nosso Salão'}!`;
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-amber-500" />
            Gestão de Clientes (CRM)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Histórico de visitas, preferências pessoais e contato direto via WhatsApp
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
        >
          <PlusCircle className="w-4 h-4 text-amber-400" />
          Novo Cliente
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar cliente..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Client List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredClients.map((client) => (
          <div
            key={client.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 hover:shadow-md transition-shadow"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-slate-900 text-base break-words">{client.name}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 whitespace-nowrap">
                  <Phone className="w-3.5 h-3.5 text-amber-500" />
                  {client.phone}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => handleOpenEditModal(client)}
                  className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs px-2.5 py-1.5 rounded-xl border border-amber-200/80 transition-colors"
                  title="Editar Cliente"
                >
                  <Pencil className="w-3.5 h-3.5 text-amber-600" />
                  Editar
                </button>
                <a
                  href={getWhatsAppLink(client.phone, client.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs px-3 py-1.5 rounded-xl border border-emerald-200 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                {onDeleteClient && (
                  <button
                    onClick={() => setClientToDelete(client)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                    title="Excluir Cliente"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {client.notes && (
              <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 italic">
                "{client.notes}"
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Total Visitas</span>
                <span className="font-bold text-slate-900">{client.totalVisits} atendimentos</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Total Investido</span>
                <span className="font-bold text-emerald-600">{formatCurrency(client.totalSpent)}</span>
              </div>
            </div>

            {/* Fidelity Card Visual */}
            <div className="pt-2">
              <LoyaltyCard
                clientName={client.name}
                clientPhone={client.phone}
                totalVisits={Math.max(client.totalVisits, appointments.filter(
                  (apt) =>
                    apt.status === 'completed' &&
                    (apt.clientPhone || '').replace(/\D/g, '') === (client.phone || '').replace(/\D/g, '')
                ).length)}
                loyaltyPromotion={promotions.find((p) => p.active && p.type === 'loyalty')}
                theme={isDark ? 'dark' : 'light'}
              />
            </div>
          </div>
        ))}
      </div>

      {/* ADD / EDIT CLIENT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-amber-500" />
                {editingClient ? 'Editar Cliente' : 'Novo Cliente'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria das Dores"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  placeholder="Ex: (11) 98888-7777"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações / Preferências
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Prefere corte degradê alto, toma café expresso..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
                />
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
                  Salvar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CLIENT CONFIRMATION MODAL */}
      {clientToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 animate-fadeIn my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="w-12 h-12 bg-rose-100 rounded-2xl flex items-center justify-center mx-auto text-rose-600">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Excluir Cliente</h3>
              <p className="text-xs text-slate-600">
                Tem certeza que deseja excluir o(a) cliente{' '}
                <strong className="text-slate-900">"{clientToDelete.name}"</strong>?
                Esta ação é permanente e não poderá ser desfeita.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setClientToDelete(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteClient) onDeleteClient(clientToDelete.id);
                  setClientToDelete(null);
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
