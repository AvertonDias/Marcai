import React, { useState } from 'react';
import { sanitizeProductImageUrl } from '../lib/products/productImage';
import {
  X,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  AlertOctagon,
  RotateCcw,
  CheckCircle2,
  Package,
  History,
  FileText,
  AlertTriangle
} from 'lucide-react';
import { Product, StockTransaction } from '../types';
import { StockMovementType, StockMovementDocument } from '../lib/products/types';

interface StockMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product;
  stockHistory?: StockMovementDocument[] | StockTransaction[];
  onExecuteMovement: (params: {
    productId: string;
    barcode: string;
    type: StockMovementType;
    quantity: number;
    reason: string;
  }) => void;
}

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  onClose,
  product,
  stockHistory = [],
  onExecuteMovement
}) => {
  const [activeTab, setActiveTab] = useState<'move' | 'history'>('move');
  const [movementType, setMovementType] = useState<StockMovementType>('IN');
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState<string>('Compra de reposição');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentStock = product.stock || 0;

  const handleTypeChange = (type: StockMovementType) => {
    setMovementType(type);
    setErrorMsg(null);
    if (type === 'IN') setReason('Compra de reposição');
    else if (type === 'OUT') setReason('Consumo / Saída');
    else if (type === 'LOSS') setReason('Avaria / Produto Vencido');
    else if (type === 'RETURN') setReason('Devolução de cliente');
    else if (type === 'ADJUSTMENT') setReason('Ajuste de inventário / contagem');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const qty = Math.abs(Number(quantity));

    if (qty <= 0 && movementType !== 'ADJUSTMENT') {
      setErrorMsg('A quantidade deve ser maior que zero.');
      return;
    }

    if ((movementType === 'OUT' || movementType === 'LOSS') && currentStock < qty) {
      setErrorMsg(`Estoque insuficiente! O estoque atual é de ${currentStock} un. Não é permitido saldo negativo.`);
      return;
    }

    onExecuteMovement({
      productId: product.id,
      barcode: product.sku,
      type: movementType,
      quantity: qty,
      reason: reason.trim() || 'Movimentação manual'
    });

    onClose();
  };

  // Calculate simulated preview
  let simulatedNextStock = currentStock;
  if (movementType === 'IN' || movementType === 'RETURN') {
    simulatedNextStock = currentStock + (Number(quantity) || 0);
  } else if (movementType === 'OUT' || movementType === 'LOSS') {
    simulatedNextStock = Math.max(0, currentStock - (Number(quantity) || 0));
  } else if (movementType === 'ADJUSTMENT') {
    simulatedNextStock = Math.max(0, Number(quantity) || 0);
  }

  // Filter history for this product
  const relevantHistory = stockHistory.filter((item: any) => {
    return (
      item.productId === product.id ||
      item.barcode === product.sku ||
      item.productName === product.name
    );
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col text-white my-auto max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/60 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {sanitizeProductImageUrl(product.imageUrl) ? (
              <img
                src={sanitizeProductImageUrl(product.imageUrl)}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-2xl object-cover border border-amber-500/40 bg-slate-800 shrink-0 shadow-sm"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <Package className="w-5 h-5" />
              </div>
            )}
            <div>
              <h3 className="font-bold text-base text-white">{product.name}</h3>
              <p className="text-xs text-slate-400 flex items-center gap-2">
                <span>EAN: {product.sku || 'Sem código'}</span>
                <span>•</span>
                <span>Marca: {product.brand || 'Geral'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-800 px-6 pt-2 gap-4 bg-slate-950/40">
          <button
            type="button"
            onClick={() => setActiveTab('move')}
            className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'move'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Nova Movimentação
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'history'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Histórico ({relevantHistory.length})
          </button>
        </div>

        {/* Content */}
        {activeTab === 'move' ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
            {/* Stock Level Card */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400">Estoque Atual:</span>
                <div className="text-2xl font-black text-white flex items-baseline gap-1">
                  {currentStock} <span className="text-xs text-slate-400 font-normal">unidades</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">Após Movimentação:</span>
                <div
                  className={`text-2xl font-black flex items-baseline justify-end gap-1 ${
                    simulatedNextStock <= product.minStockAlert ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {simulatedNextStock} <span className="text-xs text-slate-400 font-normal">unidades</span>
                </div>
              </div>
            </div>

            {/* Movement Type Radio Grid */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">Tipo de Movimentação</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {[
                  { type: 'IN', label: 'Entrada (+)', icon: ArrowUpRight, color: 'emerald' },
                  { type: 'OUT', label: 'Saída (-)', icon: ArrowDownRight, color: 'blue' },
                  { type: 'LOSS', label: 'Perda/Avaria', icon: AlertOctagon, color: 'rose' },
                  { type: 'RETURN', label: 'Devolução', icon: RotateCcw, color: 'indigo' },
                  { type: 'ADJUSTMENT', label: 'Ajuste', icon: RefreshCw, color: 'amber' }
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = movementType === item.type;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => handleTypeChange(item.type as StockMovementType)}
                      className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all text-xs font-bold ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md scale-102'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[11px] whitespace-nowrap">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Input */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                {movementType === 'ADJUSTMENT' ? 'Nova Quantidade Total em Estoque' : 'Quantidade da Movimentação'}
              </label>
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                placeholder="Ex: 5"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-base font-bold text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Reason / Note */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Motivo / Justificativa
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex: Compra de lote novo, Validade expirada, etc."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-bold transition-colors"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-xs shadow-lg transition-all flex items-center gap-2 active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmar Movimentação</span>
              </button>
            </div>
          </form>
        ) : (
          /* History Tab */
          <div className="p-6 space-y-3 overflow-y-auto max-h-96">
            {relevantHistory.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                Nenhuma movimentação registrada para este produto ainda.
              </div>
            ) : (
              relevantHistory.map((item: any, index: number) => {
                const isIncoming = item.type === 'IN' || item.type === 'in' || item.type === 'RETURN';
                const typeLabel =
                  item.type === 'IN' || item.type === 'in'
                    ? 'Entrada'
                    : item.type === 'OUT' || item.type === 'out' || item.type === 'sale'
                    ? 'Saída'
                    : item.type === 'LOSS'
                    ? 'Perda / Avaria'
                    : item.type === 'RETURN'
                    ? 'Devolução'
                    : 'Ajuste';

                return (
                  <div
                    key={item.id || index}
                    className="bg-slate-950 p-3.5 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                          isIncoming
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-rose-500/20 text-rose-400'
                        }`}
                      >
                        {isIncoming ? '+' : '-'}
                      </div>
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          <span>{typeLabel}</span>
                          <span className="text-slate-400 font-normal">
                            ({item.quantity} un)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {item.reason || item.note || 'Sem observação'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">
                        {item.createdAt || item.date || 'Hoje'}
                      </div>
                      {item.previousStock !== undefined && item.newStock !== undefined && (
                        <div className="text-[10px] text-slate-500">
                          {item.previousStock} → {item.newStock} un
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
