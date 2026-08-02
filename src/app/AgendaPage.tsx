import React from 'react';
import { AgendaView } from '../components/AgendaView';
import { Appointment, Professional, Service, Client, PurchasedProductItem } from '../types';

interface AgendaPageProps {
  appointments: Appointment[];
  professionals: Professional[];
  services: Service[];
  clients: Client[];
  products: any[];
  salonId?: string;
  onAddAppointment: (apt: Appointment) => void;
  onUpdateAppointment: (apt: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  onCompleteAppointment: (aptId: string, paymentMethod: any, soldProducts?: PurchasedProductItem[]) => void;
}

export const AgendaPage: React.FC<AgendaPageProps> = (props) => {
  return <AgendaView {...props} />;
};
