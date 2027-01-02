import type { ProductCategory } from '../../types';

const CATEGORIES: ProductCategory[] = ['cabelo', 'barba', 'unhas', 'skincare', 'acessorios', 'outros'];

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Palavras que indicam a categoria com segurança. A ordem importa:
// "óleo para barba" é barba, não cabelo; "creme para as mãos" é
// skincare, não cabelo. Sem palavra conhecida, devolve null e quem
// chama mantém a categoria atual (nunca chuta "cabelo").
const RULES: Array<{ category: ProductCategory; words: string[] }> = [
  {
    category: 'barba',
    words: ['barba', 'barbear', 'shave', 'barber', 'navalha', 'lamina de barbear', 'pos-barba', 'after shave'],
  },
  {
    category: 'unhas',
    words: ['unha', 'esmalte', 'manicure', 'pedicure', 'cuticula', 'acetona', 'removedor de esmalte'],
  },
  {
    category: 'skincare',
    words: [
      'sabonete', 'locao', 'hidratante corporal', 'hidratante facial', 'creme corporal',
      'creme facial', 'creme para as maos', 'creme para maos', 'protetor solar', 'skincare',
      'facial', 'serum', 'pele', 'skin', 'estetica', 'agua micelar', 'tonico facial',
      'esfoliante corporal', 'esfoliante facial', 'oleo corporal', 'manteiga corporal',
    ],
  },
  {
    category: 'acessorios',
    words: [
      'acessorio', 'descartavel', 'toalha', 'capa de corte', 'pente', 'escova de cabelo',
      'tesoura', 'presilha', 'touca', 'luva descartavel', 'algodao', 'cotonete',
    ],
  },
  {
    category: 'cabelo',
    words: [
      'shampoo', 'xampu', 'condicionador', 'mascara capilar', 'creme capilar', 'tintura',
      'coloracao', 'descolorante', 'progressiva', 'alisante', 'relaxamento capilar',
      'leave-in', 'leave in', 'finalizador capilar', 'oleo capilar', 'reparador de pontas',
      'gel capilar', 'pomada capilar', 'cera capilar', 'cera modeladora', 'spray fixador',
      'hair', 'capilar', 'cabelo', 'cabelos', 'reconstrutor', 'hidratacao capilar',
      'kit lola', 'cronograma capilar',
    ],
  },
  {
    category: 'outros',
    words: ['perfume', 'colonia', 'desodorante', 'maquiagem', 'batom', 'rimel', 'mascara de cilios', 'base facial', 'po compacto', 'blush', 'sombra'],
  },
];

/**
 * Categoria a partir do que a base trouxe (categoria e/ou nome).
 * Devolve null quando não dá para saber — nesse caso o formulário
 * mantém a categoria que já está na tela.
 */
export function inferProductCategory(
  rawCategory?: string | null,
  rawName?: string | null,
): ProductCategory | null {
  const raw = normalize(`${rawCategory || ''}`).trim();
  if ((CATEGORIES as string[]).includes(raw)) return raw as ProductCategory;

  const text = normalize(`${rawCategory || ''} ${rawName || ''}`);
  if (!text.trim() || text.trim() === 'geral') return null;

  for (const rule of RULES) {
    if (rule.words.some((word) => text.includes(word))) return rule.category;
  }
  return null;
}
