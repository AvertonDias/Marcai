import React from 'react';
import { ProfessionalsView } from '../components/ProfessionalsView';
import { Professional, Service, SalonConfig } from '../types';

interface ProfessionalsPageProps {
  professionals: Professional[];
  services: Service[];
  salonConfig: SalonConfig;
  salonId?: string;
  onAddProfessional: (pro: Professional) => void;
  onUpdateProfessional: (pro: Professional) => void;
  onUpdateSalonConfig: (config: SalonConfig) => void;
  onDeleteProfessional: (proId: string) => void;
}

export const ProfessionalsPage: React.FC<ProfessionalsPageProps> = (props) => {
  return <ProfessionalsView {...props} />;
};
