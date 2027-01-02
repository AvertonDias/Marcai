import React from 'react';
import { ServicesView } from '../components/ServicesView';
import { Service, Professional } from '../types';

interface ServicesPageProps {
  services: Service[];
  professionals: Professional[];
  salonId?: string;
  onAddService: (srv: Service) => void;
  onUpdateService: (srv: Service) => void;
  onDeleteService?: (srvId: string) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = (props) => {
  return <ServicesView {...props} />;
};
