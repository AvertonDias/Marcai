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

export interface TimeOffPeriod {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  reason: string;    // e.g. "Férias", "Folga", "Curso", "Licença"
  type?: 'vacation' | 'day_off' | 'other';
}

export interface DateScheduleOverride {
  date: string; // YYYY-MM-DD
  isWorkingDay: boolean; // true = trabalha nesta data (mesmo que dia da semana seja folga); false = folga nesta data (mesmo que dia da semana seja trabalho)
  workStart?: string; // "09:00"
  workEnd?: string; // "18:00"
  hasBreak?: boolean;
  breakStart?: string; // "12:00"
  breakEnd?: string; // "13:00"
  note?: string; // ex: "Plantão semana 1", "Folga alternada"
  suggestedBy?: 'professional' | 'admin';
  status?: 'approved' | 'pending';
}

export interface CustomHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  reason?: string; // Motivo ou justificativa do feriado local / municipal / comemoração
}

export interface Professional {
  id: string;
  name: string;
  role: string; // e.g. "Barbeiro Master", "Cabeleireira & Colorista"
  roles?: string[]; // Array of multiple roles/specialties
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
  dateOverrides?: Record<string, DateScheduleOverride>; // Custom schedule/day-off per exact date "YYYY-MM-DD"
  timeOffPeriods?: TimeOffPeriod[]; // Periods when pro is on vacation/folga
  holidayRules?: Record<string, boolean>; // map of date "YYYY-MM-DD" or "MM-DD" => true (works on holiday) or false (day off)
  customHolidays?: CustomHoliday[]; // Custom or municipal holidays added by the user/barbershop
  serviceIds: string[];
  active: boolean;
  password?: string;
}

export type AppointmentStatus =
  | 'pending' // pedido público aguardando confirmação do dono
  | 'scheduled'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'rejected' // pedido recusado pelo dono: libera o horário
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
  originalPrice?: number; // Pre-discount price if promotion applied
  status: AppointmentStatus;
  paymentMethod?: PaymentMethod;
  notes?: string;
  createdAt: string;
  itemsPurchased?: PurchasedProductItem[];
  commissionAmount?: number;
  isPaid?: boolean;
  promotionCode?: string;
  discountAmount?: number;
  marginBeforeMinutes?: number;
  marginAfterMinutes?: number;
  actualStart?: string; // HH:mm
  actualEnd?: string; // HH:mm
  operationalEnd?: string; // HH:mm
  origin?: 'panel' | 'public';
  /** Quando o dono confirmou ou recusou o pedido pendente (ISO). */
  decidedAt?: string;
  /** Motivo opcional informado pelo dono ao recusar o pedido. */
  rejectionReason?: string;
  stockDeductedAt?: string; // baixa de estoque já feita (idempotência)
  stockReturnedAt?: string; // devolução ao estoque já feita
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
  appointmentId?: string; // vínculo com o atendimento (baixa/devolução)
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
  loyaltyStamps?: number;
}

export type PromotionType = 
  | 'coupon'        // Cupom de Desconto (ex: CUPOM10, VERAO2026)
  | 'loyalty'       // Cartão Fidelidade (ex: 10 agendamentos = 1 presente/desconto)
  | 'happy_hour'    // Desconto Horário de Pouco Movimento (ex: Terça a Quinta 9h às 12h)
  | 'combo'         // Pacote / Combo de Serviços (ex: Cabelo + Barba com Desconto)
  | 'referral'      // Programa de Indicação (Indique um amigo e ganhe bônus)
  | 'birthday'      // Especial Aniversariantes (Desconto no mês do aniversário)
  | 'first_visit';  // Boas-Vindas / Primeiro Agendamento

export interface Promotion {
  id: string;
  title: string;
  description: string;
  type: PromotionType;
  code?: string; // Para cupons (ex: "VERAO15")
  discountType: 'percentage' | 'fixed' | 'free_service' | 'points';
  discountValue: number; // Ex: 15 (% ou R$)
  minSpend?: number; // Valor mínimo do agendamento
  validUntil?: string; // YYYY-MM-DD
  active: boolean;
  applicableServiceIds?: string[]; // IDs dos serviços elegíveis (ou todos se vazio)
  usageCount?: number;
  maxUsages?: number;
  maxUsesPerClient?: number; // Adicionado para uso único ou limite por cliente
  // Especificidades de Happy Hour
  happyHourDays?: number[]; // Dias da semana (0=Dom, 1=Seg, ... 6=Sáb)
  happyHourStart?: string; // "09:00"
  happyHourEnd?: string; // "12:00"
  // Especificidades de Fidelidade
  loyaltyTargetVisits?: number; // Ex: 10 visitas/agendamentos para prêmio
  loyaltyRewardDescription?: string; // Ex: "Corte de Cabelo Grátis"
  // Especificidades de Indicação
  referralBonusAmount?: number; // Valor em R$ concedido ao cliente
  createdAt: string;
}

export type ThemeCategory = 'barbearia' | 'salao_feminino' | 'estetica' | 'custom';

export interface ThemeConfig {
  id: string; // e.g., 'preto_premium', 'marsala', 'verde_agua', 'custom', etc.
  mode: 'light' | 'dark';
  customPrimaryColor?: string; // Single HEX code for brand color (e.g., '#B71C1C')
}

export type PixKeyType = 'cpf_cnpj' | 'phone' | 'email' | 'random';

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
  pixKeyType?: PixKeyType;
  pixBeneficiaryName?: string;
  pixCity?: string;
  pixEnabledForBooking?: boolean;
  theme?: ThemeConfig;
  primaryColor?: string;
  primaryColorHover?: string;
  secondaryColor?: string;
  secondaryColorHover?: string;
  whatsappApiUrl?: string;
  whatsappApiToken?: string;
  whatsappApiProvider?: 'web' | 'evolution' | 'generic';
  whatsappAutoSendOnBooking?: boolean;
  whatsappCustomTemplate?: string;
  whatsappReminder24h?: boolean;
  whatsappReminder2h?: boolean;
  whatsappReminder1h?: boolean;
}

export type NotificationType = 
  | 'appointment_new' 
  | 'appointment_status' 
  | 'appointment_cancel' 
  | 'loyalty' 
  | 'promo' 
  | 'inventory' 
  | 'financial' 
  | 'system';

export type NotificationTarget = 'professional' | 'client' | 'all';

export interface NotificationItem {
  id: string;
  targetRole: NotificationTarget;
  professionalId?: string;
  clientId?: string;
  title: string;
  message: string;
  type: NotificationType;
  createdAt: string; // ISO date string
  read: boolean;
  actionUrl?: string;
}

export interface NotificationSettings {
  pushEnabled: boolean;
  notifyProNewBooking: boolean;
  notifyProCancelation: boolean;
  notifyProInventoryAlert: boolean;
  notifyProFinancialGoal: boolean;
  notifyClientStatusChange: boolean;
  notifyClientLoyaltyPoints: boolean;
  notifyClientPromotions: boolean;
  vapidKey: string;
  soundEnabled: boolean;
}

/** Horário ocupado exposto na página pública: sem nome, telefone ou serviço do cliente. */
export interface PublicBusySlot {
  professionalId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  marginBeforeMinutes?: number;
  marginAfterMinutes?: number;
}

/**
 * Documento público enxuto do salão (salons/{id}/public_data/profile).
 * É a ÚNICA coisa que o visitante sem login lê: sem custo, comissão,
 * telefone de profissional/cliente, financeiro ou token de WhatsApp.
 */
export interface PublicSalonProfile {
  config: SalonConfig;
  professionals: Professional[];
  services: Service[];
  promotions: Promotion[];
  busySlots: PublicBusySlot[];
  updatedAt: string;
}
