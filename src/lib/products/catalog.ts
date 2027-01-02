import { sanitizeProductImageUrl } from './productImage';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  runTransaction,
  limit
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ProductCatalogDocument,
  EstablishmentProductDocument,
  StockMovementDocument,
  StockMovementType,
  ProductType
} from './types';
import { normalizeBarcode } from './barcode';

/**
 * Fetch product from global productCatalog collection.
 */
export async function getGlobalCatalogProduct(barcode: string): Promise<ProductCatalogDocument | null> {
  const clean = normalizeBarcode(barcode);
  if (!clean) return null;

  try {
    const docRef = doc(db, 'productCatalog', clean);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as ProductCatalogDocument;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `productCatalog/${clean}`);
    return null;
  }
}

/**
 * Save / Cache product into global productCatalog collection.
 */
export async function saveGlobalCatalogProduct(catalogDoc: ProductCatalogDocument): Promise<void> {
  const clean = normalizeBarcode(catalogDoc.barcode);
  if (!clean) return;

  try {
    const docRef = doc(db, 'productCatalog', clean);
    await setDoc(docRef, {
      ...catalogDoc,
      barcode: clean,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `productCatalog/${clean}`);
  }
}

/**
 * Create or register an establishment product and log the initial IN stock movement atomically.
 */
export async function createEstablishmentProduct(params: {
  establishmentId: string;
  barcode: string;
  catalogData: Partial<ProductCatalogDocument>;
  salePrice: number;
  costPrice?: number;
  stock: number;
  minimumStock: number;
  productType: ProductType;
  supplierId?: string;
  customName?: string;
  userId: string;
}): Promise<{ success: boolean; product?: EstablishmentProductDocument; error?: string }> {
  const {
    establishmentId,
    barcode,
    catalogData,
    salePrice,
    costPrice,
    stock,
    minimumStock,
    productType,
    supplierId,
    customName,
    userId
  } = params;

  const cleanBarcode = normalizeBarcode(barcode);
  if (!cleanBarcode) {
    return { success: false, error: 'Código de barras inválido.' };
  }

  const now = new Date().toISOString();
  const establishmentProductRef = doc(db, 'establishments', establishmentId, 'products', cleanBarcode);
  const catalogRef = doc(db, 'productCatalog', cleanBarcode);
  const movementRef = doc(collection(db, 'establishments', establishmentId, 'stockMovements'));

  try {
    await runTransaction(db, async (transaction) => {
      // 1. Check if product already exists in this establishment
      const existingSnap = await transaction.get(establishmentProductRef);
      if (existingSnap.exists()) {
        throw new Error('Este produto já está cadastrado neste estabelecimento.');
      }

      // 2. Ensure catalog entry exists
      const catalogSnap = await transaction.get(catalogRef);
      if (!catalogSnap.exists()) {
        const fullCatalogDoc: ProductCatalogDocument = {
          barcode: cleanBarcode,
          gtin: cleanBarcode,
          barcodeType: catalogData.barcodeType || 'EAN13',
          name: catalogData.name || customName || 'Produto sem nome',
          brand: catalogData.brand || undefined,
          category: catalogData.category || 'Estética & Beleza',
          subcategory: catalogData.subcategory || undefined,
          description: catalogData.description || undefined,
          size: catalogData.size || undefined,
          unit: catalogData.unit || 'un',
          imageUrl: sanitizeProductImageUrl(catalogData.imageUrl || undefined),
          source: catalogData.source || 'manual',
          verified: false,
          createdAt: now,
          updatedAt: now
        };
        transaction.set(catalogRef, fullCatalogDoc);
      }

      // 3. Create establishment product document
      const establishmentDoc: EstablishmentProductDocument = {
        barcode: cleanBarcode,
        catalogProductId: cleanBarcode,
        productType: productType || 'RETAIL',
        salePrice: Number(salePrice) || 0,
        costPrice: costPrice !== undefined ? Number(costPrice) : undefined,
        stock: Math.max(0, Number(stock) || 0),
        minimumStock: Math.max(0, Number(minimumStock) || 0),
        active: true,
        supplierId: supplierId || undefined,
        customName: customName || undefined,
        createdBy: userId || 'system',
        updatedBy: userId || 'system',
        createdAt: now,
        updatedAt: now
      };
      transaction.set(establishmentProductRef, establishmentDoc);

      // 4. Record initial stock movement (IN) if stock > 0
      const initialStockQty = Math.max(0, Number(stock) || 0);
      if (initialStockQty > 0) {
        const initialMovement: StockMovementDocument = {
          productId: cleanBarcode,
          barcode: cleanBarcode,
          type: 'IN',
          quantity: initialStockQty,
          previousStock: 0,
          newStock: initialStockQty,
          reason: 'Estoque Inicial / Cadastro de Produto',
          userId: userId || 'system',
          createdAt: now
        };
        transaction.set(movementRef, initialMovement);
      }
    });

    return {
      success: true,
      product: {
        barcode: cleanBarcode,
        catalogProductId: cleanBarcode,
        productType,
        salePrice,
        costPrice,
        stock,
        minimumStock,
        active: true,
        supplierId,
        customName,
        createdBy: userId,
        updatedBy: userId,
        createdAt: now,
        updatedAt: now
      }
    };
  } catch (error: any) {
    console.error('Error creating establishment product:', error);
    return {
      success: false,
      error: error?.message || 'Falha ao salvar produto no estabelecimento.'
    };
  }
}

/**
 * Executes an atomic stock movement (IN, OUT, ADJUSTMENT, LOSS, RETURN), preventing negative stock.
 */
export async function executeStockMovement(params: {
  establishmentId: string;
  barcode: string;
  type: StockMovementType;
  quantity: number;
  reason?: string;
  userId: string;
}): Promise<{ success: boolean; previousStock?: number; newStock?: number; error?: string }> {
  const { establishmentId, barcode, type, quantity, reason, userId } = params;
  const cleanBarcode = normalizeBarcode(barcode);
  const qty = Math.abs(Number(quantity));

  if (!cleanBarcode) return { success: false, error: 'Código de barras inválido.' };
  if (qty <= 0 && type !== 'ADJUSTMENT') return { success: false, error: 'Quantidade deve ser maior que zero.' };

  const establishmentProductRef = doc(db, 'establishments', establishmentId, 'products', cleanBarcode);
  const movementRef = doc(collection(db, 'establishments', establishmentId, 'stockMovements'));
  const now = new Date().toISOString();

  try {
    let resultPrevStock = 0;
    let resultNewStock = 0;

    await runTransaction(db, async (transaction) => {
      const prodSnap = await transaction.get(establishmentProductRef);
      if (!prodSnap.exists()) {
        throw new Error('Produto não encontrado no estabelecimento.');
      }

      const prodData = prodSnap.data() as EstablishmentProductDocument;
      const currentStock = Number(prodData.stock) || 0;
      let nextStock = currentStock;

      if (type === 'IN' || type === 'RETURN') {
        nextStock = currentStock + qty;
      } else if (type === 'OUT' || type === 'LOSS') {
        if (currentStock < qty) {
          throw new Error(`Estoque insuficiente! Estoque atual: ${currentStock}, Saída solicitada: ${qty}. Operação cancelada para impedir estoque negativo.`);
        }
        nextStock = currentStock - qty;
      } else if (type === 'ADJUSTMENT') {
        nextStock = Math.max(0, Number(quantity));
      }

      resultPrevStock = currentStock;
      resultNewStock = nextStock;

      // Update product stock
      transaction.update(establishmentProductRef, {
        stock: nextStock,
        updatedBy: userId || 'system',
        updatedAt: now
      });

      // Record movement history
      const movement: StockMovementDocument = {
        productId: cleanBarcode,
        barcode: cleanBarcode,
        type,
        quantity: qty,
        previousStock: currentStock,
        newStock: nextStock,
        reason: reason || (type === 'IN' ? 'Entrada manual' : type === 'OUT' ? 'Saída manual' : 'Ajuste de inventário'),
        userId: userId || 'system',
        createdAt: now
      };
      transaction.set(movementRef, movement);
    });

    return {
      success: true,
      previousStock: resultPrevStock,
      newStock: resultNewStock
    };
  } catch (error: any) {
    console.error('Error updating stock:', error);
    return {
      success: false,
      error: error?.message || 'Falha ao movimentar estoque.'
    };
  }
}

/**
 * Fetch stock movements for a specific establishment (and optionally filter by barcode).
 */
export async function getStockMovements(
  establishmentId: string,
  barcode?: string,
  limitCount: number = 50
): Promise<StockMovementDocument[]> {
  try {
    const colRef = collection(db, 'establishments', establishmentId, 'stockMovements');
    const q = barcode
      ? query(colRef, where('barcode', '==', normalizeBarcode(barcode)), orderBy('createdAt', 'desc'), limit(limitCount))
      : query(colRef, orderBy('createdAt', 'desc'), limit(limitCount));

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovementDocument));
  } catch (error) {
    console.warn('Error fetching stock movements:', error);
    return [];
  }
}
