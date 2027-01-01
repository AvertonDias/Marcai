import React, { useState } from 'react';
import {
  Scissors,
  PlusCircle,
  Clock,
  DollarSign,
  Edit,
  Trash2,
  CheckCircle,
  Users
} from 'lucide-react';
import { Service, ServiceCategory, Professional } from '../types';
import { formatCurrency } from '../utils/storage';

interface ServicesViewProps {
  services: Service[];
  professionals: Professional[];
  onAddService: (srv: Service) => void;
  onUpdateService: (srv: Service) => void;
  onDeleteService?: (srvId: string) => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  services = [],
  professionals = [],
  onAddService,
  onUpdateService,
  onDeleteService
}) => {
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<Service | null>(null);

  // Form State
  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<ServiceCategory>('cabelo');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [price, setPrice] = useState<number>(50);
  const [description, setDescription] = useState<string>('');
  const [selectedProIds, setSelectedProIds] = useState<string[]>([]);

  const openNewModal = () => {
    setEditingService(null);
    setName('');
    setCategory('cabelo');
    setDurationMinutes(30);
    setPrice(50);
    setDescription('');
    setSelectedProIds(professionals.map((p) => p.id));
    setIsModalOpen(true);
  };

  const openEditModal = (srv: Service) => {
    setEditingService(srv);
    setName(srv.name);
    setCategory(srv.category);
    setDurationMinutes(srv.durationMinutes);
    setPrice(srv.price);
    setDescription(srv.description);
    setSelectedProIds(srv.professionalIds);
    setIsModalOpen(true);
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || price <= 0) return;

    if (editingService) {
      onUpdateService({
        ...editingService,
        name,
        category,
        durationMinutes,
        price,
        description,
        professionalIds: selectedProIds
      });
    } else {
      const newSrv: Service = {
        id: 'srv-' + Date.now(),
        name,
        category,
        durationMinutes,
        price,
        description,
        professionalIds: selectedProIds,
        active: true
      };
      onAddService(newSrv);
    }

    setIsModalOpen(false);
  };

  const filteredServices = services.filter((s) => {
    if (selectedCategoryFilter !== 'todos' && s.category !== selectedCategoryFilter) return false;
    return true;
  });

  const toggleProSelection = (proId: string) => {
    if (selectedProIds.includes(proId)) {
      setSelectedProIds(selectedProIds.filter((id) => id !== proId));
    } else {
      setSelectedProIds([...selectedProIds, proId]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Scissors className="w-5 h-5 text-amber-500" />
            Serviços & Catálogo
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure o catálogo de procedimentos oferecidos no salão, preços e tempos de execução
          </p>
        </div>

        <button
          onClick={openNewModal}
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
        >
          <PlusCircle className="w-4 h-4" />
          Novo Serviço
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'todos', label: 'Todos os Serviços' },
          { id: 'cabelo', label: 'Cabelo' },
          { id: 'barba', label: 'Barba' },
          { id: 'unhas', label: 'Unhas / Manicure' },
          { id: 'estetica', label: 'Estética' },
          { id: 'sobrancelha', label: 'Sobrancelha' }
        ].map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategoryFilter(cat.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              selectedCategoryFilter === cat.id
                ? 'bg-slate-900 text-amber-400 shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredServices.map((srv) => (
          <div
            key={srv.id}
            className={`bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all space-y-3 flex flex-col justify-between ${
              srv.active ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-md">
                  {srv.category}
                </span>
                <span className="text-lg font-extrabold text-amber-600">
                  {formatCurrency(srv.price)}
                </span>
              </div>

              <h3 className="font-bold text-slate-900 text-base">{srv.name}</h3>
              <p className="text-xs text-slate-500 line-clamp-2">{srv.description}</p>

              <div className="flex items-center gap-3 pt-2 text-xs text-slate-600 font-medium">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  {srv.durationMinutes} minutos
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-1 text-[11px] text-slate-400">
                <Users className="w-3.5 h-3.5" />
                <span>{srv.professionalIds.length} profissional(is)</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => openEditModal(srv)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Editar"
                >
                  <Edit className="w-4 h-4" />
                </button>

                {onDeleteService && (
                  <button
                    onClick={() => setServiceToDelete(srv)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                    title="Excluir Serviço"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={() => onUpdateService({ ...srv, active: !srv.active })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    srv.active
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {srv.active ? 'Ativo' : 'Inativo'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ADD / EDIT SERVICE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {editingService ? 'Editar Serviço' : 'Novo Serviço'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveService} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome do Serviço *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Corte Degradê + Lavagem"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoria *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                  >
                    <option value="cabelo">Cabelo</option>
                    <option value="barba">Barba</option>
                    <option value="unhas">Unhas</option>
                    <option value="estetica">Estética</option>
                    <option value="sobrancelha">Sobrancelha</option>
                    <option value="outros">Outros</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Duração (minutos) *
                  </label>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço (R$) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição Detalhada
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva o procedimento e o que inclui..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Profissionais Habilitados para Executar:
                </label>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {professionals.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs cursor-pointer hover:bg-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={selectedProIds.includes(p.id)}
                        onChange={() => toggleProSelection(p.id)}
                        className="rounded text-amber-500 focus:ring-amber-400"
                      />
                      <span className="font-semibold text-slate-800">{p.name}</span>
                      <span className="text-[11px] text-slate-500">({p.role})</span>
                    </label>
                  ))}
                </div>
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
                  Salvar Serviço
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE SERVICE CONFIRMATION MODAL */}
      {serviceToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 animate-fadeIn my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="w-12 h-12 bg-rose-100 rounded-2xl flex items-center justify-center mx-auto text-rose-600">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Excluir Serviço</h3>
              <p className="text-xs text-slate-600">
                Tem certeza que deseja excluir o serviço{' '}
                <strong className="text-slate-900">"{serviceToDelete.name}"</strong>?
                Esta ação é permanente e não poderá ser desfeita.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setServiceToDelete(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteService) onDeleteService(serviceToDelete.id);
                  setServiceToDelete(null);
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
