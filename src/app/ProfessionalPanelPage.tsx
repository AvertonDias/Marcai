import React from 'react';
import { ProfessionalPanel } from '../components/ProfessionalPanel';
import { Professional, Appointment, Service, Client, PaymentMethod, PurchasedProductItem, SalonConfig } from '../types';

interface ProfessionalPanelPageProps {
  professionals: Professional[];
  appointments: Appointment[];
  services: Service[];
  clients?: Client[];
  salonConfig?: SalonConfig;
  salonId?: string;
  onAddProfessional?: (pro: Professional) => void;
  onUpdateProfessional?: (pro: Professional) => void;
  onUpdateService?: (srv: Service) => void;
  onCheckoutAppointment?: (
    appointment: Appointment,
    paymentMethod: PaymentMethod,
    itemsPurchased: PurchasedProductItem[]
  ) => Promise<void>;
  onUpdateAppointment?: (apt: Appointment) => Promise<void>;
  isTeamMember?: boolean;
  teamMemberProId?: string | null;
}

export const ProfessionalPanelPage: React.FC<ProfessionalPanelPageProps> = (props) => {
  return <ProfessionalPanel {...props} />;
};

