import React from 'react';
import { ProJoinView } from '../components/ProJoinView';
import { SalonConfig, Professional } from '../types';

interface ProJoinPageProps {
  salonConfig: SalonConfig;
  salonId: string;
  onJoinSuccess: (newPro: Professional) => void;
  onGoToMainApp: () => void;
  onOpenAuth?: (mode?: 'login' | 'signup') => void;
  currentUser?: any;
}

export const ProJoinPage: React.FC<ProJoinPageProps> = (props) => {
  return <ProJoinView {...props} />;
};
