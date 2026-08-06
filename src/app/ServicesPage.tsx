import React from 'react';
import { ServicesView } from '../components/ServicesView';
import { Service } from '../types';

interface ServicesPageProps {
  services: Service[];
  salonId?: string;
  onAddService: (srv: Service) => void;
  onUpdateService: (srv: Service) => void;
  onDeleteService?: (srvId: string) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = (props) => {
  return <ServicesView {...props} />;
};
