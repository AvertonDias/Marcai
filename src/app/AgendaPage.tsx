import React from 'react';
import { AgendaView } from '../components/AgendaView';
import { Appointment, Professional, Service, Client, PurchasedProductItem, Promotion } from '../types';

interface AgendaPageProps {
  appointments: Appointment[];
  professionals: Professional[];
  services: Service[];
  clients: Client[];
  products: any[];
  promotions: Promotion[];
  salonId?: string;
  salonConfig?: any;
  onAddAppointment: (apt: Appointment) => Promise<void>;
  onUpdateAppointment: (apt: Appointment) => Promise<void>;
  onDeleteAppointment: (id: string) => void;
  onCompleteAppointment: (appointment: Appointment, paymentMethod: any, soldProducts?: PurchasedProductItem[]) => Promise<void>;
}

export const AgendaPage: React.FC<AgendaPageProps> = (props) => {
  return (
    <AgendaView
      {...props}
      onCheckoutAppointment={(apt, paymentMethod, items) =>
        props.onCompleteAppointment(apt, paymentMethod, items)
      }
    />
  );
};
