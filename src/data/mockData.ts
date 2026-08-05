import {
  SalonConfig,
  Professional,
  Service,
  Product,
  Appointment,
  FinancialRecord,
  Client,
  StockTransaction,
  Promotion
} from '../types';

// Dynamic date helper so demo data is relative to current date
export const getRelativeDateStr = (offsetDays: number = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const TODAY_STR = getRelativeDateStr(0);

export const INITIAL_SALON_CONFIG: SalonConfig = {
  name: 'Studio Bella & Estilo - Salão & Barber Club',
  slogan: 'Centro Integrado de Beleza, Estética, Barba, Unhas & Bem-Estar',
  phone: '(11) 98877-6655',
  whatsapp: '5511988776655',
  address: 'Av. Paulista, 1200 - Sala 42, Bela Vista, São Paulo - SP',
  allowMultiPro: true,
  allowProInvites: true,
  pixKey: '11988776655',
  logoUrl: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=200&auto=format&fit=crop&q=80',
  primaryColor: '#f59e0b',
  primaryColorHover: '#d97706',
  secondaryColor: '#1f2937',
  secondaryColorHover: '#111827'
};

export const INITIAL_PROFESSIONALS: Professional[] = [
  {
    id: 'pro-1',
    name: 'Carlos Eduardo (Kadu)',
    role: 'Barbeiro Visagista & Master',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
    email: 'carlos@estilostudio.com',
    phone: '(11) 97766-5544',
    bio: 'Especialista em visagismo masculino, cortes degradê/fade, barba com toalha quente e tratamentos capilares.',
    commissionRate: 50,
    workingDays: [0, 1, 2, 3, 4, 5, 6], // All days for full demo availability
    workStart: '08:00',
    workEnd: '19:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    serviceIds: ['srv-1', 'srv-2', 'srv-3', 'srv-4'],
    active: true
  },
  {
    id: 'pro-2',
    name: 'Juliana Paes',
    role: 'Cabeleireira & Colorista Master',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200&auto=format&fit=crop&q=80',
    email: 'juliana@estilostudio.com',
    phone: '(11) 96655-4433',
    bio: 'Referência em mechas, loiro saudável, morena iluminada, alinhamento capilar orgânico e cortes femininos de alta precisão.',
    commissionRate: 55,
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    workStart: '09:00',
    workEnd: '19:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    serviceIds: ['srv-5', 'srv-6', 'srv-7', 'srv-8'],
    active: true
  },
  {
    id: 'pro-3',
    name: 'Beatriz Lima',
    role: 'Designer de Unhas & Nail Art',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=200&auto=format&fit=crop&q=80',
    email: 'beatriz@estilostudio.com',
    phone: '(11) 95544-3322',
    bio: 'Nail designer especializada em alongamento em gel, fibra de vidro, esmaltação duradoura e pedicure com esfoliação.',
    commissionRate: 60,
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    workStart: '09:00',
    workEnd: '18:00',
    breakStart: '12:30',
    breakEnd: '13:30',
    serviceIds: ['srv-9', 'srv-10', 'srv-11'],
    active: true
  },
  {
    id: 'pro-4',
    name: 'Dra. Amanda Cordeiro',
    role: 'Esteticista & Cosmetóloga',
    avatar: 'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?w=200&auto=format&fit=crop&q=80',
    email: 'amanda@estilostudio.com',
    phone: '(11) 94433-2211',
    bio: 'Especialista em limpeza de pele profunda, tratamentos anti-acne, peeling de diamante, hidratação facial e drenagem linfática.',
    commissionRate: 60,
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    workStart: '09:00',
    workEnd: '18:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    serviceIds: ['srv-12', 'srv-13'],
    active: true
  },
  {
    id: 'pro-5',
    name: 'Lucas Viana',
    role: 'Lash Designer & Maquiador Social',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
    email: 'lucas@estilostudio.com',
    phone: '(11) 93322-1100',
    bio: 'Especialista em extensão de cílios volume russo, lash lifting, design de sobrancelhas com henna e maquiagem profissional para noivas e eventos.',
    commissionRate: 55,
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    workStart: '09:00',
    workEnd: '19:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    serviceIds: ['srv-14', 'srv-15', 'srv-16'],
    active: true
  },
  {
    id: 'pro-6',
    name: 'Renata Alencar',
    role: 'Podóloga & Massoterapeuta',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80',
    email: 'renata@estilostudio.com',
    phone: '(11) 92211-0099',
    bio: 'Especialista em podologia preventiva, tratamento de unhas encravadas, reflexologia podal e massagem relaxante com óleos essenciais.',
    commissionRate: 50,
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    workStart: '08:30',
    workEnd: '17:30',
    breakStart: '12:00',
    breakEnd: '13:00',
    serviceIds: ['srv-17', 'srv-18'],
    active: true
  }
];

export const INITIAL_SERVICES: Service[] = [
  // Cabelo Masculino & Barba
  {
    id: 'srv-1',
    name: 'Corte Masculino Moderno / Fade',
    category: 'cabelo',
    durationMinutes: 40,
    price: 65,
    description: 'Corte degradê navalhado, fade ou tesoura tradicional com lavagem especial e finalização com pomada matte.',
    professionalIds: ['pro-1'],
    active: true
  },
  {
    id: 'srv-2',
    name: 'Barba Terapia Completa',
    category: 'barba',
    durationMinutes: 30,
    price: 50,
    description: 'Modelagem da barba com navalha, aplicação de toalha quente, óleos essenciais e massagem facial relaxante.',
    professionalIds: ['pro-1'],
    active: true
  },
  {
    id: 'srv-3',
    name: 'Combo Corte + Barba Terapia',
    category: 'cabelo',
    durationMinutes: 60,
    price: 105,
    description: 'Pacote completo de renovação do visual com corte degradê e barba terapia com toalha quente.',
    professionalIds: ['pro-1'],
    active: true
  },
  {
    id: 'srv-4',
    name: 'Pigmentação & Disfarce de Fios Brancos',
    category: 'barba',
    durationMinutes: 30,
    price: 45,
    description: 'Tonalização suave para disfarçar falhas e fios brancos da barba ou cabelo mantendo o aspecto natural.',
    professionalIds: ['pro-1'],
    active: true
  },

  // Cabelo Feminino & Colorimetria
  {
    id: 'srv-5',
    name: 'Corte Feminino & Escova Modeladora',
    category: 'cabelo',
    durationMinutes: 60,
    price: 130,
    description: 'Análise visagista, lavagem relaxante com shampoo reconstrutor, corte estilizado e escova modeladora.',
    professionalIds: ['pro-2'],
    active: true
  },
  {
    id: 'srv-6',
    name: 'Mechas / Morena Iluminada / Balayage',
    category: 'cabelo',
    durationMinutes: 180,
    price: 390,
    description: 'Técnica avançada de clareamento com protetor Plex contra danos, matização personalizada e hidratação.',
    professionalIds: ['pro-2'],
    active: true
  },
  {
    id: 'srv-7',
    name: 'Cauterização & Hidratação Profunda',
    category: 'cabelo',
    durationMinutes: 60,
    price: 140,
    description: 'Tratamento intensivo para fios ressecados, repõe massa capilar, selando cutículas e doando brilho espelhado.',
    professionalIds: ['pro-2'],
    active: true
  },
  {
    id: 'srv-8',
    name: 'Escova Progressiva Orgânica',
    category: 'cabelo',
    durationMinutes: 120,
    price: 260,
    description: 'Alinhamento térmico sem formol, reduz o volume, elimina o frizz e proporciona liso com movimento natural.',
    professionalIds: ['pro-2'],
    active: true
  },

  // Unhas & Manicure
  {
    id: 'srv-9',
    name: 'Pé e Mão Completo com Esfoliação',
    category: 'unhas',
    durationMinutes: 60,
    price: 80,
    description: 'Cutilagem delicada, esfoliação hidratante, massagem nos pés e mãos e esmaltação com secagem rápida.',
    professionalIds: ['pro-3'],
    active: true
  },
  {
    id: 'srv-10',
    name: 'Alongamento em Gel / Fibra de Vidro',
    category: 'unhas',
    durationMinutes: 120,
    price: 190,
    description: 'Extensão de unhas com acabamento natural e alta durabilidade no formato desejado (amendoado, stiletto, bailarina ou quadrado).',
    professionalIds: ['pro-3'],
    active: true
  },
  {
    id: 'srv-11',
    name: 'Manutenção de Gel & Troca de Cor',
    category: 'unhas',
    durationMinutes: 75,
    price: 120,
    description: 'Nivelamento da estrutura crescida do gel, reforço das unhas, cutilagem e nova esmaltação.',
    professionalIds: ['pro-3'],
    active: true
  },

  // Estética Facial & Corporal
  {
    id: 'srv-12',
    name: 'Limpeza de Pele Profunda + Peeling',
    category: 'estetica',
    durationMinutes: 75,
    price: 160,
    description: 'Remoção de cravos e impurezas, esfoliação com peeling ultrassônico, vapor de ozônio e máscara calmante com LED.',
    professionalIds: ['pro-4'],
    active: true
  },
  {
    id: 'srv-13',
    name: 'Drenagem Linfática Corporal',
    category: 'estetica',
    durationMinutes: 60,
    price: 130,
    description: 'Massagem suave que estimula o sistema linfático, reduz retenção de líquidos e alivia sensação de inchaço.',
    professionalIds: ['pro-4'],
    active: true
  },

  // Sobrancelhas, Cílios & Maquiagem
  {
    id: 'srv-14',
    name: 'Design de Sobrancelhas com Henna',
    category: 'sobrancelha',
    durationMinutes: 40,
    price: 60,
    description: 'Mapeamento facial personalizado, epilação precisa com linha ou pinça e aplicação de henna de alta fixação.',
    professionalIds: ['pro-5'],
    active: true
  },
  {
    id: 'srv-15',
    name: 'Extensão de Cílios Volume Russo',
    category: 'sobrancelha',
    durationMinutes: 120,
    price: 210,
    description: 'Técnica de leques leves que proporcionam olhar marcante, curvatura perfeita e volume denso sem peso.',
    professionalIds: ['pro-5'],
    active: true
  },
  {
    id: 'srv-16',
    name: 'Maquiagem Social Profissional',
    category: 'outros',
    durationMinutes: 60,
    price: 180,
    description: 'Preparação de pele com dermocosméticos, maquiagem duradoura à prova dágua e cílios postiços inclusos.',
    professionalIds: ['pro-5'],
    active: true
  },

  // Podologia & Massoterapia
  {
    id: 'srv-17',
    name: 'Podologia Preventiva & Tratamento de Unhas',
    category: 'outros',
    durationMinutes: 60,
    price: 110,
    description: 'Corte correto das unhas, desencravamento simples, remoção de calosidades e hidratação intensiva com parafina.',
    professionalIds: ['pro-6'],
    active: true
  },
  {
    id: 'srv-18',
    name: 'Massagem Relaxante com Óleos Essenciais',
    category: 'outros',
    durationMinutes: 60,
    price: 140,
    description: 'Manobras terapêuticas suaves para alívio de tensões musculares, estresse e ansiedade com aromaterapia.',
    professionalIds: ['pro-6'],
    active: true
  }
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    name: 'Pomada Modeladora Matte 150g',
    category: 'cabelo',
    sku: 'POM-MAT-01',
    costPrice: 18.00,
    sellingPrice: 48.00,
    stock: 16,
    minStockAlert: 5,
    brand: 'Barba Strong',
    description: 'Efeito fosco seco com fixação forte e excelente fragrância o dia inteiro.',
    imageUrl: 'https://images.unsplash.com/photo-1597354984706-fac992d9306f?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'prod-2',
    name: 'Óleo para Barba BarbaViva 60ml',
    category: 'barba',
    sku: 'OLE-BAR-02',
    costPrice: 15.00,
    sellingPrice: 42.00,
    stock: 9,
    minStockAlert: 3,
    brand: 'BarbaViva',
    description: 'Hidratação profunda de fios rígidos e aroma amadeirado exclusivo.',
    imageUrl: 'https://images.unsplash.com/photo-1608248597260-6521e847c21f?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'prod-3',
    name: 'Shampoo Reconstrução Intensiva 300ml',
    category: 'cabelo',
    sku: 'SHA-REC-03',
    costPrice: 28.00,
    sellingPrice: 78.00,
    stock: 3,
    minStockAlert: 5, // Low stock trigger for inventory alert
    brand: 'Luxe Hair Care',
    description: 'Fórmula sem sulfato com óleo de argan e queratina líquida.',
    imageUrl: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'prod-4',
    name: 'Kit Óleo de Cutículas e Creme Nutritivo',
    category: 'unhas',
    sku: 'KIT-CUT-04',
    costPrice: 12.00,
    sellingPrice: 35.00,
    stock: 12,
    minStockAlert: 4,
    brand: 'Nail Beauty',
    description: 'Hidratação imediata de cutículas e fortalecimento de unhas frágeis.',
    imageUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'prod-5',
    name: 'Manteiga Pós-Barba Refrescante 100g',
    category: 'barba',
    sku: 'MAN-POS-05',
    costPrice: 14.00,
    sellingPrice: 38.00,
    stock: 2,
    minStockAlert: 4, // Low stock trigger
    brand: 'Barba Strong',
    description: 'Acalma a pele pós-barbear com mentol, aloe vera e camomila.'
  },
  {
    id: 'prod-6',
    name: 'Máscara Capilar Nutritiva Argan 500g',
    category: 'cabelo',
    sku: 'MAS-ARG-06',
    costPrice: 35.00,
    sellingPrice: 95.00,
    stock: 7,
    minStockAlert: 3,
    brand: 'Luxe Hair Care',
    description: 'Tratamento de salão para uso home care, recupera fios elásticos e opacos.'
  },
  {
    id: 'prod-7',
    name: 'Sérum Facial Vitamina C Antioxidante 30ml',
    category: 'skincare',
    sku: 'SER-VIT-07',
    costPrice: 32.00,
    sellingPrice: 89.00,
    stock: 5,
    minStockAlert: 2,
    brand: 'DermoSkin',
    description: 'Ilumina a pele, estimula produção de colágeno e reduz linhas finas.'
  },
  {
    id: 'prod-8',
    name: 'Protetor Térmico Liso Perfeito 200ml',
    category: 'cabelo',
    sku: 'PRO-TER-08',
    costPrice: 22.00,
    sellingPrice: 62.00,
    stock: 10,
    minStockAlert: 3,
    brand: 'Luxe Hair Care',
    description: 'Bloqueador de umidade, proteção contra secador/chapinha e efeito antifrizz.'
  }
];

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'cli-1',
    name: 'Rodrigo Alves',
    phone: '(11) 99881-1223',
    email: 'rodrigo.alves@email.com',
    notes: 'Gosta do corte degradê com navalha no pente 1 e cerveja bem gelada durante a barba.',
    totalVisits: 9,
    totalSpent: 685,
    lastVisit: getRelativeDateStr(0),
    createdAt: getRelativeDateStr(-120)
  },
  {
    id: 'cli-2',
    name: 'Camila Fernandes',
    phone: '(11) 98772-2334',
    email: 'camila.f@email.com',
    notes: 'Faz mechas morena iluminada a cada 3 meses. Prefere atendimento nos períodos da tarde.',
    totalVisits: 7,
    totalSpent: 1970,
    lastVisit: getRelativeDateStr(0),
    createdAt: getRelativeDateStr(-150)
  },
  {
    id: 'cli-3',
    name: 'Mariana Souza',
    phone: '(11) 97663-3445',
    email: 'mariana.souza@email.com',
    notes: 'Alongamento em gel no formato amendoado. Frequenta a pedicure semanalmente.',
    totalVisits: 15,
    totalSpent: 1470,
    lastVisit: getRelativeDateStr(0),
    createdAt: getRelativeDateStr(-180)
  },
  {
    id: 'cli-4',
    name: 'Lucas Martins',
    phone: '(11) 96554-4556',
    email: 'lucas.m@email.com',
    notes: 'Cliente quinzenal para corte degradê e barba alinhada.',
    totalVisits: 8,
    totalSpent: 605,
    lastVisit: getRelativeDateStr(0),
    createdAt: getRelativeDateStr(-90)
  },
  {
    id: 'cli-5',
    name: 'Fernanda Rocha',
    phone: '(11) 95443-3221',
    email: 'fernanda.rocha@email.com',
    notes: 'Aprecia corte repicado e hidratação profunda mensal.',
    totalVisits: 5,
    totalSpent: 750,
    lastVisit: getRelativeDateStr(0),
    createdAt: getRelativeDateStr(-80)
  },
  {
    id: 'cli-6',
    name: 'Gabriel Santos',
    phone: '(11) 94332-2110',
    email: 'gabriel.santos@email.com',
    notes: 'Barba terapia quinzenal e limpeza de pele bimestral.',
    totalVisits: 6,
    totalSpent: 570,
    lastVisit: getRelativeDateStr(0),
    createdAt: getRelativeDateStr(-60)
  },
  {
    id: 'cli-7',
    name: 'Patricia Lima',
    phone: '(11) 93221-1009',
    email: 'patricia.lima@email.com',
    notes: 'Realiza manutenção de unhas em gel e design de sobrancelhas.',
    totalVisits: 4,
    totalSpent: 440,
    lastVisit: getRelativeDateStr(-1),
    createdAt: getRelativeDateStr(-45)
  },
  {
    id: 'cli-8',
    name: 'Roberto Silveira',
    phone: '(11) 91100-8877',
    email: 'roberto.silveira@email.com',
    notes: 'Atendimento de podologia e massagem relaxante.',
    totalVisits: 3,
    totalSpent: 390,
    lastVisit: getRelativeDateStr(-2),
    createdAt: getRelativeDateStr(-30)
  }
];

export const INITIAL_APPOINTMENTS: Appointment[] = [
  // APPOINTMENTS FOR TODAY (getRelativeDateStr(0))
  {
    id: 'apt-101',
    clientName: 'Rodrigo Alves',
    clientPhone: '(11) 99881-1223',
    serviceId: 'srv-3', // Combo Corte + Barba (105)
    professionalId: 'pro-1',
    date: getRelativeDateStr(0),
    time: '09:00',
    durationMinutes: 60,
    price: 105,
    status: 'completed',
    paymentMethod: 'pix',
    commissionAmount: 52.50,
    isPaid: true,
    itemsPurchased: [
      { productId: 'prod-1', productName: 'Pomada Modeladora Matte 150g', quantity: 1, unitPrice: 48.00 }
    ],
    createdAt: `${getRelativeDateStr(-2)} 10:00`
  },
  {
    id: 'apt-102',
    clientName: 'Mariana Souza',
    clientPhone: '(11) 97663-3445',
    serviceId: 'srv-11', // Manutenção Gel (120)
    professionalId: 'pro-3',
    date: getRelativeDateStr(0),
    time: '10:30',
    durationMinutes: 75,
    price: 120,
    status: 'completed',
    paymentMethod: 'credit',
    commissionAmount: 72.00,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-1)} 14:20`
  },
  {
    id: 'apt-103',
    clientName: 'Lucas Martins',
    clientPhone: '(11) 96554-4556',
    serviceId: 'srv-1', // Corte Masculino (65)
    professionalId: 'pro-1',
    date: getRelativeDateStr(0),
    time: '11:30',
    durationMinutes: 40,
    price: 65,
    status: 'completed',
    paymentMethod: 'cash',
    commissionAmount: 32.50,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-1)} 18:00`
  },
  {
    id: 'apt-104',
    clientName: 'Camila Fernandes',
    clientPhone: '(11) 98772-2334',
    serviceId: 'srv-6', // Mechas Morena Iluminada (390)
    professionalId: 'pro-2',
    date: getRelativeDateStr(0),
    time: '14:00',
    durationMinutes: 180,
    price: 390,
    status: 'in_progress',
    createdAt: `${getRelativeDateStr(-3)} 11:15`
  },
  {
    id: 'apt-105',
    clientName: 'Fernanda Rocha',
    clientPhone: '(11) 95443-3221',
    serviceId: 'srv-5', // Corte Feminino & Escova (130)
    professionalId: 'pro-2',
    date: getRelativeDateStr(0),
    time: '15:30',
    durationMinutes: 60,
    price: 130,
    status: 'confirmed',
    createdAt: `${getRelativeDateStr(-1)} 09:30`
  },
  {
    id: 'apt-106',
    clientName: 'Gabriel Santos',
    clientPhone: '(11) 94332-2110',
    serviceId: 'srv-12', // Limpeza de Pele Profunda (160)
    professionalId: 'pro-4',
    date: getRelativeDateStr(0),
    time: '16:30',
    durationMinutes: 75,
    price: 160,
    status: 'scheduled',
    createdAt: `${getRelativeDateStr(0)} 08:30`
  },
  {
    id: 'apt-107',
    clientName: 'Beatriz Vasconcelos',
    clientPhone: '(11) 93221-9988',
    serviceId: 'srv-15', // Extensão de Cílios Volume Russo (210)
    professionalId: 'pro-5',
    date: getRelativeDateStr(0),
    time: '17:30',
    durationMinutes: 120,
    price: 210,
    status: 'scheduled',
    createdAt: `${getRelativeDateStr(-1)} 09:10`
  },

  // PAST APPOINTMENTS (FOR HISTORICAL METRICS & FINANCIALS)
  {
    id: 'apt-090',
    clientName: 'Patricia Lima',
    clientPhone: '(11) 93221-1009',
    serviceId: 'srv-10', // Alongamento em gel (190)
    professionalId: 'pro-3',
    date: getRelativeDateStr(-1),
    time: '10:00',
    durationMinutes: 120,
    price: 190,
    status: 'completed',
    paymentMethod: 'pix',
    commissionAmount: 114.00,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-3)} 16:00`
  },
  {
    id: 'apt-091',
    clientName: 'Felipe Melo',
    clientPhone: '(11) 92110-0998',
    serviceId: 'srv-3', // Combo Corte + Barba (105)
    professionalId: 'pro-1',
    date: getRelativeDateStr(-1),
    time: '14:00',
    durationMinutes: 60,
    price: 105,
    status: 'completed',
    paymentMethod: 'cash',
    commissionAmount: 52.50,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-2)} 09:00`
  },
  {
    id: 'apt-092',
    clientName: 'Vanessa Costa',
    clientPhone: '(11) 91122-3344',
    serviceId: 'srv-8', // Escova Progressiva Orgânica (260)
    professionalId: 'pro-2',
    date: getRelativeDateStr(-2),
    time: '14:00',
    durationMinutes: 120,
    price: 260,
    status: 'completed',
    paymentMethod: 'credit',
    commissionAmount: 143.00,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-4)} 11:00`
  },
  {
    id: 'apt-093',
    clientName: 'Roberto Silveira',
    clientPhone: '(11) 91100-8877',
    serviceId: 'srv-18', // Massagem Relaxante (140)
    professionalId: 'pro-6',
    date: getRelativeDateStr(-2),
    time: '16:00',
    durationMinutes: 60,
    price: 140,
    status: 'completed',
    paymentMethod: 'pix',
    commissionAmount: 70.00,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-5)} 14:00`
  },
  {
    id: 'apt-094',
    clientName: 'Thiago Mendes',
    clientPhone: '(11) 98822-1100',
    serviceId: 'srv-2', // Barba Terapia (50)
    professionalId: 'pro-1',
    date: getRelativeDateStr(-3),
    time: '11:00',
    durationMinutes: 30,
    price: 50,
    status: 'completed',
    paymentMethod: 'pix',
    commissionAmount: 25.00,
    isPaid: true,
    createdAt: `${getRelativeDateStr(-4)} 10:00`
  },

  // UPCOMING APPOINTMENTS
  {
    id: 'apt-108',
    clientName: 'Juliana Castro',
    clientPhone: '(11) 97711-2233',
    serviceId: 'srv-10', // Alongamento Gel (190)
    professionalId: 'pro-3',
    date: getRelativeDateStr(1),
    time: '09:00',
    durationMinutes: 120,
    price: 190,
    status: 'scheduled',
    createdAt: `${getRelativeDateStr(0)} 10:00`
  },
  {
    id: 'apt-109',
    clientName: 'Bruno Henrique',
    clientPhone: '(11) 96600-5544',
    serviceId: 'srv-1', // Corte Masculino (65)
    professionalId: 'pro-1',
    date: getRelativeDateStr(1),
    time: '11:00',
    durationMinutes: 40,
    price: 65,
    status: 'scheduled',
    createdAt: `${getRelativeDateStr(0)} 11:30`
  },
  {
    id: 'apt-110',
    clientName: 'Tatiana Martins',
    clientPhone: '(11) 95511-6677',
    serviceId: 'srv-6', // Mechas Morena Iluminada (390)
    professionalId: 'pro-2',
    date: getRelativeDateStr(2),
    time: '10:00',
    durationMinutes: 180,
    price: 390,
    status: 'scheduled',
    createdAt: `${getRelativeDateStr(0)} 12:00`
  }
];

export const INITIAL_FINANCIAL_RECORDS: FinancialRecord[] = [
  // Today's Revenues
  {
    id: 'fin-1',
    type: 'income',
    category: 'servicos',
    description: 'Serviço Combo Corte + Barba - Rodrigo Alves',
    amount: 105.00,
    date: getRelativeDateStr(0),
    paymentMethod: 'pix',
    relatedAppointmentId: 'apt-101',
    professionalId: 'pro-1'
  },
  {
    id: 'fin-2',
    type: 'income',
    category: 'venda_produtos',
    description: 'Venda de Produto: Pomada Modeladora Matte 150g',
    amount: 48.00,
    date: getRelativeDateStr(0),
    paymentMethod: 'pix',
    relatedAppointmentId: 'apt-101'
  },
  {
    id: 'fin-3',
    type: 'income',
    category: 'servicos',
    description: 'Serviço Manutenção de Gel - Mariana Souza',
    amount: 120.00,
    date: getRelativeDateStr(0),
    paymentMethod: 'credit',
    relatedAppointmentId: 'apt-102',
    professionalId: 'pro-3'
  },
  {
    id: 'fin-4',
    type: 'income',
    category: 'servicos',
    description: 'Serviço Corte Masculino - Lucas Martins',
    amount: 65.00,
    date: getRelativeDateStr(0),
    paymentMethod: 'cash',
    relatedAppointmentId: 'apt-103',
    professionalId: 'pro-1'
  },

  // Past Revenues (Current Month)
  {
    id: 'fin-5',
    type: 'income',
    category: 'servicos',
    description: 'Pacote Mechas Blond & Transformação - Camila Fernandes',
    amount: 1850.00,
    date: getRelativeDateStr(-2),
    paymentMethod: 'credit',
    professionalId: 'pro-2'
  },
  {
    id: 'fin-6',
    type: 'income',
    category: 'servicos',
    description: 'Pacote Especial Noiva & Produção Social - Vanessa Costa',
    amount: 2400.00,
    date: getRelativeDateStr(-4),
    paymentMethod: 'pix',
    professionalId: 'pro-5'
  },
  {
    id: 'fin-7',
    type: 'income',
    category: 'venda_produtos',
    description: 'Venda Balcão: Kits Shampoo, Máscaras & Sérum Vit C',
    amount: 1250.00,
    date: getRelativeDateStr(-5),
    paymentMethod: 'credit'
  },
  {
    id: 'fin-8',
    type: 'income',
    category: 'servicos',
    description: 'Serviços de Escova Progressiva Orgânica & Cauterização',
    amount: 1680.00,
    date: getRelativeDateStr(-7),
    paymentMethod: 'pix',
    professionalId: 'pro-2'
  },
  {
    id: 'fin-9',
    type: 'income',
    category: 'servicos',
    description: 'Atendimentos de Barba Terapia & Visagismo da Semana',
    amount: 980.00,
    date: getRelativeDateStr(-9),
    paymentMethod: 'cash',
    professionalId: 'pro-1'
  },
  {
    id: 'fin-10',
    type: 'income',
    category: 'servicos',
    description: 'Sessões de Podologia Preventiva & Massagem Relaxante',
    amount: 840.00,
    date: getRelativeDateStr(-12),
    paymentMethod: 'debit',
    professionalId: 'pro-6'
  },

  // Operational Salon Expenses
  {
    id: 'exp-1',
    type: 'expense',
    category: 'aluguel',
    description: 'Aluguel do Salão - Mês Vigente',
    amount: 2200.00,
    date: getRelativeDateStr(-15),
    paymentMethod: 'pix'
  },
  {
    id: 'exp-2',
    type: 'expense',
    category: 'utilidades',
    description: 'Conta de Energia Elétrica & Água Comercial',
    amount: 480.00,
    date: getRelativeDateStr(-10),
    paymentMethod: 'pix'
  },
  {
    id: 'exp-3',
    type: 'expense',
    category: 'fornecedores',
    description: 'Reposição de Cosméticos, Shampoos & Esmaltes (Fornecedor BelezaS/A)',
    amount: 850.00,
    date: getRelativeDateStr(-8),
    paymentMethod: 'credit'
  },
  {
    id: 'exp-4',
    type: 'expense',
    category: 'marketing',
    description: 'Anúncios Instagram & Divulgação QR Code',
    amount: 300.00,
    date: getRelativeDateStr(-5),
    paymentMethod: 'pix'
  },
  {
    id: 'exp-5',
    type: 'expense',
    category: 'comissoes',
    description: 'Repasse de Comissões da Equipe (Juliana, Kadu, Beatriz & Lucas)',
    amount: 1450.00,
    date: getRelativeDateStr(-3),
    paymentMethod: 'pix'
  }
];

export const INITIAL_STOCK_TRANSACTIONS: StockTransaction[] = [
  {
    id: 'st-1',
    productId: 'prod-1',
    productName: 'Pomada Modeladora Matte 150g',
    type: 'sale',
    quantity: 1,
    date: `${getRelativeDateStr(0)} 09:45`,
    note: 'Venda atrelada ao agendamento apt-101'
  },
  {
    id: 'st-2',
    productId: 'prod-3',
    productName: 'Shampoo Reconstrução Intensiva 300ml',
    type: 'in',
    quantity: 10,
    date: `${getRelativeDateStr(-10)} 11:00`,
    note: 'Nota fiscal de reposição #4490'
  }
];

export const INITIAL_PROMOTIONS: Promotion[] = [
  {
    id: 'promo-1',
    title: 'Boas-Vindas 15% OFF',
    description: '15% de desconto no primeiro agendamento online para novos clientes.',
    type: 'first_visit',
    code: 'BEMVINDO15',
    discountType: 'percentage',
    discountValue: 15,
    minSpend: 40,
    active: true,
    usageCount: 24,
    createdAt: getRelativeDateStr(-30)
  },
  {
    id: 'promo-2',
    title: 'Cartão Fidelidade VIP (10 Selos)',
    description: 'A cada 10 serviços realizados, ganhe 1 Corte de Cabelo / Barba Grátis ou R$ 50 de desconto!',
    type: 'loyalty',
    discountType: 'free_service',
    discountValue: 50,
    loyaltyTargetVisits: 10,
    loyaltyRewardDescription: '1 Corte ou Serviço de até R$ 50 Grátis',
    active: true,
    usageCount: 18,
    createdAt: getRelativeDateStr(-60)
  },
  {
    id: 'promo-3',
    title: 'Happy Hour de Terça a Quinta',
    description: '20% de desconto em qualquer serviço agendado de Terça a Quinta-feira, entre 09:00 e 12:00.',
    type: 'happy_hour',
    code: 'HAPPYHOUR20',
    discountType: 'percentage',
    discountValue: 20,
    happyHourDays: [2, 3, 4], // Terça, Quarta, Quinta
    happyHourStart: '09:00',
    happyHourEnd: '12:00',
    active: true,
    usageCount: 37,
    createdAt: getRelativeDateStr(-45)
  },
  {
    id: 'promo-4',
    title: 'Combo Cabelo + Barba Completo',
    description: 'Desconto especial de R$ 15 na realização do Combo Cabelo + Barba no mesmo horário.',
    type: 'combo',
    code: 'COMBOVIP',
    discountType: 'fixed',
    discountValue: 15,
    minSpend: 70,
    active: true,
    usageCount: 19,
    createdAt: getRelativeDateStr(-20)
  },
  {
    id: 'promo-5',
    title: 'Programa Indique um Amigo',
    description: 'Indique um amigo: seu amigo ganha R$ 15 OFF no 1º agendamento e você ganha R$ 15 de crédito no seu próximo retorno!',
    type: 'referral',
    code: 'INDIQUE15',
    discountType: 'fixed',
    discountValue: 15,
    referralBonusAmount: 15,
    active: true,
    usageCount: 12,
    createdAt: getRelativeDateStr(-15)
  },
  {
    id: 'promo-6',
    title: 'Especial Aniversariante do Mês',
    description: '25% de desconto especial em qualquer serviço durante o mês do seu aniversário.',
    type: 'birthday',
    code: 'NIVER25',
    discountType: 'percentage',
    discountValue: 25,
    active: true,
    usageCount: 8,
    createdAt: getRelativeDateStr(-90)
  }
];

