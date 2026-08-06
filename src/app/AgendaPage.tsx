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
  onAddAppointment: (apt: Appointment) => void;
  onUpdateAppointment: (apt: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  onCompleteAppointment: (appointment: Appointment, paymentMethod: any, soldProducts?: PurchasedProductItem[]) => void;
}

export const AgendaPage: React.FC<AgendaPageProps> = (props) => {
  return (
    <AgendaView
      {...props}
      onCheckoutAppointment={(apt, paymentMethod, items) => {
        // Here we call the original complete function
        props.onCompleteAppointment(apt, paymentMethod, items);
      }}
    />
  );
};
