import { ProductCatalogDocument } from './types';

/**
 * Built-in catalog of common Brazilian barcodes (dairy, supermarket, beverages, salon items)
 * for instant offline resolution and smooth test experiences.
 */
export const POPULAR_BRAZILIAN_PRODUCTS: Record<string, Partial<ProductCatalogDocument>> = {
  // Cosméticos e Salão Populares
  '7898625791556': {
    name: 'Uso Obrigatório Reconstrutor Capilar Truss 300ml',
    brand: 'Truss',
    category: 'Cabelo & Tratamento',
    size: 300,
    unit: 'ml',
    description: 'Tratamento reconstrutor intensivo para cabelos danificados e quimicamente tratados.',
    imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&q=80'
  },
  '7899706180764': {
    name: 'Pomada Modeladora Efeito Matte Keune 75ml',
    brand: 'Keune',
    category: 'Barba & Cabelo',
    size: 75,
    unit: 'ml',
    description: 'Pomada estilizadora com acabamento fosco seco e fixação média.',
    imageUrl: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=400&q=80'
  },
  '7891150036000': {
    name: "Óleo Reparador de Pontas L'Oréal Elseve Óleo Extraordinário 100ml",
    brand: "L'Oréal Paris",
    category: 'Cabelo & Tratamento',
    size: 100,
    unit: 'ml',
    description: 'Óleo capilar nutritivo com flores preciosas.',
    imageUrl: 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=400&q=80'
  },
  '7896509981390': {
    name: 'Óleo Capilar Elixir Blend 7 Óleos Beauty Color 100ml',
    brand: 'Beauty Color',
    category: 'Cabelo & Tratamento',
    size: 100,
    unit: 'ml',
    description: 'Óleo capilar nutritivo com Blend de 7 óleos (coco, argan, macadâmia, oliva, cálamo, abacate e girassol). Proteção térmica e filtro UV.',
    imageUrl: 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=400&q=80'
  },
  '7896509974521': {
    name: 'Kit Tintura Beauty Color 96.44 Vermelho Infalível Ruivo Claro',
    brand: 'Beauty Color',
    category: 'Cosméticos & ColorAção',
    size: 1,
    unit: 'un',
    description: 'Kit de Coloração Capilar Beauty Color 96.44 Ruivo Claro Vermelho Infalível com óleos nutritivos e máxima cobertura de fios brancos.',
    imageUrl: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=400&q=80'
  },
  '07896509974521': {
    name: 'Kit Tintura Beauty Color 96.44 Vermelho Infalível Ruivo Claro',
    brand: 'Beauty Color',
    category: 'Cosméticos & ColorAção',
    size: 1,
    unit: 'un',
    description: 'Kit de Coloração Capilar Beauty Color 96.44 Ruivo Claro Vermelho Infalível com óleos nutritivos e máxima cobertura de fios brancos.',
    imageUrl: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=400&q=80'
  },
  '7896509954967': {
    name: 'Kit Tintura Beauty Color 3.0 Castanho Escuro',
    brand: 'Beauty Color',
    category: 'Cosméticos & ColorAção',
    size: 1,
    unit: 'un',
    description: 'Kit de Coloração Permanente Beauty Color 3.0 Castanho Escuro com Blend de Óleos Nutritivos e total cobertura dos fios brancos.',
    imageUrl: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=400&q=80'
  },
  '0789650954967': {
    name: 'Kit Tintura Beauty Color 3.0 Castanho Escuro',
    brand: 'Beauty Color',
    category: 'Cosméticos & ColorAção',
    size: 1,
    unit: 'un',
    description: 'Kit de Coloração Permanente Beauty Color 3.0 Castanho Escuro com Blend de Óleos Nutritivos e total cobertura dos fios brancos.',
    imageUrl: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=400&q=80'
  },
  '7891350036732': {
    name: 'Cera Modeladora Bozzano Efeito Seco 80g',
    brand: 'Bozzano',
    category: 'Cabelo & Tratamento',
    size: 80,
    unit: 'g',
    description: 'Cera modeladora capilar Bozzano Efeito Seco 80g com fixação duradoura e acabamento matte natural sem brilho.',
    imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=400&q=80'
  },
  '07891350036732': {
    name: 'Cera Modeladora Bozzano Efeito Seco 80g',
    brand: 'Bozzano',
    category: 'Cabelo & Tratamento',
    size: 80,
    unit: 'g',
    description: 'Cera modeladora capilar Bozzano Efeito Seco 80g com fixação duradoura e acabamento matte natural sem brilho.',
    imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=400&q=80'
  },
  '7899884225547': {
    name: 'Ampola Capilar Alfaparf Semi Di Lino 13ml Essential Oil',
    brand: 'Alfaparf Milano',
    category: 'Cabelo & Tratamento',
    size: 13,
    unit: 'ml',
    description: 'Ampola de tratamento capilar Alfaparf Semi Di Lino Essential Oil 13ml com ação intensiva de brilho e nutrição.',
    imageUrl: 'https://images.unsplash.com/photo-1608248597359-9d77f07753e5?w=400&q=80'
  },
  '07899884225547': {
    name: 'Ampola Capilar Alfaparf Semi Di Lino 13ml Essential Oil',
    brand: 'Alfaparf Milano',
    category: 'Cabelo & Tratamento',
    size: 13,
    unit: 'ml',
    description: 'Ampola de tratamento capilar Alfaparf Semi Di Lino Essential Oil 13ml com ação intensiva de brilho e nutrição.',
    imageUrl: 'https://images.unsplash.com/photo-1608248597359-9d77f07753e5?w=400&q=80'
  },
  '7897947621756': {
    name: 'Hidratante Labial Carmed Sprite Incolor 10g',
    brand: 'Carmed',
    category: 'Higiene & Cuidados',
    size: 10,
    unit: 'g',
    description: 'Protetor e hidratante labial Carmed sabor Sprite incolor de 10g com manteiga de cacau para lábios macios e nutridos.',
    imageUrl: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&q=80'
  },
  '07897947621756': {
    name: 'Hidratante Labial Carmed Sprite Incolor 10g',
    brand: 'Carmed',
    category: 'Higiene & Cuidados',
    size: 10,
    unit: 'g',
    description: 'Protetor e hidratante labial Carmed sabor Sprite incolor de 10g com manteiga de cacau para lábios macios e nutridos.',
    imageUrl: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&q=80'
  },
  '0609963220595': {
    name: 'Óleo de Limpeza Demaquilante Cleansing Oil 150ml',
    brand: 'Principia Skincare',
    category: 'Skincare',
    size: 150,
    unit: 'ml',
    description: 'Óleo de limpeza facial demaquilante Principia. Remove impurezas, protetor solar e maquiagem sem ressecar. Fabricado por Cosmo Indústria. Reg. Anvisa 25351.120672/2024-67.',
    imageUrl: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&q=80'
  },
  '609963220595': {
    name: 'Óleo de Limpeza Demaquilante Cleansing Oil 150ml',
    brand: 'Principia Skincare',
    category: 'Skincare',
    size: 150,
    unit: 'ml',
    description: 'Óleo de limpeza facial demaquilante Principia. Remove impurezas, protetor solar e maquiagem sem ressecar. Fabricado por Cosmo Indústria. Reg. Anvisa 25351.120672/2024-67.',
    imageUrl: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&q=80'
  },
  '7898211384568': {
    name: 'Óleo Capilar Keratex 60ml Ojon',
    brand: 'Keratex',
    category: 'Cabelo & Tratamento',
    size: 60,
    unit: 'ml',
    description: 'Óleo capilar Keratex Ojon 60ml de tratamento intensivo, nutrição profunda e recuperação dos cabelos danificados.',
    imageUrl: 'https://images.unsplash.com/photo-1608248597359-9d77f07753e5?w=400&q=80'
  },
  '07898211384568': {
    name: 'Óleo Capilar Keratex 60ml Ojon',
    brand: 'Keratex',
    category: 'Cabelo & Tratamento',
    size: 60,
    unit: 'ml',
    description: 'Óleo capilar Keratex Ojon 60ml de tratamento intensivo, nutrição profunda e recuperação dos cabelos danificados.',
    imageUrl: 'https://images.unsplash.com/photo-1608248597359-9d77f07753e5?w=400&q=80'
  }
};
