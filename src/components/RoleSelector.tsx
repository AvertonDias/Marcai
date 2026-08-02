import React, { useState, useEffect } from 'react';
import { PREDEFINED_ROLES } from '../utils/constants';

interface RoleSelectorProps {
  value: string;
  onChange: (role: string) => void;
  label?: string;
  dark?: boolean;
}

export const RoleSelector: React.FC<RoleSelectorProps> = ({
  value,
  onChange,
  label = 'Especialidade / Cargo',
  dark = false
}) => {
  const isPredefined = PREDEFINED_ROLES.includes(value);
  const [selectedOption, setSelectedOption] = useState<string>(
    isPredefined ? value : value ? 'Outro' : ''
  );
  const [customRole, setCustomRole] = useState<string>(isPredefined ? '' : value);

  useEffect(() => {
    if (PREDEFINED_ROLES.includes(value)) {
      setSelectedOption(value);
    } else if (value) {
      setSelectedOption('Outro');
      setCustomRole(value);
    } else {
      setSelectedOption('');
      setCustomRole('');
    }
  }, [value]);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedOption(val);
    if (val === 'Outro') {
      onChange(customRole);
    } else {
      onChange(val);
    }
  };

  const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomRole(val);
    onChange(val);
  };

  const inputBgClass = dark
    ? 'bg-slate-950 border-slate-700 text-white focus:border-amber-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500';

  return (
    <div className="space-y-2">
      <label className={`block text-xs font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
        {label} *
      </label>
      
      <select
        value={selectedOption}
        onChange={handleSelectChange}
        className={`w-full border rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none ${inputBgClass}`}
      >
        <option value="">-- Selecione a Especialidade / Cargo --</option>
        {PREDEFINED_ROLES.map((role) => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
        <option value="Outro">Outro (Digitar Cargo Personalizado...)</option>
      </select>

      {selectedOption === 'Outro' && (
        <input
          type="text"
          value={customRole}
          onChange={handleCustomChange}
          placeholder="Digite o cargo ou especialidade..."
          className={`w-full border rounded-xl px-3.5 py-2 text-xs focus:outline-none mt-1.5 ${inputBgClass}`}
        />
      )}
    </div>
  );
};
