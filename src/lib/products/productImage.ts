// Foto de produto: imagem genérica do Unsplash nunca é foto do produto.
// Cadastro antigo pode ter URL do Unsplash gravada (inventada por categoria);
// ela é tratada como "sem foto" ao carregar, editar, salvar e exibir.
export function sanitizeProductImageUrl(url?: string | null): string {
  const clean = String(url || '').trim();
  if (!clean) return '';
  try {
    const host = new URL(clean).hostname.toLowerCase();
    if (host === 'images.unsplash.com' || host.endsWith('.unsplash.com')) return '';
  } catch {
    if (/images\.unsplash\.com/i.test(clean)) return '';
  }
  return clean;
}

export function sanitizeProductImage<T extends { imageUrl?: string }>(product: T): T {
  if (!product || !product.imageUrl) return product;
  const clean = sanitizeProductImageUrl(product.imageUrl);
  return clean === product.imageUrl ? product : { ...product, imageUrl: clean };
}
