import React from 'react';
import { InventoryView } from '../components/InventoryView';
import { Product, StockTransaction, SalonConfig, Client, PaymentMethod } from '../types';

interface InventoryPageProps {
  products: Product[];
  clients: Client[];
  stockTransactions: StockTransaction[];
  salonConfig?: SalonConfig;
  salonId?: string;
  onAddProduct: (prod: Product) => void;
  onUpdateProduct: (prod: Product) => void;
  onDeleteProduct?: (prodId: string) => void;
  onStockTransaction?: (tx: StockTransaction, updatedProd: Product) => void;
  onStockMovement?: (
    productId: string,
    type: 'in' | 'out' | 'adjustment' | 'loss' | 'return',
    qty: number,
    note?: string
  ) => void;
  autoOpenSale?: boolean;
  onAutoOpenSaleConsumed?: () => void;
  onDirectSale?: (
    clientName: string,
    items: { product: Product; qty: number }[],
    paymentMethod: PaymentMethod
  ) => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  products,
  clients,
  stockTransactions,
  salonConfig,
  salonId,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onStockTransaction,
  onStockMovement,
  autoOpenSale,
  onAutoOpenSaleConsumed,
  onDirectSale
}) => {
  const handleStockMovement = (
    productId: string,
    type: 'in' | 'out' | 'adjustment' | 'loss' | 'return',
    qty: number,
    note?: string
  ) => {
    if (onStockMovement) {
      onStockMovement(productId, type, qty, note);
    } else if (onStockTransaction) {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;
      let nextStock = prod.stock;
      if (type === 'in' || type === 'return') nextStock += qty;
      else if (type === 'out' || type === 'loss') nextStock = Math.max(0, prod.stock - qty);
      else if (type === 'adjustment') nextStock = qty;

      const updatedProd = { ...prod, stock: nextStock };
      const tx: StockTransaction = {
        id: 'st-' + Date.now(),
        productId,
        productName: prod.name,
        type: type === 'in' ? 'in' : type === 'out' ? 'out' : 'adjustment',
        quantity: qty,
        date: new Date().toISOString().replace('T', ' ').substring(0, 16),
        note
      };
      onStockTransaction(tx, updatedProd);
    }
  };

  return (
    <InventoryView
      products={products}
      clients={clients}
      stockTransactions={stockTransactions}
      salonConfig={salonConfig}
      salonId={salonId}
      onAddProduct={onAddProduct}
      onUpdateProduct={onUpdateProduct}
      onDeleteProduct={onDeleteProduct}
      onStockMovement={handleStockMovement}
      onDirectSale={onDirectSale || (() => {})}
      autoOpenSale={autoOpenSale}
      onAutoOpenSaleConsumed={onAutoOpenSaleConsumed}
    />
  );
};
