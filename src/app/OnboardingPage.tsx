import React from 'react';
import { OnboardingWizard } from '../components/OnboardingWizard';
import { SalonConfig, Professional, Service } from '../types';

interface OnboardingPageProps {
  salonConfig: SalonConfig;
  professionals: Professional[];
  services: Service[];
  salonId?: string;
  onSaveOnboarding: (config: SalonConfig, pros: Professional[], srvs: Service[]) => void;
  onCancel: () => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = (props) => {
  return <OnboardingWizard {...props} />;
};
