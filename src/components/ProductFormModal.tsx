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
  ShoppingBag,
  Sparkle,
  Image as ImageIcon,
  Link as LinkIcon,
  Trash2,
  ExternalLink,
  Images
} from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { ProductCatalogDocument, ProductType } from '../lib/products/types';
import { normalizeBarcode } from '../lib/products/barcode';
import { findDuplicateProductByBarcode } from '../utils/productDuplicate';
import { lookupProductByBarcode } from '../lib/products/lookup';
import { searchProductsByKeyword } from '../lib/products/search';
import { fetchCatalogProductFromFirestore, saveCatalogProductToFirestore } from '../utils/firebaseSync';
import { formatCurrency } from '../utils/storage';
import { BarcodeScanner } from './BarcodeScanner';
import { MoneyInput, IntegerInput } from './NumericInputs';
import { compressImageFile } from '../utils/imageUtils';
import { sanitizeProductImageUrl } from '../lib/products/productImage';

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
  existingProducts?: Product[];
  isEditingExisting?: boolean;
  onEditExisting?: (product: Product) => void;
  onAddStockToExisting?: (product: Product, quantity: number) => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSaveProduct,
  editingProduct,
  salonId = 'default',
  existingProducts = [],
  isEditingExisting = false,
  onEditExisting,
  onAddStockToExisting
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

  // Form Fields - Initialized empty for new products
  const [name, setName] = useState<string>('');
  const [brand, setBrand] = useState<string>('');
  const [category, setCategory] = useState<ProductCategory>('cabelo');
  const [productType, setProductType] = useState<ProductType>('RETAIL');
  const [size, setSize] = useState<string>('');
  const [unit, setUnit] = useState<'ml' | 'l' | 'g' | 'kg' | 'un'>('ml');
  const [costPrice, setCostPrice] = useState<number | ''>('');
  const [sellingPrice, setSellingPrice] = useState<number | ''>('');
  const [stock, setStock] = useState<number | ''>('');
  const [minStockAlert, setMinStockAlert] = useState<number | ''>('');
  const [description, setDescription] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [supplierName, setSupplierName] = useState<string>('');
  const [duplicateProduct, setDuplicateProduct] = useState<Product | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<string>('');
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Foto tirada na hora ou da galeria: comprime e guarda no próprio
  // cadastro (data URL), sem inventar link externo.
  const handleProductPhoto = async (file: File | null) => {
    if (!file) return;
    setPhotoError('');
    setIsProcessingPhoto(true);
    try {
      const dataUrl = await compressImageFile(file, 800, 800, 0.8);
      setImageUrl(dataUrl);
    } catch {
      setPhotoError('Não consegui usar essa foto. Tente outra imagem.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  // Calculations
  const numCost = typeof costPrice === 'number' ? costPrice : Number(costPrice) || 0;
  const numSelling = typeof sellingPrice === 'number' ? sellingPrice : Number(sellingPrice) || 0;
  const marginValue = Math.max(0, numSelling - numCost);
  const marginPercent = numCost > 0 ? Math.round((marginValue / numCost) * 100) : 0;

  const lastLookedUpBarcodeRef = useRef<string>('');

  // Helper to map beauty category safely
  const mapBeautyCategory = (rawCat: string, rawName: string): ProductCategory => {
    const text = `${rawCat} ${rawName}`.toLowerCase();
    if (text.includes('barba') || text.includes('shave') || text.includes('barber') || text.includes('navalha')) {
      return 'barba';
    }
    if (text.includes('unha') || text.includes('esmalte') || text.includes('manicure') || text.includes('pedicure') || text.includes('cutic')) {
      return 'unhas';
    }
    if (text.includes('pele') || text.includes('estet') || text.includes('facial') || text.includes('skin') || text.includes('serum') || text.includes('sérum') || text.includes('protetor')) {
      return 'skincare';
    }
    if (text.includes('acessorio') || text.includes('descartavel') || text.includes('toalha') || text.includes('capa') || text.includes('pente') || text.includes('escova') || text.includes('tesoura')) {
      return 'acessorios';
    }
    return 'cabelo';
  };

  // Initialize or reset when opening modal
  useEffect(() => {
    if (isOpen) {
      setDuplicateProduct(null);
      lastLookedUpBarcodeRef.current = '';
      if (editingProduct) {
        setBarcode(editingProduct.sku || '');
        setName(editingProduct.name || '');
        setBrand(editingProduct.brand || '');
        setCategory(editingProduct.category || 'cabelo');
        setProductType('RETAIL');
        setCostPrice(editingProduct.costPrice !== undefined && editingProduct.costPrice !== null ? editingProduct.costPrice : '');
        setSellingPrice(editingProduct.sellingPrice !== undefined && editingProduct.sellingPrice !== null ? editingProduct.sellingPrice : '');
        setStock(editingProduct.stock !== undefined && editingProduct.stock !== null ? editingProduct.stock : '');
        setMinStockAlert(editingProduct.minStockAlert !== undefined && editingProduct.minStockAlert !== null ? editingProduct.minStockAlert : '');
        setDescription(editingProduct.description || '');
        setImageUrl(sanitizeProductImageUrl(editingProduct.imageUrl));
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
        // Reset form for fresh product - All value/stock fields empty
        setBarcode('');
        setName('');
        setBrand('');
        setCategory('cabelo');
        setProductType('RETAIL');
        setSize('');
        setUnit('ml');
        setCostPrice('');
        setSellingPrice('');
        setStock('');
        setMinStockAlert('');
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
    if (editingProduct && editingProduct.name) return;

    const clean = normalizeBarcode(barcode);
    if (!clean) return;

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
    setLookupMessage({ text: '🔍 Buscando dados do produto de beleza no catálogo oficial e bases mundiais...', type: 'info' });

    try {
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

      if (!data) {
        data = await lookupProductByBarcode(clean, fetchCatalogProductFromFirestore, saveCatalogProductToFirestore);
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

        // Map beauty category
        setCategory(mapBeautyCategory(p.category || '', p.name || ''));

        const sourceLabel =
          data.source === 'catalog'
            ? 'Catálogo de Beleza Verificado'
            : data.source === 'open_beauty_facts'
            ? 'Open Beauty Facts'
            : data.source === 'open_products_facts'
            ? 'Open Products Facts'
             : data.source === 'si5_global'
            ? 'SI5 Global (Brasil)'
            : data.source === 'cosmos'
            ? 'Bluesoft Cosmos (Brasil)'
            : data.source === 'pesquisagtin'
            ? 'PesquisaGTIN (Brasil)'
            : data.source === 'ean_db'
            ? 'EAN-DB'
            : data.source === 'gemini_ai'
            ? 'Identificação IA'
            : 'Base Global GS1';

        const sourcesSummary = data.sources && data.sources.length > 0
          ? data.sources.map((s: any) => s.sourceLabel).join(', ')
          : sourceLabel;

        if (data.isConflict || candidates.length > 1) {
          setSearchResults(candidates);
          setLookupMessage({
            text: `Foram encontrados ${candidates.length} produtos para este código (${clean}) em ${sourcesSummary}. Preenchemos com "${p.name}". Se for outro item, selecione abaixo.`,
            type: 'info',
            source: data.source
          });
        } else {
          const confidenceText = data.confidence === 'HIGH' ? '✓ Alta precisão' : '✓ Identificado';
          setLookupMessage({
            text: `${confidenceText} via ${sourcesSummary}! Insira os valores de custo, venda e estoque.`,
            type: 'success',
            source: data.source
          });
        }
      } else {
        setLookupMessage({
          text: data?.message || 'Código não encontrado automaticamente. Preencha os dados do produto ou capture uma foto com IA.',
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

    const digitsOnly = raw.replace(/\D/g, '');
    const isBarcodeQuery = digitsOnly.length >= 6 && digitsOnly.length / raw.length > 0.6;

    if (isBarcodeQuery) {
      setSearchResults([]);
      handleLookupBarcode(digitsOnly);
      return;
    }

    setIsKeywordSearching(true);
    setSearchResults([]);
    setLookupMessage({ text: `🔍 Buscando produtos de beleza com "${raw}" no catálogo...`, type: 'info' });

    try {
      const response = await fetch(`/api/products/search?q=${encodeURIComponent(raw)}`);
      const data = response.ok ? await response.json().catch(() => null) : null;
      if (!data || !Array.isArray(data.results)) throw new Error('sem rota de busca');
      {
        if (data.results && data.results.length > 0) {
          setSearchResults(data.results);
          setLookupMessage({
            text: `Encontramos ${data.results.length} produto(s). Clique no item desejado abaixo para preencher os dados.`,
            type: 'success'
          });
        } else {
          setSearchResults([]);
          setLookupMessage({
            text: `Nenhum produto encontrado para "${raw}". Digite o código de barras exato ou preencha manualmente.`,
            type: 'warning'
          });
        }
      }
    } catch (err) {
      // Na Vercel não há /api/products/search (só no server.ts): busca
      // direto nas bases abertas pelo navegador em vez de falhar calado.
      try {
        const results = await searchProductsByKeyword(raw);
        setSearchResults(results);
        setLookupMessage(results.length > 0
          ? { text: `Encontramos ${results.length} produto(s). Clique no item desejado abaixo para preencher os dados.`, type: 'success' }
          : { text: `Nenhum produto encontrado para "${raw}". Digite o código de barras exato ou preencha manualmente.`, type: 'warning' });
      } catch { console.warn('Error searching products by keyword:', err); }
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

    setCategory(mapBeautyCategory(item.category || '', item.name || ''));

    setSearchResults([]);
    setLookupMessage({
      text: `✓ Dados de "${item.name}" carregados com sucesso! Informe o preço de venda e estoque.`,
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
      
      setCategory(mapBeautyCategory(directProduct.category || '', directProduct.name || ''));

      setLookupMessage({
        text: `✓ Código ${scannedCode} e cosmético identificados com sucesso via Inteligência Artificial!`,
        type: 'success',
        source: 'gemini_ai'
      });
      return;
    }
    handleLookupBarcode(scannedCode);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || numSelling <= 0) {
      alert('Por favor, informe o nome do produto e o preço de venda.');
      return;
    }

    const cleanBarcode = normalizeBarcode(barcode) || `PRD-${Date.now().toString().slice(-6)}`;

    // EAN já cadastrado: nunca sobrescrever o produto existente
    // (o id novo seria prod-{EAN}, igual ao dele, e o Firestore
    // grava por id). Bloqueia e oferece editar ou somar estoque.
    const duplicate = findDuplicateProductByBarcode(
      existingProducts,
      cleanBarcode,
      isEditingExisting ? editingProduct?.id : null
    );
    if (duplicate) {
      setDuplicateProduct(duplicate);
      return;
    }
    const finalProductId = editingProduct ? editingProduct.id : `prod-${cleanBarcode}`;

    const formattedProduct: Product = {
      id: finalProductId,
      name: name.trim(),
      category,
      sku: cleanBarcode,
      costPrice: costPrice === '' ? 0 : Math.max(0, Number(costPrice)),
      sellingPrice: Math.max(0, numSelling),
      stock: stock === '' ? 0 : Math.max(0, Number(stock)),
      minStockAlert: minStockAlert === '' ? 0 : Math.max(0, Number(minStockAlert)),
      brand: brand.trim(),
      description: description.trim(),
      imageUrl: sanitizeProductImageUrl(imageUrl)
    };

    const catalogData: Partial<ProductCatalogDocument> = {
      barcode: cleanBarcode,
      name: name.trim(),
      brand: brand.trim(),
      category,
      imageUrl: sanitizeProductImageUrl(imageUrl),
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
        <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col text-white my-auto max-h-[92dvh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/60 sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  {editingProduct ? 'Editar Produto de Beleza' : 'Cadastrar Produto de Beleza'}
                  <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2.5 py-0.5 rounded-full font-bold border border-amber-500/30">
                    Cosméticos & Salão
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {editingProduct ? 'Atualize as informações comerciais e estoque' : 'Escanear código de barras, buscar produto ou cadastrar manualmente'}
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
            {duplicateProduct && (
              <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-4 space-y-3" role="alert">
                <p className="text-sm font-bold text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Já existe produto com esse código de barras
                </p>
                <p className="text-xs text-slate-300">
                  “{duplicateProduct.name}” já está cadastrado com o código {duplicateProduct.sku || barcode}.
                  Salvar como novo substituiria nome, preço e estoque dele, por isso o cadastro foi bloqueado.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onEditExisting?.(duplicateProduct)}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-2 rounded-xl text-xs"
                  >
                    Editar o existente
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddStockToExisting?.(duplicateProduct, stock === '' ? 0 : Math.max(0, Number(stock)))}
                    className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs border border-slate-600"
                  >
                    Somar ao estoque dele
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuplicateProduct(null)}
                    className="text-slate-300 font-bold px-3.5 py-2 rounded-xl text-xs border border-slate-700"
                  >
                    Voltar e corrigir o código
                  </button>
                </div>
              </div>
            )}
            {/* Barcode & Universal Search Box */}
            <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-amber-400" />
                  Código de Barras ou Nome do Cosmético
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

              <div className="flex flex-col sm:flex-row gap-2">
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
                  placeholder="Código EAN ou nome do produto"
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
                  Exemplos rápidos de cosméticos para testar:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '✨ Óleo Limpeza Principia', code: '0609963220595' },
                    { label: '🧴 Reconstrutor Truss Uso Obrigatório', code: '7898625791556' },
                    { label: '💈 Pomada Matte Keune', code: '7899706180764' },
                    { label: '💧 Ampola Alfaparf Semi Di Lino', code: '7899884225547' },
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
                  Nome do Produto / Cosmético *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Shampoo Reconstrutor 500ml"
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
                  placeholder="Ex: Truss, Keune, Wella"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Categoria de Beleza
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="cabelo">Tratamento & Cabelos</option>
                  <option value="barba">Barbearia & Barba</option>
                  <option value="unhas">Unhas & Esmaltação</option>
                  <option value="skincare">Skincare & Facial</option>
                  <option value="acessorios">Acessórios & Descartáveis</option>
                  <option value="outros">Outros Cosméticos / Cuidados</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Destinação no Salão
                </label>
                <select
                  value={productType}
                  onChange={(e) => setProductType(e.target.value as ProductType)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="RETAIL">Venda ao Cliente (Revenda / PDV)</option>
                  <option value="PROFESSIONAL">Uso Profissional no Salão</option>
                  <option value="CONSUMABLE">Consumo / Insumo Interno do Salão (Lavatório / Bancada)</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Volume / Peso
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={size}
                    onFocus={(e) => { if (size === '0') setSize(''); else e.target.select(); }}
                    onChange={(e) => setSize(e.target.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, ''))}
                    placeholder="Ex: 250, 500, 1000..."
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

            {/* Product Image Preview & URL Field */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4" />
                  Imagem Principal do Produto
                </h4>
                {imageUrl && (
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Foto Vinculada
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
                {imageUrl ? (
                  <div className="relative group shrink-0">
                    <img
                      src={imageUrl}
                      alt={name || 'Produto'}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-amber-500/40 bg-slate-900 shadow-md"
                      onError={(e) => {
                        (e.target as HTMLElement).style.opacity = '0.4';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-all"
                      title="Remover imagem"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-900 border border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500 shrink-0">
                    <ImageIcon className="w-6 h-6 mb-1 text-slate-600" />
                    <span className="text-[9px] font-bold">Sem Foto</span>
                  </div>
                )}

                <div className="flex-1 w-full space-y-2">
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => { handleProductPhoto(e.target.files?.[0] || null); e.target.value = ''; }}
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => { handleProductPhoto(e.target.files?.[0] || null); e.target.value = ''; }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isProcessingPhoto}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-sm"
                    >
                      <Camera className="w-4 h-4" />
                      {isProcessingPhoto ? 'Processando foto...' : imageUrl ? 'Trocar foto (câmera)' : 'Tirar foto do produto'}
                    </button>
                    <button
                      type="button"
                      disabled={isProcessingPhoto}
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-600"
                    >
                      <Images className="w-4 h-4" />
                      Escolher da galeria
                    </button>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="flex items-center gap-1.5 bg-rose-600/15 hover:bg-rose-600/25 text-rose-300 text-xs font-bold px-3.5 py-2.5 rounded-xl border border-rose-500/40"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remover foto
                      </button>
                    )}
                  </div>
                  {photoError && <p className="text-[11px] font-semibold text-rose-300">{photoError}</p>}
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Ou URL da Foto do Produto
                  </label>
                  <div className="relative">
                    <input
                      type="url"
                      value={imageUrl.startsWith('data:') ? '' : imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder={imageUrl.startsWith('data:') ? 'Foto tirada/enviada — salva no cadastro' : 'Link da foto do produto'}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-8 pr-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {imageUrl
                      ? 'Esta imagem é salva e exibida no catálogo de estoque, PDV e relatórios.'
                      : 'Sem foto na busca? Tire uma foto do produto ou escolha da galeria; ela fica salva no cadastro.'}
                  </p>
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
                  <MoneyInput
                    placeholder="0,00"
                    value={costPrice}
                    onChange={setCostPrice}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Preço de Venda (R$) *
                  </label>
                  <MoneyInput
                    required
                    placeholder="0,00"
                    value={sellingPrice}
                    onChange={setSellingPrice}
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
                <IntegerInput
                  min={0}
                  placeholder="0"
                  value={stock}
                  onChange={setStock}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Alerta de Estoque Mínimo
                </label>
                <IntegerInput
                  min={0}
                  placeholder="0"
                  value={minStockAlert}
                  onChange={setMinStockAlert}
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
                placeholder="Observações do produto"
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

