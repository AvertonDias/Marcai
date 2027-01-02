import React, { useEffect, useState } from 'react';
import { sanitizeProductImageUrl } from '../lib/products/productImage';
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
  Tag,
  Camera,
  Layers,
  History,
  TrendingUp,
  Boxes,
  Barcode,
  Printer,
  Share2,
  Image as ImageIcon,
  FileText,
  CheckCircle2
} from 'lucide-react';
import {
  Product,
  ProductCategory,
  StockTransaction,
  PaymentMethod,
  Client,
  SalonConfig
} from '../types';
import { ProductCatalogDocument, StockMovementType, StockMovementDocument } from '../lib/products/types';
import { formatCurrency } from '../utils/storage';
import { PixPaymentDisplay } from './PixPaymentDisplay';
import { BarcodeScanner } from './BarcodeScanner';
import { ProductFormModal } from './ProductFormModal';
import { StockMovementModal } from './StockMovementModal';
import { findDuplicateProductByBarcode } from '../utils/productDuplicate';
import {
  DirectSaleResult,
  SaleReceipt,
  buildSaleReceiptText,
  formatSaleDateTime,
  paymentMethodLabel
} from '../utils/saleReceipt';
import { shareReceiptFile } from '../utils/receiptFile';

interface InventoryViewProps {
  products: Product[];
  clients?: Client[];
  stockTransactions?: StockTransaction[];
  salonConfig?: SalonConfig;
  salonId?: string;
  onAddProduct: (prod: Product) => void;
  onUpdateProduct: (prod: Product) => void;
  onDeleteProduct?: (prodId: string) => void;
  onStockMovement: (
    productId: string,
    type: 'in' | 'out' | 'adjustment' | 'loss' | 'return',
    qty: number,
    note?: string
  ) => void;
  autoOpenSale?: boolean;
  onAutoOpenSaleConsumed?: () => void;
  onDirectSale: (
    clientName: string,
    items: { product: Product; qty: number }[],
    paymentMethod: PaymentMethod
  ) => DirectSaleResult;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  products = [],
  clients = [],
  stockTransactions = [],
  salonConfig,
  salonId = 'default',
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onStockMovement,
  autoOpenSale,
  onAutoOpenSaleConsumed,
  onDirectSale
}) => {
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'low' | 'out'>('all');

  // Scanner & Modal States
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState<boolean>(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Stock Movement Modal State
  const [selectedProductForStock, setSelectedProductForStock] = useState<Product | null>(null);

  // POS / Direct Product Sale Modal
  const [isPosModalOpen, setIsPosModalOpen] = useState<boolean>(false);
  const [posClientName, setPosClientName] = useState<string>('Cliente Balcão');
  const [posCart, setPosCart] = useState<{ product: Product; qty: number }[]>([]);
  const [posPaymentMethod, setPosPaymentMethod] = useState<PaymentMethod>('pix');
  const [posProductSelectId, setPosProductSelectId] = useState<string>('');
  const [isPosScannerOpen, setIsPosScannerOpen] = useState<boolean>(false);
  const [posScanMessage, setPosScanMessage] = useState<{ text: string; type: 'success' | 'warning' } | null>(null);
  const [posSaleError, setPosSaleError] = useState<string | null>(null);
  const [saleReceipt, setSaleReceipt] = useState<SaleReceipt | null>(null);

  // Venda Rápida da tela inicial: abre direto a janela de venda (carrinho limpo)
  useEffect(() => {
    if (!autoOpenSale) return;
    setPosCart([]);
    setPosSaleError(null);
    setPosScanMessage(null);
    setIsPosModalOpen(true);
    onAutoOpenSaleConsumed?.();
  }, [autoOpenSale, onAutoOpenSaleConsumed]);

  // Open fresh product form
  const handleOpenNewProduct = () => {
    setIsEditingExisting(false);
    setEditingProduct(null);
    setIsProductModalOpen(true);
  };

  // Open fresh product form prefilled with barcode/query
  const handleOpenNewProductWithSearch = (codeOrQuery: string) => {
    const digits = codeOrQuery.replace(/\D/g, '');
    const cleanSku = digits.length >= 6 ? digits : '';
    setIsEditingExisting(false);
    setEditingProduct({
      id: `prod-new-${Date.now()}`,
      name: cleanSku ? '' : codeOrQuery,
      category: 'cabelo',
      sku: cleanSku,
      costPrice: 0,
      sellingPrice: 0,
      stock: 0,
      minStockAlert: 0,
      brand: '',
      description: ''
    });
    setIsProductModalOpen(true);
  };

  // Open edit product
  const handleOpenEditProduct = (prod: Product) => {
    setIsEditingExisting(true);
    setEditingProduct(prod);
    setIsProductModalOpen(true);
  };

  // Scanner quick scan callback
  const handleScannedBarcode = (barcode: string, directProduct?: any) => {
    setIsScannerOpen(false);
    // Find if product already exists
    const existing = findDuplicateProductByBarcode(products, barcode || directProduct?.barcode || '');
    if (existing) {
      // Open stock movement for existing product
      setSelectedProductForStock(existing);
    } else {
      // Open new product modal with scanned barcode and data preloaded
      const newSku = barcode || (directProduct?.barcode ? directProduct.barcode : `PRD-${Date.now().toString().slice(-6)}`);
      setIsEditingExisting(false);
      setEditingProduct({
        id: `prod-${newSku}`,
        name: directProduct?.name || '',
        category: (directProduct?.category as any) || 'cabelo',
        sku: newSku,
        costPrice: directProduct?.costPrice || 0,
        sellingPrice: directProduct?.sellingPrice || directProduct?.salePrice || 0,
        stock: directProduct?.stock || 0,
        minStockAlert: directProduct?.minStockAlert || directProduct?.minimumStock || 0,
        brand: directProduct?.brand || '',
        description: directProduct?.description || '',
        imageUrl: sanitizeProductImageUrl(directProduct?.imageUrl)
      });
      setIsProductModalOpen(true);
    }
  };

  // Save product from modal
  const handleSaveProductFromModal = (data: {
    product: Product;
    catalogData?: Partial<ProductCatalogDocument>;
    initialMovementReason?: string;
  }) => {
    if (isEditingExisting && editingProduct) {
      onUpdateProduct(data.product);
    } else {
      onAddProduct(data.product);
      if (data.product.stock > 0) {
        onStockMovement(
          data.product.id,
          // Produto já nasce com o estoque informado; 'adjustment' fixa
          // o saldo nesse valor (entrada somaria de novo: 5 virava 10).
          'adjustment',
          data.product.stock,
          data.initialMovementReason || 'Estoque Inicial / Cadastro de Produto'
        );
      }
    }
  };

  // EAN duplicado: editar o existente ou somar estoque nele
  const handleEditExistingProduct = (prod: Product) => {
    setIsEditingExisting(true);
    setEditingProduct(prod);
  };

  const handleAddStockToExisting = (prod: Product, quantity: number) => {
    setIsProductModalOpen(false);
    if (quantity > 0) {
      onStockMovement(prod.id, 'in', quantity, 'Entrada pelo cadastro com código de barras já existente');
    } else {
      setSelectedProductForStock(prod);
    }
  };

  // Execute movement from StockMovementModal
  const handleExecuteStockMovement = (params: {
    productId: string;
    barcode: string;
    type: StockMovementType;
    quantity: number;
    reason: string;
  }) => {
    const typeMapped =
      params.type === 'IN' || params.type === 'RETURN'
        ? 'in'
        : params.type === 'OUT' || params.type === 'LOSS'
        ? 'out'
        : 'adjustment';

    onStockMovement(params.productId, typeMapped as any, params.quantity, params.reason);
  };

  // POS Cart Add
  const addProductToPosCart = (prod: Product) => {
    setPosCart((cart) => {
      const existingIndex = cart.findIndex((item) => item.product.id === prod.id);
      if (existingIndex >= 0) {
        return cart.map((item, i) => (i === existingIndex ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...cart, { product: prod, qty: 1 }];
    });
  };

  const handleAddToCart = () => {
    if (!posProductSelectId) return;
    const prod = products.find((p) => p.id === posProductSelectId);
    if (!prod) return;
    addProductToPosCart(prod);
  };

  // Caixa: ler código de barras e já colocar o produto no caixa
  const handlePosScannedBarcode = (barcode: string) => {
    setIsPosScannerOpen(false);
    const prod = findDuplicateProductByBarcode(products, barcode || '');
    if (!prod) {
      setPosScanMessage({
        text: `Produto não encontrado para o código ${barcode}. Cadastre o produto ou escolha na lista.`,
        type: 'warning'
      });
      return;
    }
    if (prod.stock <= 0) {
      setPosScanMessage({ text: `${prod.name} está esgotado no estoque e não foi adicionado.`, type: 'warning' });
      return;
    }
    addProductToPosCart(prod);
    setPosProductSelectId(prod.id);
    setPosScanMessage({ text: `${prod.name} adicionado ao caixa.`, type: 'success' });
  };

  // Finalizar venda: erro mantém a janela e o carrinho; sucesso abre
  // o recibo "Venda realizada" com imprimir/compartilhar.
  const handleFinalizePos = () => {
    if (posCart.length === 0) return;
    const result = onDirectSale(posClientName, posCart, posPaymentMethod);
    if (!result.ok) {
      setPosSaleError(result.error);
      return;
    }
    setSaleReceipt({
      saleId: result.saleId,
      salonName: salonConfig?.name || 'Salão de Beleza',
      clientName: posClientName || 'Cliente Balcão',
      items: posCart.map((item) => ({
        name: item.product.name,
        qty: item.qty,
        unitPrice: item.product.sellingPrice
      })),
      total: result.total,
      paymentMethod: posPaymentMethod,
      soldAt: new Date()
    });
    setIsPosModalOpen(false);
    setPosCart([]);
    setPosClientName('Cliente Balcão');
    setPosScanMessage(null);
    setPosSaleError(null);
  };

  const handleShareReceipt = async () => {
    if (!saleReceipt) return;
    const text = buildSaleReceiptText(saleReceipt);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Recibo da venda', text });
        return;
      } catch {
        // usuário cancelou ou o aparelho recusou: cai para o WhatsApp
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleShareReceiptFile = async (kind: 'png' | 'pdf') => {
    if (!saleReceipt) return;
    try {
      await shareReceiptFile(saleReceipt, kind);
    } catch {
      // sem suporte a arquivo: cai para o texto no WhatsApp
      handleShareReceipt();
    }
  };

  // Filtered Products
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.brand.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = selectedCategoryFilter === 'todos' || p.category === selectedCategoryFilter;

    let matchesStock = true;
    if (stockStatusFilter === 'low') {
      matchesStock = p.stock > 0 && p.stock <= p.minStockAlert;
    } else if (stockStatusFilter === 'out') {
      matchesStock = p.stock === 0;
    }

    return matchesSearch && matchesCat && matchesStock;
  });

  // Calculate Metrics
  const totalStockItems = products.reduce((acc, p) => acc + (p.stock || 0), 0);
  const totalStockCost = products.reduce((acc, p) => acc + (p.costPrice || 0) * (p.stock || 0), 0);
  const totalStockSaleValue = products.reduce((acc, p) => acc + (p.sellingPrice || 0) * (p.stock || 0), 0);
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStockAlert).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  return (
    <div className="space-y-6">
      {/* Top Banner & Fast Actions */}
      <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 text-slate-900 dark:text-white rounded-3xl p-6 border border-amber-200/80 dark:border-slate-800 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-[10px] px-3 py-1 rounded-full border border-amber-500/30 flex items-center gap-1.5">
              <Boxes className="w-3.5 h-3.5" />
              Gestão de Estoque e Catálogo Global
            </span>
            {lowStockCount > 0 && (
              <span className="bg-rose-500/15 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold text-[10px] px-3 py-1 rounded-full border border-rose-500/30 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {lowStockCount} {lowStockCount === 1 ? 'item baixo' : 'itens baixos'}
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            Produtos, Código de Barras & Estoque
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
            Cadastre cosméticos e produtos instantaneamente escaneando o código de barras com a câmera, com busca automática em catálogo global e controle atômico de movimentações.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            onClick={() => setIsScannerOpen(true)}
            className="bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-xs px-4 py-3 rounded-2xl shadow-lg transition-all active:scale-95 flex items-center gap-2"
          >
            <Camera className="w-4 h-4" />
            <span>Escanear Código de Barras</span>
          </button>

          <button
            onClick={handleOpenNewProduct}
            className="bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-bold text-xs px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md transition-all active:scale-95 flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>+ Novo Produto</span>
          </button>

          <button
            onClick={() => {
              setPosCart([]);
              setPosSaleError(null);
              setIsPosModalOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-3 rounded-2xl shadow-md transition-all active:scale-95 flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Venda Balcão</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Total de Produtos</span>
            <span className="text-base sm:text-lg font-bold text-slate-900">{products.length} cadastrados</span>
            <span className="text-[10px] text-slate-400 block">{totalStockItems} unidades em estoque</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Valor de Venda</span>
            <span className="text-base sm:text-lg font-bold text-emerald-600 break-words">{formatCurrency(totalStockSaleValue)}</span>
            <span className="text-[10px] text-slate-400 block">Custo: {formatCurrency(totalStockCost)}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Estoque Baixo</span>
            <span className="text-lg font-bold text-rose-600">{lowStockCount} produtos</span>
            <span className="text-[10px] text-slate-400 block">Abaixo do limite mínimo</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Margem Potencial</span>
            <span className="text-lg font-bold text-indigo-600">
              {totalStockSaleValue > 0
                ? `${Math.round(((totalStockSaleValue - totalStockCost) / totalStockSaleValue) * 100)}%`
                : '0%'}
            </span>
            <span className="text-[10px] text-slate-400 block">Lucro: {formatCurrency(totalStockSaleValue - totalStockCost)}</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome, marca ou código de barras EAN..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Categories */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-xl pb-1">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'cabelo', label: 'Cabelo' },
              { id: 'barba', label: 'Barba' },
              { id: 'unhas', label: 'Unhas' },
              { id: 'skincare', label: 'Skincare' },
              { id: 'acessorios', label: 'Acessórios' },
              { id: 'outros', label: 'Outros' }
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  selectedCategoryFilter === cat.id
                    ? 'bg-slate-900 text-amber-400 shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Low Stock Quick Filter */}
          <button
            onClick={() => setStockStatusFilter(stockStatusFilter === 'low' ? 'all' : 'low')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              stockStatusFilter === 'low'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Estoque Baixo ({lowStockCount})</span>
          </button>
        </div>
      </div>

      {/* Products Table Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Catálogo de Produtos em Estoque ({filteredProducts.length})
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Clique em "Movimentar" para registrar entradas, saídas ou perdas
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="min-w-[640px] w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="p-4">Produto & Marca</th>
                <th className="p-4">Código EAN/SKU</th>
                <th className="p-4">Preço Custo</th>
                <th className="p-4">Preço Venda</th>
                <th className="p-4">Margem</th>
                <th className="p-4 text-center">Estoque Atual</th>
                <th className="p-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-400">
                    <div className="max-w-md mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                      <p className="text-xs font-semibold text-slate-700">
                        {searchTerm
                          ? `Nenhum produto em estoque com "${searchTerm}"`
                          : 'Nenhum produto cadastrado no estoque'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {searchTerm
                          ? 'Deseja buscar este código/nome nas bases comerciais globais e cadastrar no seu salão?'
                          : 'Clique abaixo ou escaneie o código de barras com a câmera para cadastrar seu primeiro cosmético em segundos.'}
                      </p>
                      <button
                        onClick={() =>
                          searchTerm
                            ? handleOpenNewProductWithSearch(searchTerm)
                            : handleOpenNewProduct()
                        }
                        className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-2 mx-auto"
                      >
                        <Search className="w-4 h-4" />
                        <span>
                          {searchTerm
                            ? `Buscar "${searchTerm}" no Catálogo Global & Cadastrar`
                            : '+ Cadastrar Novo Produto'}
                        </span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const margin = p.sellingPrice - p.costPrice;
                  const marginPct = p.costPrice > 0 ? Math.round((margin / p.costPrice) * 100) : 0;
                  const isLow = p.stock > 0 && p.stock <= p.minStockAlert;
                  const isOut = p.stock === 0;

                  return (
                    <tr key={p.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <td className="p-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-3">
                          {sanitizeProductImageUrl(p.imageUrl) ? (
                            <img
                              src={sanitizeProductImageUrl(p.imageUrl)}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0 font-bold text-xs">
                              {p.name.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span className="font-bold text-slate-900 block">{p.name}</span>
                            <span className="text-[11px] font-normal text-slate-400">
                              {p.brand || 'Marca Própria'} • {p.category}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="p-4 font-mono text-slate-600">
                        <span className="bg-slate-100 px-2 py-0.5 rounded-md text-[11px] border border-slate-200">
                          {p.sku || 'Sem código'}
                        </span>
                      </td>

                      <td className="p-4 text-slate-600 font-medium">{formatCurrency(p.costPrice)}</td>
                      <td className="p-4 font-bold text-slate-900">{formatCurrency(p.sellingPrice)}</td>

                      <td className="p-4 font-semibold text-emerald-600">
                        +{marginPct}% ({formatCurrency(margin)})
                      </td>

                      <td className="p-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-[11px] border ${
                            isOut
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : isLow
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {isOut ? (
                            <>
                              <PackageX className="w-3.5 h-3.5" />
                              <span>Esgotado</span>
                            </>
                          ) : isLow ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
                              <span>{p.stock} un. (Estoque Baixo)</span>
                            </>
                          ) : (
                            <>
                              <PackageCheck className="w-3.5 h-3.5" />
                              <span>{p.stock} un.</span>
                            </>
                          )}
                        </span>
                      </td>

                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedProductForStock(p)}
                            className="px-3 py-1.5 text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 rounded-xl border border-amber-500/30 transition-all active:scale-95 flex items-center gap-1"
                          >
                            <History className="w-3.5 h-3.5 text-amber-600" />
                            <span>Movimentar</span>
                          </button>

                          <button
                            onClick={() => handleOpenEditProduct(p)}
                            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
                            title="Editar Produto"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {onDeleteProduct && (
                            <button
                              onClick={() => setProductToDelete(p)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors"
                              title="Excluir Produto"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* BARCODE CAMERA SCANNER MODAL */}
      {isScannerOpen && (
        <BarcodeScanner
          onDetected={handleScannedBarcode}
          onClose={() => setIsScannerOpen(false)}
        />
      )}

      {/* SMART PRODUCT FORM MODAL */}
      <ProductFormModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSaveProduct={handleSaveProductFromModal}
        editingProduct={editingProduct}
        salonId={salonId}
        existingProducts={products}
        isEditingExisting={isEditingExisting}
        onEditExisting={handleEditExistingProduct}
        onAddStockToExisting={handleAddStockToExisting}
      />

      {/* ATOMIC STOCK MOVEMENT MODAL */}
      {selectedProductForStock && (
        <StockMovementModal
          isOpen={Boolean(selectedProductForStock)}
          onClose={() => setSelectedProductForStock(null)}
          product={selectedProductForStock}
          stockHistory={stockTransactions}
          onExecuteMovement={handleExecuteStockMovement}
        />
      )}

      {/* POS DIRECT SALE MODAL */}
      {isPosModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-emerald-600" />
                Venda Rápida de Produtos (Balcão)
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
              <button
                type="button"
                onClick={() => { setPosScanMessage(null); setIsPosScannerOpen(true); }}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-3 rounded-xl shadow-sm"
              >
                <Barcode className="w-4 h-4" />
                Ler código de barras do produto
              </button>
              {posScanMessage && (
                <p className={`text-xs font-bold rounded-xl px-3 py-2 border ${posScanMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-300'}`}>
                  {posScanMessage.text}
                </p>
              )}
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
                    className="flex items-center justify-between text-xs font-medium text-slate-800 py-1.5 gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {sanitizeProductImageUrl(item.product.imageUrl) ? (
                        <img
                          src={sanitizeProductImageUrl(item.product.imageUrl)}
                          alt={item.product.name}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-slate-200 flex items-center justify-center text-slate-500 font-bold text-[10px] shrink-0">
                          {item.product.name.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="truncate">
                        {item.qty}x {item.product.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-slate-900">
                        {formatCurrency(item.qty * item.product.sellingPrice)}
                      </span>
                      <button
                        onClick={() =>
                          setPosCart(posCart.filter((c) => c.product.id !== item.product.id))
                        }
                        className="text-rose-500 hover:text-rose-700 p-1"
                        title="Remover do carrinho"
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

            {posSaleError && (
              <p className="text-xs font-bold rounded-xl px-3 py-2 border bg-rose-50 text-rose-800 border-rose-200">
                {posSaleError} A venda não foi feita e o carrinho continua aqui.
              </p>
            )}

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

                  <div className="bg-amber-50 dark:bg-slate-900 text-slate-900 dark:text-white border border-amber-200/80 dark:border-transparent p-4 rounded-2xl flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">Total a Pagar</span>
                      <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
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

      {/* RECIBO DA VENDA */}
      {saleReceipt && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="text-center space-y-1">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-lg font-black text-slate-900">Venda realizada</h3>
              <p className="text-xs text-slate-500">Deu certo: venda gravada e estoque baixado.</p>
            </div>

            <div id="recibo-venda" className="border border-dashed border-slate-300 rounded-2xl p-4 space-y-2 text-slate-900 bg-white">
              <div className="text-center">
                <p className="font-black">{saleReceipt.salonName}</p>
                <p className="text-xs text-slate-500">Recibo da venda</p>
                <p className="text-xs text-slate-500">{formatSaleDateTime(saleReceipt.soldAt)}</p>
              </div>
              <p className="text-xs"><strong>Cliente:</strong> {saleReceipt.clientName}</p>
              <div className="border-t border-slate-200 pt-2 space-y-1">
                {saleReceipt.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs gap-2">
                    <span>{item.qty}x {item.name}</span>
                    <span className="font-bold">{formatCurrency(item.qty * item.unitPrice)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-200 pt-2 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span>Total</span>
                  <span className="text-base font-black">{formatCurrency(saleReceipt.total)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Pagamento</span>
                  <span className="font-bold">{paymentMethodLabel(saleReceipt.paymentMethod)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>Venda</span>
                  <span>{saleReceipt.saleId}</span>
                </div>
              </div>
              <p className="text-center text-xs text-slate-500 pt-1">Obrigado pela preferência!</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-3 rounded-xl"
              >
                <Printer className="w-4 h-4" /> Imprimir
              </button>
              <button
                type="button"
                onClick={() => handleShareReceiptFile('png')}
                className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-3 rounded-xl"
              >
                <ImageIcon className="w-4 h-4" /> Compartilhar imagem
              </button>
              <button
                type="button"
                onClick={() => handleShareReceiptFile('pdf')}
                className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-4 py-3 rounded-xl"
              >
                <FileText className="w-4 h-4" /> Compartilhar PDF
              </button>
              <button
                type="button"
                onClick={handleShareReceipt}
                className="flex items-center justify-center gap-2 border border-emerald-600 text-emerald-700 font-bold text-xs px-4 py-3 rounded-xl hover:bg-emerald-50"
              >
                <Share2 className="w-4 h-4" /> Texto no WhatsApp
              </button>
              <button
                type="button"
                onClick={() => {
                  setSaleReceipt(null);
                  setPosCart([]);
                  setPosSaleError(null);
                  setIsPosModalOpen(true);
                }}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-3 rounded-xl"
              >
                Nova venda
              </button>
              <button
                type="button"
                onClick={() => setSaleReceipt(null)}
                className="border border-slate-200 text-slate-700 font-bold text-xs px-4 py-3 rounded-xl hover:bg-slate-50"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAIXA BARCODE SCANNER */}
      {isPosScannerOpen && (
        <BarcodeScanner
          onDetected={handlePosScannedBarcode}
          onClose={() => setIsPosScannerOpen(false)}
        />
      )}

      {/* DELETE PRODUCT CONFIRMATION MODAL */}
      {productToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 animate-fadeIn my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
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
