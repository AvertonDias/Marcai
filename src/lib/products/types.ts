export type BarcodeType =
  | 'EAN13'
  | 'EAN8'
  | 'UPC'
  | 'GTIN14'
  | 'UNKNOWN';

export type ProductSource =
  | 'catalog'
  | 'user_products'
  | 'open_food_facts'
  | 'open_beauty_facts'
  | 'open_products_facts'
  | 'upcitemdb'
  | 'si5_global'
  | 'cosmos'
  | 'pesquisagtin'
  | 'ean_db'
  | 'web_search'
  | 'gemini_ai'
  | 'manual';

export type LookupConfidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'CONFLICT';

export interface ProductSourceInfo {
  source: ProductSource;
  sourceLabel: string;
  found: boolean;
  name?: string;
  brand?: string;
  category?: string;
  imageUrl?: string;
  syncAt: string;
  sourceUrl?: string;
}

export interface ProductCatalogDocument {
  barcode: string;
  gtin?: string;
  barcodeType: BarcodeType;
  name: string;
  brand?: string;
  category?: string;
  subcategory?: string;
  description?: string;
  size?: number;
  unit?: 'ml' | 'l' | 'g' | 'kg' | 'un';
  imageUrl?: string;
  source: ProductSource;
  sources?: ProductSourceInfo[];
  sourceData?: Record<string, any>;
  confidence?: LookupConfidence;
  sourceProductUrl?: string;
  verified: boolean;
  lastExternalSyncAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProductType =
  | 'RETAIL'
  | 'PROFESSIONAL'
  | 'CONSUMABLE'
  | 'OTHER';

export interface EstablishmentProductDocument {
  barcode: string;
  catalogProductId: string;
  productType: ProductType;
  salePrice: number;
  costPrice?: number;
  stock: number;
  minimumStock: number;
  active: boolean;
  supplierId?: string;
  customName?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;

  // Joined/denormalized catalog data for fast UI rendering
  catalog?: ProductCatalogDocument;
}

export type StockMovementType =
  | 'IN'
  | 'OUT'
  | 'ADJUSTMENT'
  | 'LOSS'
  | 'RETURN';

export interface StockMovementDocument {
  id?: string;
  productId: string;
  barcode: string;
  type: StockMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  userId: string;
  createdAt: string;
}

export interface SupplierDocument {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  document?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductLookupResult {
  found: boolean;
  source?: ProductSource;
  barcode: string;
  product?: Partial<ProductCatalogDocument>;
  candidates?: Array<Partial<ProductCatalogDocument>>;
  sources?: ProductSourceInfo[];
  confidence?: LookupConfidence;
  isConflict?: boolean;
  message?: string;
}

