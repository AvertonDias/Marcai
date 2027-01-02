import type { Product } from '../types';
import { normalizeBarcode } from '../lib/products/barcode';

/**
 * Acha produto já cadastrado no salão com o mesmo código de barras.
 * Compara o SKU normalizado e também o id legado `prod-{EAN}`
 * (produtos antigos podem ter o EAN só no id, com SKU diferente).
 * `excludeProductId` é o próprio produto em edição de verdade:
 * editar mantendo o EAN continua permitido.
 */
export function findDuplicateProductByBarcode(
  products: Product[],
  barcode: string,
  excludeProductId?: string | null
): Product | null {
  const clean = normalizeBarcode(barcode || '');
  if (!clean) return null;
  return (
    products.find((p) => {
      if (excludeProductId && p.id === excludeProductId) return false;
      return (
        normalizeBarcode(p.sku || '') === clean ||
        p.id === clean ||
        p.id === `prod-${clean}`
      );
    }) || null
  );
}
