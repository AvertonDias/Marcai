import React from 'react';
import { LandingOverview } from '../components/LandingOverview';

interface LandingPageProps {
  onStartDemo: () => void;
  onOpenAuth: () => void;
  onOpenProJoin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = (props) => {
  return <LandingOverview {...props} />;
};
