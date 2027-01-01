// Baixa de estoque de produto acrescentado ao atendimento (item 6).
// Puro e testável: valida estoque antes de qualquer gravação, gera ids
// determinísticos (idempotência) e decide devolução uma única vez.
import type { Appointment, Product, PurchasedProductItem, StockTransaction } from '../types';

export interface StockShortage { productId: string; productName: string; requested: number; available: number; }

export function aggregateItems(items: PurchasedProductItem[]): PurchasedProductItem[] {
  const byId = new Map<string, PurchasedProductItem>();
  for (const item of items) {
    const prev = byId.get(item.productId);
    byId.set(item.productId, prev ? { ...prev, quantity: prev.quantity + item.quantity } : { ...item });
  }
  return [...byId.values()];
}

export function findShortages(products: Product[], items: PurchasedProductItem[]): StockShortage[] {
  return aggregateItems(items).flatMap((item) => {
    const product = products.find((p) => p.id === item.productId);
    const available = product ? product.stock : 0;
    return item.quantity > available
      ? [{ productId: item.productId, productName: item.productName, requested: item.quantity, available }]
      : [];
  });
}

export const saleTxId = (appointmentId: string, productId: string) => `st-sale-${appointmentId}-${productId}`;
export const returnTxId = (appointmentId: string, productId: string) => `st-return-${appointmentId}-${productId}`;

export function alreadyDeducted(appointment: Appointment, txs: StockTransaction[]): boolean {
  return Boolean(appointment.stockDeductedAt) ||
    txs.some((tx) => tx.appointmentId === appointment.id && tx.type === 'sale');
}

export function alreadyReturned(appointment: Appointment, txs: StockTransaction[]): boolean {
  return Boolean(appointment.stockReturnedAt) ||
    txs.some((tx) => tx.appointmentId === appointment.id && tx.type === 'in' && tx.id.startsWith('st-return-'));
}
