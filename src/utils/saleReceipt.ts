import { PaymentMethod } from '../types';
import { formatCurrency } from './storage';

export interface SaleReceiptItem {
  name: string;
  qty: number;
  unitPrice: number;
}

export interface SaleReceipt {
  saleId: string;
  salonName: string;
  clientName: string;
  items: SaleReceiptItem[];
  total: number;
  paymentMethod: PaymentMethod;
  soldAt: Date;
}

export type DirectSaleResult =
  | { ok: true; saleId: string; total: number }
  | { ok: false; error: string };

export const paymentMethodLabel = (method: PaymentMethod): string =>
  method === 'pix'
    ? 'PIX'
    : method === 'credit'
    ? 'Cartão de crédito'
    : method === 'debit'
    ? 'Cartão de débito'
    : 'Dinheiro';

export const formatSaleDateTime = (date: Date): string =>
  date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

// Texto do recibo para compartilhar (WhatsApp etc.).
// Sem dado fiscal inventado: é só o resumo da venda.
export const buildSaleReceiptText = (receipt: SaleReceipt): string => {
  const lines = [
    `*${receipt.salonName}*`,
    'Recibo da venda',
    formatSaleDateTime(receipt.soldAt),
    `Cliente: ${receipt.clientName}`,
    '',
    ...receipt.items.map(
      (item) => `${item.qty}x ${item.name} — ${formatCurrency(item.qty * item.unitPrice)}`
    ),
    '',
    `Total: ${formatCurrency(receipt.total)}`,
    `Pagamento: ${paymentMethodLabel(receipt.paymentMethod)}`,
    `Venda: ${receipt.saleId}`,
    '',
    'Obrigado pela preferência!'
  ];
  return lines.join('\n');
};
