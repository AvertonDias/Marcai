import React, { useState } from 'react';
import { PREDEFINED_ROLES } from '../utils/constants';
import { X } from 'lucide-react';

interface RoleSelectorProps {
  value: string[] | string;
  onChange: (roles: string[]) => void;
  label?: string;
  dark?: boolean;
}

export const RoleSelector: React.FC<RoleSelectorProps> = ({
  value,
  onChange,
  label = 'Função / Especialidade',
  dark = false
}) => {
  const currentRoles = Array.isArray(value)
    ? value
    : value
    ? value.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const [selectedAdd, setSelectedAdd] = useState<string>('');
  const [customRole, setCustomRole] = useState<string>('');
  const [isAddingCustom, setIsAddingCustom] = useState<boolean>(false);

  const handleAddRole = (roleToAdd: string) => {
    const trimmed = roleToAdd.trim();
    if (!trimmed) return;
    if (!currentRoles.includes(trimmed)) {
      onChange([...currentRoles, trimmed]);
    }
    setSelectedAdd('');
    setCustomRole('');
    setIsAddingCustom(false);
  };

  const handleRemoveRole = (roleToRemove: string) => {
    onChange(currentRoles.filter((r) => r !== roleToRemove));
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) return;
    if (val === 'Outro') {
      setIsAddingCustom(true);
      setSelectedAdd('');
    } else {
      handleAddRole(val);
    }
  };

  const inputBgClass = dark
    ? 'bg-slate-950 border-slate-700 text-white focus:border-amber-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500';

  return (
    <div className="space-y-2">
      <label className={`block text-xs font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
        {label} * (Escolha uma ou mais funções)
      </label>

      {/* Selected Roles Pills */}
      <div className="flex flex-wrap gap-1.5 min-h-[38px] p-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50">
        {currentRoles.length === 0 ? (
          <span className="text-xs text-slate-400 italic py-1 px-1">Nenhuma função selecionada. Escolha abaixo.</span>
        ) : (
          currentRoles.map((role) => (
            <span
              key={role}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 shadow-2xs"
            >
              {role}
              <button
                type="button"
                onClick={() => handleRemoveRole(role)}
                className="text-amber-700 dark:text-amber-400 hover:text-red-600 transition-colors cursor-pointer"
                title="Remover"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))
        )}
      </div>

      {/* Selector Dropdown / Menu */}
      {!isAddingCustom ? (
        <div className="flex gap-2">
          <select
            value={selectedAdd}
            onChange={handleSelectChange}
            className={`w-full border rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none ${inputBgClass}`}
          >
            <option value="">+ Adicionar Função / Especialidade...</option>
            {PREDEFINED_ROLES.filter((r) => !currentRoles.includes(r)).map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
            <option value="Outro">Outro (Digitar personalizado...)</option>
          </select>
        </div>
      ) : (
        <div className="flex gap-2 items-center">
          <input
            type="text"
            value={customRole}
            onChange={(e) => setCustomRole(e.target.value)}
            placeholder="Digite nova função ou especialidade..."
            className={`w-full border rounded-xl px-3.5 py-2 text-xs focus:outline-none ${inputBgClass}`}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddRole(customRole);
              }
            }}
          />
          <button
            type="button"
            onClick={() => handleAddRole(customRole)}
            className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            Adicionar
          </button>
          <button
            type="button"
            onClick={() => setIsAddingCustom(false)}
            className="px-3 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition-colors shrink-0 cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
};
