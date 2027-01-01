import React from 'react';
import { DashboardView } from '../components/DashboardView';
import { Appointment, FinancialRecord, Service, Professional, Product, Client } from '../types';

interface DashboardPageProps {
  appointments: Appointment[];
  financialRecords: FinancialRecord[];
  services: Service[];
  professionals: Professional[];
  products: Product[];
  clients: Client[];
  salonConfig: any;
  salonId?: string;
  onNavigateTab: (tab: string) => void;
  onUpdateAppointment: (apt: Appointment) => Promise<void>;
  onOpenNewAppointment: () => void;
  onOpenQuickSale: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = (props) => {
  return <DashboardView {...props} />;
};
