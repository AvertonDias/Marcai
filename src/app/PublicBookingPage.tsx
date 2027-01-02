import React from 'react';
import { PublicBooking } from '../components/PublicBooking';
import { SalonConfig, Professional, Service, Appointment, Client, Promotion } from '../types';

interface PublicBookingPageProps {
  salonConfig: SalonConfig;
  professionals: Professional[];
  services: Service[];
  appointments: Appointment[];
  clients: Client[];
  promotions: Promotion[];
  preSelectedProId?: string;
  isLoading?: boolean;
  salonNotFound?: boolean;
  salonId?: string;
  onAddAppointment: (apt: Appointment) => Promise<void>;
  onAddClient: (cli: Client) => void;
  onUpdateAppointment?: (apt: Appointment) => Promise<void>;
  onBackToAdmin?: () => void;
  onOpenAuthModal?: () => void;
}

export const PublicBookingPage: React.FC<PublicBookingPageProps> = (props) => {
  return (
    <PublicBooking
      {...props}
      existingAppointments={props.appointments || []}
    />
  );
};

