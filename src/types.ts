export type ServiceCategory = 'cabelo' | 'barba' | 'unhas' | 'estetica' | 'sobrancelha' | 'outros';

export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  durationMinutes: number;
  price: number;
  description: string;
  professionalIds: string[]; // IDs of professionals who perform this
  active: boolean;
}

export interface DailySchedule {
  workStart: string;
  workEnd: string;
  hasBreak?: boolean;
  breakStart?: string;
  breakEnd?: string;
}

export interface Professional {
  id: string;
  name: string;
  role: string; // e.g. "Barbeiro Master", "Cabeleireira & Colorista", "Designer de Unhas"
  avatar: string;
  email: string;
  phone: string;
  bio: string;
  commissionRate: number; // e.g. 50 for 50%
  workingDays: number[]; // 0 = Sunday, 1 = Monday, ... 6 = Saturday
  workStart: string; // "08:00"
  workEnd: string; // "19:00"
  breakStart?: string; // "12:00"
  breakEnd?: string; // "13:00"
  dailySchedules?: Record<number, DailySchedule>; // Custom schedule per weekday (0-6)
  serviceIds: string[];
  active: boolean;
  password?: string;
}

export type AppointmentStatus = 
  | 'scheduled' 
  | 'confirmed' 
  | 'in_progress' 
  | 'completed' 
  | 'cancelled' 
  | 'no_show';

export type PaymentMethod = 'pix' | 'credit' | 'debit' | 'cash';

export interface PurchasedProductItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Appointment {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  serviceId: string;
  professionalId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  price: number; // Total service price
  status: AppointmentStatus;
  paymentMethod?: PaymentMethod;
  notes?: string;
  createdAt: string;
  itemsPurchased?: PurchasedProductItem[];
  commissionAmount?: number;
  isPaid?: boolean;
}

export type ProductCategory = 'cabelo' | 'barba' | 'unhas' | 'skincare' | 'acessorios' | 'outros';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  sku: string;
  costPrice: number;
  sellingPrice: number;
  stock: number;
  minStockAlert: number;
  brand: string;
  description?: string;
  imageUrl?: string;
}

export interface StockTransaction {
  id: string;
  productId: string;
  productName: string;
  type: 'in' | 'out' | 'sale' | 'adjustment';
  quantity: number;
  date: string; // YYYY-MM-DD HH:mm
  note?: string;
}

export type TransactionType = 'income' | 'expense';

export type FinancialCategory = 
  | 'servicos' 
  | 'venda_produtos' 
  | 'aluguel' 
  | 'comissoes' 
  | 'fornecedores' 
  | 'utilidades' 
  | 'marketing' 
  | 'equipamentos'
  | 'outros';

export interface FinancialRecord {
  id: string;
  type: TransactionType;
  category: FinancialCategory;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  relatedAppointmentId?: string;
  professionalId?: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  totalVisits: number;
  totalSpent: number;
  lastVisit?: string;
  createdAt: string;
}

export interface SalonConfig {
  name: string;
  slogan: string;
  phone: string;
  whatsapp: string;
  address: string;
  logoUrl?: string;
  allowMultiPro: boolean;
  allowProInvites?: boolean;
  proInviteCode?: string;
  pixKey?: string;
  primaryColor?: string;
  primaryColorHover?: string;
  secondaryColor?: string;
  secondaryColorHover?: string;
  whatsappApiUrl?: string;
  whatsappApiToken?: string;
  whatsappAutoSendOnBooking?: boolean;
  whatsappCustomTemplate?: string;
  whatsappReminder24h?: boolean;
  whatsappReminder2h?: boolean;
  whatsappReminder1h?: boolean;
}
