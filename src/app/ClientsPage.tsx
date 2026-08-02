import React from 'react';
import { ClientsView } from '../components/ClientsView';
import { Client, Appointment } from '../types';

interface ClientsPageProps {
  clients: Client[];
  appointments: Appointment[];
  salonId?: string;
  onAddClient: (cli: Client) => void;
  onUpdateClient: (cli: Client) => void;
}

export const ClientsPage: React.FC<ClientsPageProps> = (props) => {
  return <ClientsView {...props} />;
};
