import React from 'react';
import { MarketingQrView } from '../components/MarketingQrView';
import { SalonConfig, Professional } from '../types';

interface MarketingPageProps {
  salonConfig: SalonConfig;
  professionals: Professional[];
  salonId?: string;
}

export const MarketingPage: React.FC<MarketingPageProps> = (props) => {
  return <MarketingQrView {...props} />;
};
