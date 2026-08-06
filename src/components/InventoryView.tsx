import React, { useState } from 'react';
import {
  ShoppingBag,
  PlusCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Edit,
  DollarSign,
  PackageCheck,
  PackageX,
  Search,
  ShoppingCart,
  Check,
  Trash2,
  Tag
} from 'lucide-react';
import {
  Product,
  ProductCategory,
  StockTransaction,
  PaymentMethod,
  Client,
  SalonConfig
} from '../types';
import { formatCurrency } from '../utils/storage';
import { PixPaymentDisplay } from './PixPaymentDisplay';

interface InventoryViewProps {
  products: Product[];
  clients: Client[];
  stockTransactions: StockTransaction[];
  salonConfig?: SalonConfig;
  onAddProduct: (prod: Product) => void;
  onUpdateProduct: (prod: Product) => void;
  onDeleteProduct?: (prodId: string) => void;
  onStockMovement: (
    productId: string,
    type: 'in' | 'out' | 'adjustment',
    qty: number,
    note?: string
  ) => void;
  onDirectSale: (
    clientName: string,
    items: { product: Product; qty: number }[],
    paymentMethod: PaymentMethod
  ) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  products = [],
  clients = [],
  stockTransactions = [],
  salonConfig,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onStockMovement,
  onDirectSale
}) => {
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');

  // Product Add/Edit Modal
  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Stock Movement Modal
  const [isStockModalOpen, setIsStockModalOpen] = useState<boolean>(false);
  const [selectedProductForStock, setSelectedProductForStock] = useState<Product | null>(null);
  const [stockType, setStockType] = useState<'in' | 'out' | 'adjustment'>('in');
  const [stockQty, setStockQty] = useState<number>(5);
  const [stockNote, setStockNote] = useState<string>('');

  // POS / Direct Product Sale Modal
  const [isPosModalOpen, setIsPosModalOpen] = useState<boolean>(false);
  const [posClientName, setPosClientName] = useState<string>('Cliente Balcão');
  const [posCart, setPosCart] = useState<{ product: Product; qty: number }[]>([]);
  const [posPaymentMethod, setPosPaymentMethod] = useState<PaymentMethod>('pix');
  const [posProductSelectId, setPosProductSelectId] = useState<string>('');

  // Form State for Product Add/Edit
  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<ProductCategory>('cabelo');
  const [sku, setSku] = useState<string>('');
  const [costPrice, setCostPrice] = useState<number>(20);
  const [sellingPrice, setSellingPrice] = useState<number>(45);
  const [stock, setStock] = useState<number>(10);
  const [minStockAlert, setMinStockAlert] = useState<number>(3);
  const [brand, setBrand] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  const openNewProductModal = () => {
    setEditingProduct(null);
    setName('');
    setCategory('cabelo');
    setSku('PRD-' + Math.floor(100 + Math.random() * 900));
    setCostPrice(20);
    setSellingPrice(45);
    setStock(10);
    setMinStockAlert(3);
    setBrand('');
    setDescription('');
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setCategory(p.category);
    setSku(p.sku);
    setCostPrice(p.costPrice);
    setSellingPrice(p.sellingPrice);
    setStock(p.stock);
    setMinStockAlert(p.minStockAlert);
    setBrand(p.brand);
    setDescription(p.description || '');
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || sellingPrice <= 0) return;

    if (editingProduct) {
      onUpdateProduct({
        ...editingProduct,
        name,
        category,
        sku,
        costPrice,
        sellingPrice,
        stock,
        minStockAlert,
        brand,
        description
      });
    } else {
      const newProd: Product = {
        id: 'prod-' + Date.now(),
        name,
        category,
        sku,
        costPrice,
        sellingPrice,
        stock,
        minStockAlert,
        brand,
        description
      };
      onAddProduct(newProd);
    }

    setIsProductModalOpen(false);
  };

  // Stock Movement Submit
  const handleSaveStockMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForStock || stockQty <= 0) return;
    onStockMovement(selectedProductForStock.id, stockType, stockQty, stockNote);
    setIsStockModalOpen(false);
    setSelectedProductForStock(null);
  };

  // POS Cart Add
  const handleAddToCart = () => {
    if (!posProductSelectId) return;
    const prod = products.find((p) => p.id === posProductSelectId);
    if (!prod) return;

    const existingIndex = posCart.findIndex((item) => item.product.id === prod.id);
    if (existingIndex >= 0) {
      const updated = [...posCart];
      updated[existingIndex].qty += 1;
      setPosCart(updated);
    } else {
      setPosCart([...posCart, { product: prod, qty: 1 }]);
    }
  };

  // POS Finalize
  const handleFinalizePos = () => {
    if (posCart.length === 0) return;
    onDirectSale(posClientName, posCart, posPaymentMethod);
    setIsPosModalOpen(false);
    setPosCart([]);
    setPosClientName('Cliente Balcão');
  };

  // Filtered Products
  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.brand.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = selectedCategoryFilter === 'todos' || p.category === selectedCategoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-500" />
            Controle de Estoque & Venda de Produtos (PDV)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gerencie itens para revenda (shampoos, pomadas, óleos) com controle automático de estoque e vendas rápidas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => {
              setPosCart([]);
              setIsPosModalOpen(true);
            }}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <ShoppingCart className="w-4 h-4" />
            Nova Venda Direta (PDV)
          </button>

          <button
            onClick={openNewProductModal}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <PlusCircle className="w-4 h-4 text-amber-400" />
            Cadastrar Produto
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por produto, marca ou código SKU..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          {['todos', 'cabelo', 'barba', 'unhas', 'skincare'].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all capitalize whitespace-nowrap ${
                selectedCategoryFilter === cat
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Catálogo de Produtos em Estoque ({filteredProducts.length})
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="p-4">Produto & Marca</th>
                <th className="p-4">SKU</th>
                <th className="p-4">Custo</th>
                <th className="p-4">Preço Venda</th>
                <th className="p-4">Margem</th>
                <th className="p-4 text-center">Qtd. Estoque</th>
                <th className="p-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((p) => {
                const margin = p.sellingPrice - p.costPrice;
                const marginPct = p.costPrice > 0 ? Math.round((margin / p.costPrice) * 100) : 0;
                const isLow = p.stock <= p.minStockAlert;
                const isOut = p.stock === 0;

                return (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-4 font-semibold text-slate-900">
                      <div>
                        <span>{p.name}</span>
                        <span className="block text-[11px] font-normal text-slate-400">
                          {p.brand} ({p.category})
                        </span>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-slate-500">{p.sku}</td>
                    <td className="p-4 text-slate-600 font-medium">{formatCurrency(p.costPrice)}</td>
                    <td className="p-4 font-bold text-slate-900">{formatCurrency(p.sellingPrice)}</td>
                    <td className="p-4 font-semibold text-emerald-600">
                      +{marginPct}% ({formatCurrency(margin)})
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[11px] ${
                          isOut
                            ? 'bg-rose-100 text-rose-800'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isOut ? (
                          <PackageX className="w-3 h-3" />
                        ) : isLow ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <PackageCheck className="w-3 h-3" />
                        )}
                        {p.stock} un.
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedProductForStock(p);
                            setStockQty(5);
                            setIsStockModalOpen(true);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors"
                        >
                          Ajustar Qtd.
                        </button>

                        <button
                          onClick={() => openEditProductModal(p)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        {onDeleteProduct && (
                          <button
                            onClick={() => setProductToDelete(p)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                            title="Excluir Produto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT PRODUCT MODAL */}
      {isProductModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100vh-2rem)] sm:max-h-[92vh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'Editar Produto' : 'Novo Produto para Estoque'}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome do Produto *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Pomada Modeladora Matte"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Marca / Fabricante
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Ex: Barba Strong"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Código SKU / Barras
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço de Custo (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={costPrice}
                    onChange={(e) => setCostPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço de Venda (R$) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estoque Inicial
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alerta de Estoque Mínimo
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minStockAlert}
                    onChange={(e) => setMinStockAlert(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
                >
                  Salvar Produto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STOCK MOVEMENT MODAL */}
      {isStockModalOpen && selectedProductForStock && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto max-h-[calc(100vh-2rem)] sm:max-h-[92vh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Ajustar Estoque: {selectedProductForStock.name}
              </h3>
              <button
                onClick={() => setIsStockModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStockMovement} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setStockType('in')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    stockType === 'in'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  + Entrada
                </button>

                <button
                  type="button"
                  onClick={() => setStockType('out')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    stockType === 'out'
                      ? 'bg-rose-500 text-white border-rose-400 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  - Saída
                </button>

                <button
                  type="button"
                  onClick={() => setStockType('adjustment')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    stockType === 'adjustment'
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  Ajuste
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantidade
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={stockQty}
                  onChange={(e) => setStockQty(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motivo / Observação
                </label>
                <input
                  type="text"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="Ex: Reposição fornecedor nota #12"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsStockModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
                >
                  Confirmar Ajuste
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POS DIRECT SALE MODAL */}
      {isPosModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100vh-2rem)] sm:max-h-[92vh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-emerald-600" />
                Venda Rápida de Produtos (PDV Balcão)
              </h3>
              <button
                onClick={() => setIsPosModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {/* Client Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome do Cliente:
              </label>
              <input
                type="text"
                value={posClientName}
                onChange={(e) => setPosClientName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 font-bold focus:outline-none"
              />
            </div>

            {/* Select product to add to cart */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900">
                Adicionar Produto ao Carrinho:
              </label>
              <div className="flex gap-2">
                <select
                  value={posProductSelectId}
                  onChange={(e) => setPosProductSelectId(e.target.value)}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                >
                  <option value="">Selecione um produto...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} - {formatCurrency(p.sellingPrice)} (Estoque: {p.stock})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="bg-emerald-600 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-emerald-500 shadow-sm"
                >
                  Adicionar
                </button>
              </div>
            </div>

            {/* Cart Items List */}
            {posCart.length > 0 && (
              <div className="space-y-2 border border-slate-200 rounded-2xl p-4 bg-slate-50">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Itens do Carrinho ({posCart.length})
                </h4>
                {posCart.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between text-xs font-medium text-slate-800 py-1"
                  >
                    <span>
                      {item.qty}x {item.product.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {formatCurrency(item.qty * item.product.sellingPrice)}
                      </span>
                      <button
                        onClick={() =>
                          setPosCart(posCart.filter((c) => c.product.id !== item.product.id))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Payment Method */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900">
                Forma de Pagamento:
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'pix', label: 'PIX' },
                  { id: 'credit', label: 'Crédito' },
                  { id: 'debit', label: 'Débito' },
                  { id: 'cash', label: 'Dinheiro' }
                ].map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPosPaymentMethod(pm.id as PaymentMethod)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      posPaymentMethod === pm.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Total */}
            {(() => {
              const total = posCart.reduce(
                (acc, curr) => acc + curr.qty * curr.product.sellingPrice,
                0
              );
              return (
                <div className="space-y-3">
                  {posPaymentMethod === 'pix' && (
                    <PixPaymentDisplay
                      amount={total}
                      salonName={salonConfig?.name || 'Salão de Beleza'}
                      pixKey={salonConfig?.pixKey}
                      clientName={posClientName || 'Cliente Venda Direta'}
                    />
                  )}

                  <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-400 block">Total a Pagar</span>
                      <span className="text-xl font-extrabold text-amber-400">
                        {formatCurrency(total)}
                      </span>
                    </div>

                    <button
                      disabled={posCart.length === 0}
                      onClick={handleFinalizePos}
                      className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg transition-all"
                    >
                      Finalizar Venda
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* DELETE PRODUCT CONFIRMATION MODAL */}
      {productToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 animate-fadeIn my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-y-auto">
            <div className="w-12 h-12 bg-rose-100 rounded-2xl flex items-center justify-center mx-auto text-rose-600">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Excluir Produto</h3>
              <p className="text-xs text-slate-600">
                Tem certeza que deseja excluir o produto{' '}
                <strong className="text-slate-900">"{productToDelete.name}"</strong>?
                Esta ação é permanente, removerá o item do catálogo de estoque e não poderá ser desfeita.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteProduct) onDeleteProduct(productToDelete.id);
                  setProductToDelete(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md transition-all"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
