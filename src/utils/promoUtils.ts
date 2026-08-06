import { Promotion, Service } from '../types';

export function findMatchingHappyHour(
  promotions: Promotion[],
  service: Service | null | undefined,
  date: string, // YYYY-MM-DD
  time: string // HH:mm
): Promotion | null {
  if (!promotions || !service || !date || !time) return null;

  // Find active happy_hour promotions
  const happyHourPromos = promotions.filter(
    (p) => p.active && p.type === 'happy_hour'
  );
  if (happyHourPromos.length === 0) return null;

  // Get selected day of week (0-6)
  const dateObj = new Date(date + 'T12:00:00');
  const dayOfWeek = dateObj.getDay();

  // Helper to convert "HH:mm" to minutes from midnight
  const timeToMinutes = (timeStr: string) => {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  };
  const selectedMin = timeToMinutes(time);

  for (const promo of happyHourPromos) {
    // Check service compatibility if any service ids are defined
    if (promo.applicableServiceIds && promo.applicableServiceIds.length > 0) {
      if (!promo.applicableServiceIds.includes(service.id)) {
        continue;
      }
    }

    // Check min spend if defined
    if (promo.minSpend && service.price < promo.minSpend) {
      continue;
    }

    // Check day of week
    const days = promo.happyHourDays || [2, 3, 4]; // Default Ter, Qua, Qui if not set
    if (!days.includes(dayOfWeek)) {
      continue;
    }

    // Check time range
    if (promo.happyHourStart && promo.happyHourEnd) {
      const startMin = timeToMinutes(promo.happyHourStart);
      const endMin = timeToMinutes(promo.happyHourEnd);
      if (selectedMin >= startMin && selectedMin <= endMin) {
        return promo; // Found matching Happy Hour!
      }
    }
  }

  return null;
}

export function calculateDiscount(
  promo: Promotion,
  originalPrice: number
): { discountAmount: number; finalPrice: number } {
  let discount = 0;
  if (promo.discountType === 'percentage') {
    discount = (originalPrice * promo.discountValue) / 100;
  } else if (promo.discountType === 'fixed') {
    discount = promo.discountValue;
  } else if (promo.discountType === 'free_service') {
    discount = originalPrice;
  }

  discount = Math.min(discount, originalPrice);
  return {
    discountAmount: discount,
    finalPrice: originalPrice - discount
  };
}
