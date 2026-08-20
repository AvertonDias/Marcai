import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Camera,
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Package,
  DollarSign,
  TrendingUp,
  Tag,
  Boxes,
  HelpCircle,
  Coffee,
  ShoppingBag
} from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { ProductCatalogDocument, ProductType } from '../lib/products/types';
import { normalizeBarcode } from '../lib/products/barcode';
import { lookupProductByBarcode } from '../lib/products/lookup';
import { formatCurrency } from '../utils/storage';
import { BarcodeScanner } from './BarcodeScanner';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveProduct: (data: {
    product: Product;
    catalogData?: Partial<ProductCatalogDocument>;
    initialMovementReason?: string;
  }) => void;
  editingProduct?: Product | null;
  salonId?: string;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSaveProduct,
  editingProduct,
  salonId = 'default'
}) => {
  // Barcode & Lookup State
  const [barcode, setBarcode] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [lookupMessage, setLookupMessage] = useState<{
    text: string;
    type: 'success' | 'warning' | 'info';
    source?: string;
  } | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isKeywordSearching, setIsKeywordSearching] = useState<boolean>(false);

  // Form Fields
  const [name, setName] = useState<string>('');
  const [brand, setBrand] = useState<string>('');
  const [category, setCategory] = useState<ProductCategory>('cabelo');
  const [productType, setProductType] = useState<ProductType>('RETAIL');
  const [size, setSize] = useState<string>('');
  const [unit, setUnit] = useState<'ml' | 'l' | 'g' | 'kg' | 'un'>('ml');
  const [costPrice, setCostPrice] = useState<number>(20);
  const [sellingPrice, setSellingPrice] = useState<number>(45);
  const [stock, setStock] = useState<number>(10);
  const [minStockAlert, setMinStockAlert] = useState<number>(3);
  const [description, setDescription] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [supplierName, setSupplierName] = useState<string>('');

  // Calculations
  const marginValue = Math.max(0, sellingPrice - costPrice);
  const marginPercent = costPrice > 0 ? Math.round((marginValue / costPrice) * 100) : 0;

  const lastLookedUpBarcodeRef = useRef<string>('');

  // Initialize or reset when opening modal
  useEffect(() => {
    if (isOpen) {
      lastLookedUpBarcodeRef.current = '';
      if (editingProduct) {
        setBarcode(editingProduct.sku || '');
        setName(editingProduct.name || '');
        setBrand(editingProduct.brand || '');
        setCategory(editingProduct.category || 'cabelo');
        setProductType('RETAIL');
        setCostPrice(editingProduct.costPrice || 20);
        setSellingPrice(editingProduct.sellingPrice || 45);
        setStock(editingProduct.stock || 10);
        setMinStockAlert(editingProduct.minStockAlert || 3);
        setDescription(editingProduct.description || '');
        setImageUrl(editingProduct.imageUrl || '');
        setLookupMessage(null);

        // If newly opened with preloaded barcode and no name yet, trigger automatic lookup immediately
        if (editingProduct.sku && !editingProduct.name) {
          const cleanSku = normalizeBarcode(editingProduct.sku);
          if (cleanSku) {
            lastLookedUpBarcodeRef.current = cleanSku;
            handleLookupBarcode(cleanSku);
          }
        }
      } else {
        // Reset form for fresh product
        setBarcode('');
        setName('');
        setBrand('');
        setCategory('cabelo');
        setProductType('RETAIL');
        setSize('');
        setUnit('ml');
        setCostPrice(20);
        setSellingPrice(45);
        setStock(10);
        setMinStockAlert(3);
        setDescription('');
        setImageUrl('');
        setSupplierName('');
        setLookupMessage(null);
      }
    }
  }, [isOpen, editingProduct]);

  // Debounced Auto-Lookup when user finishes typing or pasting an 8, 12, 13, or 14-digit barcode
  useEffect(() => {
    if (!isOpen || isSearching) return;
    // Allow auto-lookup if editingProduct is null OR if editingProduct has no name yet (new product)
    if (editingProduct && editingProduct.name) return;

    const clean = normalizeBarcode(barcode);
    if (!clean) return;

    // Trigger auto-lookup if user entered standard length (8, 12, 13, 14 digits)
    if ([8, 12, 13, 14].includes(clean.length) && clean !== lastLookedUpBarcodeRef.current) {
      const timer = setTimeout(() => {
        if (clean !== lastLookedUpBarcodeRef.current) {
          lastLookedUpBarcodeRef.current = clean;
          handleLookupBarcode(clean);
        }
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [barcode, isOpen, isSearching, editingProduct]);

  if (!isOpen) return null;

  // Execute barcode lookup with API / catalog fallback
  const handleLookupBarcode = async (codeToSearch: string) => {
    const clean = normalizeBarcode(codeToSearch);
    if (!clean) return;

    setBarcode(clean);
    setIsSearching(true);
    setSearchResults([]);
    setLookupMessage({ text: '🔍 Buscando dados do produto nas bases mundiais e catálogo oficial...', type: 'info' });

    try {
      // 1. Try server API endpoint first
      let data: any = null;
      try {
        const response = await fetch('/api/products/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ barcode: clean })
        });
        if (response.ok) {
          data = await response.json();
        }
      } catch (apiErr) {
        console.warn('API endpoint failed, falling back to direct client lookup:', apiErr);
      }

      // 2. Direct client fallback if API failed
      if (!data) {
        data = await lookupProductByBarcode(clean);
      }

      if (data && data.found && (data.product || (data.candidates && data.candidates.length > 0))) {
        const candidates = data.candidates && data.candidates.length > 0 ? data.candidates : [data.product];
        const p = candidates[0];

        // Fill fields with primary match
        setName(p.name || '');
        if (p.brand) setBrand(p.brand);
        if (p.imageUrl) setImageUrl(p.imageUrl);
        if (p.description) setDescription(p.description);
        if (p.size) setSize(String(p.size));
        if (p.unit) setUnit(p.unit);

        // Map category if match
        const lowerCat = String(p.category || '').toLowerCase();
        const lowerName = String(p.name || '').toLowerCase();

        if (
          lowerCat.includes('food') ||
          lowerCat.includes('alimento') ||
          lowerCat.includes('bebida') ||
          lowerCat.includes('latic') ||
          lowerCat.includes('leite') ||
          lowerCat.includes('manteiga') ||
          lowerCat.includes('dairy') ||
          lowerCat.includes('beverage') ||
          lowerCat.includes('refrigerante') ||
          lowerName.includes('leite') ||
          lowerName.includes('manteiga') ||
          lowerName.includes('café') ||
          lowerName.includes('refrigerante') ||
          lowerName.includes('coca')
        ) {
          setCategory('alimentos_bebidas');
        } else if (lowerCat.includes('barba')) {
          setCategory('barba');
        } else if (lowerCat.includes('unha') || lowerCat.includes('esmalte')) {
          setCategory('unhas');
        } else if (lowerCat.includes('pele') || lowerCat.includes('estet') || lowerCat.includes('facial') || lowerCat.includes('skin')) {
          setCategory('skincare');
        } else if (lowerCat.includes('acessorio') || lowerCat.includes('descartavel')) {
          setCategory('acessorios');
        } else {
          setCategory('cabelo');
        }

        const sourceLabel =
          data.source === 'catalog'
            ? 'Catálogo Nativo Verificado'
            : data.source === 'open_food_facts'
            ? 'Open Food Facts'
            : data.source === 'open_beauty_facts'
            ? 'Open Beauty Facts'
            : data.source === 'open_products_facts'
            ? 'Open Products Facts'
            : data.source === 'gemini_ai'
            ? 'Extração Visual IA'
            : 'UPCitemdb Global';

        const sourcesSummary = data.sources && data.sources.length > 0
          ? data.sources.map((s) => s.sourceLabel).join(', ')
          : sourceLabel;

        // If there's a conflict or multiple distinct candidates
        if (data.isConflict || candidates.length > 1) {
          setSearchResults(candidates);
          setLookupMessage({
            text: `Atenção: Foram encontrados ${candidates.length} registros/produtos para este código (${clean}) nas fontes consultadas (${sourcesSummary}). Preenchemos com "${p.name}". Se for outro item, escolha na lista abaixo.`,
            type: 'info',
            source: data.source
          });
        } else {
          const confidenceText = data.confidence === 'HIGH' ? '✓ Alta confiança' : '✓ Identificado';
          setLookupMessage({
            text: `${confidenceText} via ${sourcesSummary}! Verifique e ajuste os dados se necessário.`,
            type: 'success',
            source: data.source
          });
        }
      } else {
        setLookupMessage({
          text: data?.message || 'Código não indexado nas bases públicas abertas. Você pode preencher os campos abaixo normalmente ou tirar foto com IA.',
          type: 'warning',
          source: 'manual'
        });
      }
    } catch (err: any) {
      console.error('Error during product lookup:', err);
      setLookupMessage({
        text: 'Não foi possível consultar as bases externas agora. Preencha os dados manualmente.',
        type: 'warning',
        source: 'manual'
      });
    } finally {
      setIsSearching(false);
    }
  };

  // Search products by name, keyword or barcode
  const handleUniversalSearch = async (queryText: string) => {
    const raw = queryText.trim();
    if (!raw) return;

    // Check if query is primarily a numeric barcode
    const digitsOnly = raw.replace(/\D/g, '');
    const isBarcodeQuery = digitsOnly.length >= 6 && digitsOnly.length / raw.length > 0.6;

    if (isBarcodeQuery) {
      setSearchResults([]);
      handleLookupBarcode(digitsOnly);
      return;
    }

    // Text / Name search
    setIsKeywordSearching(true);
    setSearchResults([]);
    setLookupMessage({ text: `🔍 Buscando produtos com o termo "${raw}" no catálogo global...`, type: 'info' });

    try {
      const response = await fetch(`/api/products/search?q=${encodeURIComponent(raw)}`);
      if (response.ok) {
        const data = await response.json();
        if (data.results && data.results.length > 0) {
          setSearchResults(data.results);
          setLookupMessage({
            text: `Encontramos ${data.results.length} produto(s) correspondente(s). Clique no item desejado abaixo para preencher.`,
            type: 'success'
          });
        } else {
          setSearchResults([]);
          setLookupMessage({
            text: `Nenhum produto encontrado para "${raw}". Digite o código de barras exato ou preencha os dados manualmente.`,
            type: 'warning'
          });
        }
      }
    } catch (err) {
      console.warn('Error searching products by keyword:', err);
    } finally {
      setIsKeywordSearching(false);
    }
  };

  const handleSelectSearchResult = (item: any) => {
    if (item.barcode) setBarcode(item.barcode);
    if (item.name) setName(item.name);
    if (item.brand) setBrand(item.brand);
    if (item.imageUrl) setImageUrl(item.imageUrl);
    if (item.description) setDescription(item.description);
    if (item.size) setSize(String(item.size));
    if (item.unit) setUnit(item.unit);

    const lowerCat = String(item.category || '').toLowerCase();
    if (
      lowerCat.includes('food') ||
      lowerCat.includes('alimento') ||
      lowerCat.includes('bebida') ||
      lowerCat.includes('latic') ||
      lowerCat.includes('leite') ||
      lowerCat.includes('manteiga')
    ) {
      setCategory('alimentos_bebidas');
    } else if (lowerCat.includes('barba')) {
      setCategory('barba');
    } else if (lowerCat.includes('unha') || lowerCat.includes('esmalte')) {
      setCategory('unhas');
    } else if (lowerCat.includes('pele') || lowerCat.includes('facial') || lowerCat.includes('skin')) {
      setCategory('skincare');
    } else if (lowerCat.includes('acessorio')) {
      setCategory('acessorios');
    } else {
      setCategory('cabelo');
    }

    setSearchResults([]);
    setLookupMessage({
      text: `✓ Dados de "${item.name}" carregados com sucesso! Ajuste os preços de venda e estoque.`,
      type: 'success',
      source: item.source
    });
  };

  const handleBarcodeDetected = (scannedCode: string, directProduct?: any) => {
    setIsScanning(false);
    if (directProduct && directProduct.name) {
      setBarcode(scannedCode);
      setName(directProduct.name || '');
      if (directProduct.brand) setBrand(directProduct.brand);
      if (directProduct.imageUrl) setImageUrl(directProduct.imageUrl);
      if (directProduct.description) setDescription(directProduct.description);
      if (directProduct.size) setSize(String(directProduct.size));
      if (directProduct.unit) setUnit(directProduct.unit);
      
      const lowerCat = String(directProduct.category || '').toLowerCase();
      if (lowerCat.includes('alimento') || lowerCat.includes('bebida') || lowerCat.includes('leite') || lowerCat.includes('manteiga')) {
        setCategory('alimentos_bebidas');
      } else if (lowerCat.includes('barba')) {
        setCategory('barba');
      } else if (lowerCat.includes('unha')) {
        setCategory('unhas');
      } else if (lowerCat.includes('skin') || lowerCat.includes('pele')) {
        setCategory('skincare');
      } else if (lowerCat.includes('acessorio')) {
        setCategory('acessorios');
      } else {
        setCategory('cabelo');
      }

      setLookupMessage({
        text: `✓ Código ${scannedCode} e dados identificados com sucesso via Inteligência Artificial!`,
        type: 'success',
        source: 'gemini_ai'
      });
      return;
    }
    handleLookupBarcode(scannedCode);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || sellingPrice <= 0) {
      alert('Por favor, informe o nome do produto e o preço de venda.');
      return;
    }

    const cleanBarcode = normalizeBarcode(barcode) || `PRD-${Date.now().toString().slice(-6)}`;
    const finalProductId = editingProduct ? editingProduct.id : `prod-${cleanBarcode}`;

    const formattedProduct: Product = {
      id: finalProductId,
      name: name.trim(),
      category,
      sku: cleanBarcode,
      costPrice: Math.max(0, Number(costPrice) || 0),
      sellingPrice: Math.max(0, Number(sellingPrice) || 0),
      stock: Math.max(0, Number(stock) || 0),
      minStockAlert: Math.max(0, Number(minStockAlert) || 0),
      brand: brand.trim(),
      description: description.trim(),
      imageUrl: imageUrl.trim()
    };

    const catalogData: Partial<ProductCatalogDocument> = {
      barcode: cleanBarcode,
      name: name.trim(),
      brand: brand.trim(),
      category,
      imageUrl: imageUrl.trim(),
      description: description.trim(),
      size: size ? Number(size) : undefined,
      unit,
      source: lookupMessage?.source === 'catalog' ? 'manual' : (lookupMessage?.source as any) || 'manual'
    };

    onSaveProduct({
      product: formattedProduct,
      catalogData,
      initialMovementReason: editingProduct ? undefined : 'Estoque Inicial / Cadastro de Produto'
    });

    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col text-white my-auto max-h-[92vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/60 sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  {editingProduct ? 'Editar Produto' : 'Cadastrar Produto'}
                  <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2.5 py-0.5 rounded-full font-bold border border-amber-500/30">
                    Qualquer Produto Comercial
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {editingProduct ? 'Atualize as informações comerciais' : 'Escanear com a câmera, digitar código ou cadastrar manualmente'}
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

          {/* Form Content */}
          <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
            {/* Barcode & Universal Search Box */}
            <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-amber-400" />
                  Código de Barras ou Nome do Produto
                </label>
                <button
                  type="button"
                  onClick={() => setIsScanning(true)}
                  className="bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95"
                >
                  <Camera className="w-4 h-4" />
                  <span>Escanear com a Câmera</span>
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleUniversalSearch(barcode);
                    }
                  }}
                  placeholder="Digite o código EAN (ex: 7891000100103) ou nome do produto..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-amber-300 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  disabled={!barcode || isSearching || isKeywordSearching}
                  onClick={() => handleUniversalSearch(barcode)}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-colors disabled:opacity-50 flex items-center gap-1.5 border border-slate-700"
                >
                  {isSearching || isKeywordSearching ? (
                    <span className="w-4 h-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Search className="w-4 h-4 text-amber-400" />
                  )}
                  <span>Buscar</span>
                </button>
              </div>

              {/* Quick Test Barcode Buttons */}
              <div className="pt-1">
                <span className="text-[11px] text-slate-400 block mb-1.5">
                  Exemplos rápidos para testar busca automática:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '✨ Óleo Limpeza Principia', code: '0609963220595' },
                    { label: '🧴 Reconstrutor Truss', code: '7898625791556' },
                    { label: '💈 Pomada Matte Keune', code: '7899706180764' },
                    { label: '💧 Ampola Alfaparf', code: '7899884225547' },
                    { label: '💄 Carmed Labial', code: '7897947621756' }
                  ].map((sample) => (
                    <button
                      key={sample.code}
                      type="button"
                      onClick={() => {
                        setBarcode(sample.code);
                        handleLookupBarcode(sample.code);
                      }}
                      className="text-[10px] bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-amber-300 px-2.5 py-1 rounded-lg border border-slate-800 transition-colors"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Results / Multi-Product Candidate Selection Dropdown */}
              {searchResults.length > 0 && (
                <div className="bg-slate-900/95 border border-amber-400/60 rounded-2xl p-3.5 space-y-2.5 max-h-72 overflow-y-auto shadow-xl ring-1 ring-amber-400/20">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      <span className="text-xs font-bold text-amber-300">
                        {searchResults.length > 1 ? `Produtos Encontrados (${searchResults.length})` : 'Produto Encontrado'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">
                      Toque no produto correto para carregar
                    </span>
                  </div>
                  <div className="space-y-2">
                    {searchResults.map((res, idx) => (
                      <div
                        key={`${res.barcode || 'res'}-${idx}`}
                        onClick={() => handleSelectSearchResult(res)}
                        className="p-2.5 bg-slate-950 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-400 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] group shadow-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {res.imageUrl ? (
                            <img
                              src={res.imageUrl}
                              alt={res.name}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 object-cover rounded-lg bg-slate-800 shrink-0 border border-slate-700"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 shrink-0 border border-slate-700">
                              <Package className="w-5 h-5" />
                            </div>
                          )}
                          <div className="truncate">
                            <p className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors truncate">
                              {res.name}
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                              {res.brand && (
                                <span className="text-amber-400 font-medium bg-amber-400/10 px-1.5 py-0.2 rounded">
                                  {res.brand}
                                </span>
                              )}
                              {res.category && <span className="text-slate-500">• {res.category}</span>}
                              {res.size && (
                                <span className="text-slate-400">
                                  • {res.size}
                                  {res.unit || ''}
                                </span>
                              )}
                              {res.barcode && (
                                <span className="font-mono text-[10px] text-slate-500">• {res.barcode}</span>
                              )}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-[11px] bg-amber-500 text-slate-950 font-bold px-3 py-1 rounded-lg shrink-0 shadow hover:bg-amber-400 transition-all flex items-center gap-1"
                        >
                          <span>Usar este</span>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Status Lookup Feedback */}
              {lookupMessage && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                    lookupMessage.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : lookupMessage.type === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                  }`}
                >
                  {lookupMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : lookupMessage.type === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-blue-400 shrink-0 mt-0.5 animate-spin" />
                  )}
                  <div className="leading-relaxed">{lookupMessage.text}</div>
                </div>
              )}
            </div>

            {/* Product Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome do Produto *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Leite Integral Ninho 1L, Pomada Modeladora, etc."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Marca / Fabricante
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Ex: Nestlé, Aviação, Truss, L'Oréal..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="cabelo">Tratamento & Cabelo</option>
                  <option value="barba">Barbearia & Barba</option>
                  <option value="unhas">Unhas & Esmaltação</option>
                  <option value="skincare">Skincare & Facial</option>
                  <option value="alimentos_bebidas">Alimentos & Bebidas (Café, Leite, Manteiga, Lanches)</option>
                  <option value="acessorios">Acessórios & Descartáveis</option>
                  <option value="outros">Outros / Geral</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tipo de Destinação
                </label>
                <select
                  value={productType}
                  onChange={(e) => setProductType(e.target.value as ProductType)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="RETAIL">Venda ao Cliente (Revenda / PDV)</option>
                  <option value="PROFESSIONAL">Uso Profissional no Salão</option>
                  <option value="CONSUMABLE">Consumo / Insumo Interno / Copa</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Volume / Peso
                  </label>
                  <input
                    type="number"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="Ex: 200, 1000..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="w-24">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Unidade
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="ml">ml</option>
                    <option value="l">L</option>
                    <option value="g">g</option>
                    <option value="kg">kg</option>
                    <option value="un">un</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Pricing & Commercial Margin Card */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-4 h-4" />
                Preços & Lucratividade
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Preço de Custo (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={costPrice}
                    onChange={(e) => setCostPrice(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Preço de Venda (R$) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    required
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-center">
                  <span className="text-[10px] text-slate-400 font-semibold block">Margem de Lucro</span>
                  <span className="text-sm font-bold text-emerald-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    +{marginPercent}% ({formatCurrency(marginValue)})
                  </span>
                </div>
              </div>
            </div>

            {/* Initial Stock & Threshold Alerts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                  <Boxes className="w-3.5 h-3.5 text-amber-400" />
                  Estoque Inicial
                </label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Alerta de Estoque Mínimo
                </label>
                <input
                  type="number"
                  min={1}
                  value={minStockAlert}
                  onChange={(e) => setMinStockAlert(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Description / Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Descrição ou Instruções de Uso
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Armazenar sob refrigeração / Modo de aplicação nos fios..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-amber-500/20 transition-all active:scale-95"
              >
                {editingProduct ? 'Salvar Alterações' : 'Cadastrar Produto'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Barcode Camera Scanner */}
      {isScanning && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() => setIsScanning(false)}
        />
      )}
    </>
  );
};
