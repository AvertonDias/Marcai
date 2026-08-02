import React from 'react';
import { InventoryView } from '../components/InventoryView';
import { Product, StockTransaction } from '../types';

interface InventoryPageProps {
  products: Product[];
  stockTransactions: StockTransaction[];
  salonId?: string;
  onAddProduct: (prod: Product) => void;
  onUpdateProduct: (prod: Product) => void;
  onStockTransaction: (tx: StockTransaction, updatedProd: Product) => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = (props) => {
  return <InventoryView {...props} />;
};
