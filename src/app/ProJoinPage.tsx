import React from 'react';
import { ProJoinView } from '../components/ProJoinView';

interface ProJoinPageProps {
  salonId: string;
  onInviteAccepted: (link: { salonId: string; proId: string }) => void;
  onGoToMainApp: () => void;
  onOpenAuth?: (mode?: 'login' | 'signup') => void;
  currentUser?: any;
}

export const ProJoinPage: React.FC<ProJoinPageProps> = (props) => {
  return <ProJoinView {...props} />;
};
