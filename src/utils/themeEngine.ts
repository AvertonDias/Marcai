import { ThemeCategory, ThemeConfig } from '../types';

export interface ThemePalette {
  id: string;
  name: string;
  category: ThemeCategory;
  mode: 'light' | 'dark';
  primary: string;         // Main brand color (HEX)
  primaryHover: string;    // Hover state
  primaryLight: string;    // Very soft tint for badges/selection
  bg: string;              // Page background
  cardBg: string;          // Card background
  cardBorder: string;      // Border color
  text: string;            // Main text color (calculated for WCAG contrast)
  textMuted: string;       // Muted/secondary text color
  buttonBg: string;        // Main action button background
  buttonText: string;      // Action button text color (calculated for WCAG contrast)
  accent: string;          // Highlight/accent color
  isCustom?: boolean;
}

// Helper: Convert HEX to HSL
export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  let c = hex.replace('#', '');
  if (c.length === 3) {
    c = c.split('').map((char) => char + char).join('');
  }
  const r = parseInt(c.substring(0, 2), 16) / 255;
  const g = parseInt(c.substring(2, 4), 16) / 255;
  const b = parseInt(c.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// Helper: Convert HSL to HEX
export function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (0 <= h && h < 60) {
    r = c; g = x; b = 0;
  } else if (60 <= h && h < 120) {
    r = x; g = c; b = 0;
  } else if (120 <= h && h < 180) {
    r = 0; g = c; b = x;
  } else if (180 <= h && h < 240) {
    r = 0; g = x; b = c;
  } else if (240 <= h && h < 300) {
    r = x; g = 0; b = c;
  } else if (300 <= h && h < 360) {
    r = c; g = 0; b = x;
  }

  const rHex = Math.round((r + m) * 255).toString(16).padStart(2, '0');
  const gHex = Math.round((g + m) * 255).toString(16).padStart(2, '0');
  const bHex = Math.round((b + m) * 255).toString(16).padStart(2, '0');

  return `#${rHex}${gHex}${bHex}`.toLowerCase();
}

// Calculate relative luminance for WCAG contrast
export function getRelativeLuminance(hex: string): number {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  if (c.length !== 6) return 0.5;

  const r = parseInt(c.substring(0, 2), 16) / 255;
  const g = parseInt(c.substring(2, 4), 16) / 255;
  const b = parseInt(c.substring(4, 6), 16) / 255;

  const sRGB = [r, g, b].map((val) => {
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });

  return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
}

// Determine best readable text color (#ffffff or #0f172a) on any background
export function getContrastingTextColor(bgColor: string): string {
  const lum = getRelativeLuminance(bgColor);
  return lum > 0.42 ? '#0f172a' : '#ffffff';
}

// Adjust lightness of a HEX color
export function adjustLightness(hex: string, amount: number): string {
  const { h, s, l } = hexToHsl(hex);
  const newL = Math.max(0, Math.min(100, l + amount));
  return hslToHex(h, s, newL);
}

export interface PresetThemeDef {
  id: string;
  name: string;
  category: ThemeCategory;
  light: {
    primary: string;
    primaryHover: string;
    bg: string;
    cardBg: string;
    cardBorder: string;
    text: string;
    textMuted: string;
    buttonBg: string;
    buttonText: string;
    accent: string;
  };
  dark: {
    primary: string;
    primaryHover: string;
    bg: string;
    cardBg: string;
    cardBorder: string;
    text: string;
    textMuted: string;
    buttonBg: string;
    buttonText: string;
    accent: string;
  };
}

// Preset themes divided into 3 main categories (Barbearia, Salão Feminino, Estética)
export const PRESET_THEMES: PresetThemeDef[] = [
  // CATEGORIA 1: BARBEARIA
  {
    id: 'preto_premium',
    name: 'Preto Premium',
    category: 'barbearia',
    light: {
      primary: '#111111',
      primaryHover: '#222222',
      bg: '#F3F4F6',
      cardBg: '#FFFFFF',
      cardBorder: '#E5E7EB',
      text: '#111827',
      textMuted: '#6B7280',
      buttonBg: '#111111',
      buttonText: '#FFFFFF',
      accent: '#374151'
    },
    dark: {
      primary: '#222222',
      primaryHover: '#333333',
      bg: '#0A0A0A',
      cardBg: '#1A1A1A',
      cardBorder: '#282828',
      text: '#FFFFFF',
      textMuted: '#A3A3A3',
      buttonBg: '#222222',
      buttonText: '#FFFFFF',
      accent: '#444444'
    }
  },
  {
    id: 'cafe_vintage',
    name: 'Café Vintage',
    category: 'barbearia',
    light: {
      primary: '#78350F',
      primaryHover: '#5B2106',
      bg: '#FEF3C7',
      cardBg: '#FFFFFF',
      cardBorder: '#FDE68A',
      text: '#451A03',
      textMuted: '#92400E',
      buttonBg: '#78350F',
      buttonText: '#FFFFFF',
      accent: '#B45309'
    },
    dark: {
      primary: '#D97706',
      primaryHover: '#B45309',
      bg: '#1C130D',
      cardBg: '#2A1E17',
      cardBorder: '#3D2C22',
      text: '#FEF3C7',
      textMuted: '#D97706',
      buttonBg: '#78350F',
      buttonText: '#FFFFFF',
      accent: '#F59E0B'
    }
  },
  {
    id: 'azul_marinho',
    name: 'Azul Marinho',
    category: 'barbearia',
    light: {
      primary: '#1E3A8A',
      primaryHover: '#1E40AF',
      bg: '#F0F9FF',
      cardBg: '#FFFFFF',
      cardBorder: '#BAE6FD',
      text: '#0F172A',
      textMuted: '#0369A1',
      buttonBg: '#1E3A8A',
      buttonText: '#FFFFFF',
      accent: '#2563EB'
    },
    dark: {
      primary: '#38BDF8',
      primaryHover: '#0EA5E9',
      bg: '#0A1120',
      cardBg: '#111C33',
      cardBorder: '#1E293B',
      text: '#F8FAFC',
      textMuted: '#94A3B8',
      buttonBg: '#1E3A8A',
      buttonText: '#FFFFFF',
      accent: '#60A5FA'
    }
  },
  {
    id: 'cinza_chumbo',
    name: 'Cinza Chumbo',
    category: 'barbearia',
    light: {
      primary: '#334155',
      primaryHover: '#1E293B',
      bg: '#F1F5F9',
      cardBg: '#FFFFFF',
      cardBorder: '#CBD5E1',
      text: '#0F172A',
      textMuted: '#475569',
      buttonBg: '#334155',
      buttonText: '#FFFFFF',
      accent: '#475569'
    },
    dark: {
      primary: '#94A3B8',
      primaryHover: '#CBD5E1',
      bg: '#0F172A',
      cardBg: '#1E293B',
      cardBorder: '#334155',
      text: '#F8FAFC',
      textMuted: '#94A3B8',
      buttonBg: '#334155',
      buttonText: '#FFFFFF',
      accent: '#CBD5E1'
    }
  },
  {
    id: 'verde_militar',
    name: 'Verde Militar',
    category: 'barbearia',
    light: {
      primary: '#3F6212',
      primaryHover: '#1A2E05',
      bg: '#F7FEE7',
      cardBg: '#FFFFFF',
      cardBorder: '#D9F99D',
      text: '#1A2E05',
      textMuted: '#4D7C0F',
      buttonBg: '#3F6212',
      buttonText: '#FFFFFF',
      accent: '#65A30D'
    },
    dark: {
      primary: '#A3E635',
      primaryHover: '#84CC16',
      bg: '#111A0E',
      cardBg: '#1A2715',
      cardBorder: '#283A20',
      text: '#F7FEE7',
      textMuted: '#A3E635',
      buttonBg: '#3F6212',
      buttonText: '#FFFFFF',
      accent: '#BEF264'
    }
  },

  // CATEGORIA 2: SALÃO FEMININO
  {
    id: 'rosa',
    name: 'Rosa',
    category: 'salao_feminino',
    light: {
      primary: '#DB2777',
      primaryHover: '#BE185D',
      bg: '#FDF2F8',
      cardBg: '#FFFFFF',
      cardBorder: '#FBCFE8',
      text: '#831843',
      textMuted: '#BE185D',
      buttonBg: '#DB2777',
      buttonText: '#FFFFFF',
      accent: '#EC4899'
    },
    dark: {
      primary: '#F472B6',
      primaryHover: '#EC4899',
      bg: '#1F0B18',
      cardBg: '#2D1224',
      cardBorder: '#4A1B3B',
      text: '#FDF2F8',
      textMuted: '#F472B6',
      buttonBg: '#DB2777',
      buttonText: '#FFFFFF',
      accent: '#F472B6'
    }
  },
  {
    id: 'marsala',
    name: 'Marsala',
    category: 'salao_feminino',
    light: {
      primary: '#8C1D40',
      primaryHover: '#A1234A',
      bg: '#F9F2F4',
      cardBg: '#FFFFFF',
      cardBorder: '#E8D0D8',
      text: '#3D0B1B',
      textMuted: '#8C1D40',
      buttonBg: '#A1234A',
      buttonText: '#FFFFFF',
      accent: '#C22D5A'
    },
    dark: {
      primary: '#E0527B',
      primaryHover: '#F472B6',
      bg: '#1A050C',
      cardBg: '#2B0A15',
      cardBorder: '#451022',
      text: '#F9F2F4',
      textMuted: '#E0527B',
      buttonBg: '#8C1D40',
      buttonText: '#FFFFFF',
      accent: '#E0527B'
    }
  },
  {
    id: 'lilas',
    name: 'Lilás',
    category: 'salao_feminino',
    light: {
      primary: '#7C3AED',
      primaryHover: '#6D28D9',
      bg: '#F5F3FF',
      cardBg: '#FFFFFF',
      cardBorder: '#DDD6FE',
      text: '#4C1D95',
      textMuted: '#6D28D9',
      buttonBg: '#7C3AED',
      buttonText: '#FFFFFF',
      accent: '#8B5CF6'
    },
    dark: {
      primary: '#A78BFA',
      primaryHover: '#8B5CF6',
      bg: '#130924',
      cardBg: '#20103C',
      cardBorder: '#361A62',
      text: '#F5F3FF',
      textMuted: '#A78BFA',
      buttonBg: '#7C3AED',
      buttonText: '#FFFFFF',
      accent: '#C4B5FD'
    }
  },
  {
    id: 'champagne',
    name: 'Champagne',
    category: 'salao_feminino',
    light: {
      primary: '#B48A3C',
      primaryHover: '#96712A',
      bg: '#FAF8F2',
      cardBg: '#FFFFFF',
      cardBorder: '#EBDCB9',
      text: '#3A2B0F',
      textMuted: '#B48A3C',
      buttonBg: '#B48A3C',
      buttonText: '#FFFFFF',
      accent: '#D4AF37'
    },
    dark: {
      primary: '#D4AF37',
      primaryHover: '#E5C158',
      bg: '#17130A',
      cardBg: '#262010',
      cardBorder: '#3D331A',
      text: '#FAF8F2',
      textMuted: '#D4AF37',
      buttonBg: '#B48A3C',
      buttonText: '#FFFFFF',
      accent: '#F0D478'
    }
  },
  {
    id: 'coral',
    name: 'Coral',
    category: 'salao_feminino',
    light: {
      primary: '#E11D48',
      primaryHover: '#BE123C',
      bg: '#FFF1F2',
      cardBg: '#FFFFFF',
      cardBorder: '#FECDD3',
      text: '#881337',
      textMuted: '#E11D48',
      buttonBg: '#E11D48',
      buttonText: '#FFFFFF',
      accent: '#F43F5E'
    },
    dark: {
      primary: '#FB7185',
      primaryHover: '#F43F5E',
      bg: '#21080E',
      cardBg: '#330E17',
      cardBorder: '#521626',
      text: '#FFF1F2',
      textMuted: '#FB7185',
      buttonBg: '#E11D48',
      buttonText: '#FFFFFF',
      accent: '#FDA4AF'
    }
  },

  // CATEGORIA 3: ESTÉTICA
  {
    id: 'verde_agua',
    name: 'Verde Água',
    category: 'estetica',
    light: {
      primary: '#0D9488',
      primaryHover: '#0F766E',
      bg: '#F0FDFA',
      cardBg: '#FFFFFF',
      cardBorder: '#CCFBF1',
      text: '#134E4A',
      textMuted: '#0D9488',
      buttonBg: '#0D9488',
      buttonText: '#FFFFFF',
      accent: '#14B8A6'
    },
    dark: {
      primary: '#2DD4BF',
      primaryHover: '#14B8A6',
      bg: '#061B19',
      cardBg: '#0B2D29',
      cardBorder: '#134E4A',
      text: '#F0FDFA',
      textMuted: '#2DD4BF',
      buttonBg: '#0D9488',
      buttonText: '#FFFFFF',
      accent: '#5EEAD4'
    }
  },
  {
    id: 'lavanda',
    name: 'Lavanda',
    category: 'estetica',
    light: {
      primary: '#6D28D9',
      primaryHover: '#5B21B6',
      bg: '#FAF5FF',
      cardBg: '#FFFFFF',
      cardBorder: '#E9D5FF',
      text: '#581C87',
      textMuted: '#7E22CE',
      buttonBg: '#6D28D9',
      buttonText: '#FFFFFF',
      accent: '#8B5CF6'
    },
    dark: {
      primary: '#C084FC',
      primaryHover: '#A855F7',
      bg: '#170B28',
      cardBg: '#251142',
      cardBorder: '#3B1A69',
      text: '#FAF5FF',
      textMuted: '#C084FC',
      buttonBg: '#6D28D9',
      buttonText: '#FFFFFF',
      accent: '#E9D5FF'
    }
  },
  {
    id: 'azul_serenity',
    name: 'Azul Serenity',
    category: 'estetica',
    light: {
      primary: '#0284C7',
      primaryHover: '#0369A1',
      bg: '#F0F9FF',
      cardBg: '#FFFFFF',
      cardBorder: '#BAE6FD',
      text: '#0C4A6E',
      textMuted: '#0284C7',
      buttonBg: '#0284C7',
      buttonText: '#FFFFFF',
      accent: '#38BDF8'
    },
    dark: {
      primary: '#38BDF8',
      primaryHover: '#0EA5E9',
      bg: '#071724',
      cardBg: '#0D253A',
      cardBorder: '#163A5C',
      text: '#F0F9FF',
      textMuted: '#38BDF8',
      buttonBg: '#0284C7',
      buttonText: '#FFFFFF',
      accent: '#7DD3FC'
    }
  },
  {
    id: 'bege',
    name: 'Bege',
    category: 'estetica',
    light: {
      primary: '#854D0E',
      primaryHover: '#713F12',
      bg: '#FEFCE8',
      cardBg: '#FFFFFF',
      cardBorder: '#FEF08A',
      text: '#422006',
      textMuted: '#854D0E',
      buttonBg: '#854D0E',
      buttonText: '#FFFFFF',
      accent: '#CA8A04'
    },
    dark: {
      primary: '#FACC15',
      primaryHover: '#EAB308',
      bg: '#1C1809',
      cardBg: '#2B250D',
      cardBorder: '#423914',
      text: '#FEFCE8',
      textMuted: '#FACC15',
      buttonBg: '#854D0E',
      buttonText: '#FFFFFF',
      accent: '#FDE047'
    }
  },
  {
    id: 'branco_clean',
    name: 'Branco Clean',
    category: 'estetica',
    light: {
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      bg: '#FAFAFA',
      cardBg: '#FFFFFF',
      cardBorder: '#E5E5E5',
      text: '#171717',
      textMuted: '#737373',
      buttonBg: '#2563EB',
      buttonText: '#FFFFFF',
      accent: '#3B82F6'
    },
    dark: {
      primary: '#60A5FA',
      primaryHover: '#3B82F6',
      bg: '#121212',
      cardBg: '#1E1E1E',
      cardBorder: '#2D2D2D',
      text: '#F5F5F5',
      textMuted: '#A3A3A3',
      buttonBg: '#2563EB',
      buttonText: '#FFFFFF',
      accent: '#93C5FD'
    }
  }
];

// Generate complete palette from a single Custom "Cor da Marca" HEX color
export function generatePaletteFromCustomColor(
  customHex: string,
  mode: 'light' | 'dark'
): ThemePalette {
  const hex = customHex.startsWith('#') ? customHex : `#${customHex}`;
  const { h, s, l } = hexToHsl(hex);

  const buttonText = getContrastingTextColor(hex);
  const hoverHex = l > 50 ? adjustLightness(hex, -12) : adjustLightness(hex, +12);

  if (mode === 'light') {
    const primaryLight = hslToHex(h, Math.min(s, 25), 96);
    return {
      id: 'custom',
      name: 'Cor da Marca',
      category: 'custom',
      mode: 'light',
      primary: hex,
      primaryHover: hoverHex,
      primaryLight,
      bg: '#F8FAFC',
      cardBg: '#FFFFFF',
      cardBorder: '#E2E8F0',
      text: '#0F172A',
      textMuted: '#64748B',
      buttonBg: hex,
      buttonText,
      accent: hex,
      isCustom: true
    };
  } else {
    const darkBg = '#0F172A';
    const cardBg = '#1E293B';
    const cardBorder = '#334155';
    const primaryLight = hslToHex(h, Math.min(s, 30), 18);
    const darkPrimary = l < 35 ? adjustLightness(hex, +20) : hex;

    return {
      id: 'custom',
      name: 'Cor da Marca',
      category: 'custom',
      mode: 'dark',
      primary: darkPrimary,
      primaryHover: adjustLightness(darkPrimary, +10),
      primaryLight,
      bg: darkBg,
      cardBg,
      cardBorder,
      text: '#F8FAFC',
      textMuted: '#94A3B8',
      buttonBg: hex,
      buttonText,
      accent: darkPrimary,
      isCustom: true
    };
  }
}

// Master resolver function: Takes ThemeConfig (or fallback primaryColor) and returns ThemePalette
export function getThemePalette(
  themeConfig?: ThemeConfig,
  fallbackPrimaryHex?: string
): ThemePalette {
  const mode = themeConfig?.mode || 'light';
  const themeId = themeConfig?.id || (fallbackPrimaryHex ? 'custom' : 'marsala');

  if (themeId === 'custom' || (!themeId && fallbackPrimaryHex)) {
    const customColor = themeConfig?.customPrimaryColor || fallbackPrimaryHex || '#8C1D40';
    return generatePaletteFromCustomColor(customColor, mode);
  }

  const preset = PRESET_THEMES.find((p) => p.id === themeId);

  if (!preset) {
    // Fallback to Marsala
    const marsala = PRESET_THEMES.find((p) => p.id === 'marsala')!;
    const palette = mode === 'dark' ? marsala.dark : marsala.light;
    const { h, s } = hexToHsl(palette.primary);
    return {
      id: marsala.id,
      name: marsala.name,
      category: marsala.category,
      mode,
      ...palette,
      primaryLight: hslToHex(h, Math.min(s, 25), mode === 'dark' ? 18 : 96),
      isCustom: false
    };
  }

  const colorDef = mode === 'dark' ? preset.dark : preset.light;
  const { h, s } = hexToHsl(colorDef.primary);

  return {
    id: preset.id,
    name: preset.name,
    category: preset.category,
    mode,
    ...colorDef,
    primaryLight: hslToHex(h, Math.min(s, 25), mode === 'dark' ? 18 : 96),
    isCustom: false
  };
}
