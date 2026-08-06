import React from 'react';
import { FinancialView } from '../components/FinancialView';
import { FinancialRecord, Professional, Appointment, Service, Product, SalonConfig } from '../types';

interface FinancialPageProps {
  financialRecords: FinancialRecord[];
  professionals: Professional[];
  appointments?: Appointment[];
  services?: Service[];
  products?: Product[];
  salonConfig?: SalonConfig;
  salonId?: string;
  onAddRecord: (rec: FinancialRecord) => void;
  onDeleteRecord?: (id: string) => void;
}

export const FinancialPage: React.FC<FinancialPageProps> = ({
  onDeleteRecord,
  onAddRecord,
  ...props
}) => {
  return (
    <FinancialView
      onAddFinancialRecord={onAddRecord}
      onDeleteFinancialRecord={onDeleteRecord}
      {...props}
    />
  );
};
