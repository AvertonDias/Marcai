import React from 'react';
import { FinancialView } from '../components/FinancialView';
import { FinancialRecord, Professional } from '../types';

interface FinancialPageProps {
  financialRecords: FinancialRecord[];
  professionals: Professional[];
  salonId?: string;
  onAddRecord: (rec: FinancialRecord) => void;
}

export const FinancialPage: React.FC<FinancialPageProps> = (props) => {
  return <FinancialView {...props} />;
};
