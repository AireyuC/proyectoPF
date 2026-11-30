// src/features/reception/utils/deviceColors.ts

export interface ColorSwatch {
  name: string;
  hex: string;
  darkBorder?: boolean;
}

export interface PaletteResult {
  type: 'APPLE_MODEL' | 'APPLE_GENERIC' | 'SAMSUNG_MODEL' | 'SAMSUNG_GENERIC' | 'UNIVERSAL';
  title: string;
  modelDetected?: string;
  swatches: ColorSwatch[];
}

// ========================================================
// COLORES ESPECÍFICOS DE APPLE IPHONE POR MODELO
// ========================================================
const IPHONE_MODEL_PALETTES: Array<{
  match: (norm: string) => boolean;
  modelName: string;
  swatches: ColorSwatch[];
}> = [
  // iPhone 16 Pro / Pro Max
  {
    match: norm => norm.includes('16') && (norm.includes('pro') || norm.includes('max')),
    modelName: 'iPhone 16 Pro / Pro Max',
    swatches: [
      { name: 'Titanio Desierto', hex: '#C3B29E' },
      { name: 'Titanio Natural', hex: '#9F9990' },
      { name: 'Titanio Blanco', hex: '#E3E4E5', darkBorder: true },
      { name: 'Titanio Negro', hex: '#3C3B37' }
    ]
  },
  // iPhone 16 / 16 Plus
  {
    match: norm => norm.includes('16'),
    modelName: 'iPhone 16 / 16 Plus',
    swatches: [
      { name: 'Ultramar (Azul Ultramarine)', hex: '#44588E' },
      { name: 'Verde Azulado (Teal)', hex: '#86AEA5' },
      { name: 'Rosa', hex: '#EBBAC2' },
      { name: 'Blanco', hex: '#F5F6F8', darkBorder: true },
      { name: 'Negro', hex: '#2C2F33' }
    ]
  },
  // iPhone 15 Pro / Pro Max
  {
    match: norm => norm.includes('15') && (norm.includes('pro') || norm.includes('max')),
    modelName: 'iPhone 15 Pro / Pro Max',
    swatches: [
      { name: 'Titanio Natural', hex: '#9F9990' },
      { name: 'Titanio Azul', hex: '#3F4856' },
      { name: 'Titanio Blanco', hex: '#E3E4E5', darkBorder: true },
      { name: 'Titanio Negro', hex: '#3C3B37' }
    ]
  },
  // iPhone 15 / 15 Plus
  {
    match: norm => norm.includes('15'),
    modelName: 'iPhone 15 / 15 Plus',
    swatches: [
      { name: 'Rosa Pastel', hex: '#E6C7C2' },
      { name: 'Amarillo Pastel', hex: '#F4E8CE' },
      { name: 'Verde Pastel', hex: '#D2DFD4' },
      { name: 'Azul Claro', hex: '#D3E0E6' },
      { name: 'Negro', hex: '#333638' }
    ]
  },
  // iPhone 14 Pro / Pro Max
  {
    match: norm => norm.includes('14') && (norm.includes('pro') || norm.includes('max')),
    modelName: 'iPhone 14 Pro / Pro Max',
    swatches: [
      { name: 'Morado Oscuro (Deep Purple)', hex: '#48384D' },
      { name: 'Oro (Gold)', hex: '#FCEBD3' },
      { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true },
      { name: 'Negro Espacial (Space Black)', hex: '#323031' }
    ]
  },
  // iPhone 14 / 14 Plus
  {
    match: norm => norm.includes('14'),
    modelName: 'iPhone 14 / 14 Plus',
    swatches: [
      { name: 'Medianoche (Midnight)', hex: '#1E2530' },
      { name: 'Blanco Estelar (Starlight)', hex: '#F0EBE3', darkBorder: true },
      { name: 'Azul', hex: '#A0B3C6' },
      { name: 'Púrpura', hex: '#E5DDEA' },
      { name: 'Product(RED)', hex: '#BA0C2F' },
      { name: 'Amarillo', hex: '#F9E47A' }
    ]
  },
  // iPhone 13 Pro / Pro Max
  {
    match: norm => norm.includes('13') && (norm.includes('pro') || norm.includes('max')),
    modelName: 'iPhone 13 Pro / Pro Max',
    swatches: [
      { name: 'Azul Sierra (Sierra Blue)', hex: '#9BB5CE' },
      { name: 'Verde Alpino (Alpine Green)', hex: '#4F5B4E' },
      { name: 'Grafito', hex: '#535150' },
      { name: 'Oro (Gold)', hex: '#FCEBD3' },
      { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true }
    ]
  },
  // iPhone 13 / 13 mini
  {
    match: norm => norm.includes('13'),
    modelName: 'iPhone 13 / 13 mini',
    swatches: [
      { name: 'Medianoche (Midnight)', hex: '#1E2530' },
      { name: 'Blanco Estelar (Starlight)', hex: '#F0EBE3', darkBorder: true },
      { name: 'Azul', hex: '#2C4353' },
      { name: 'Rosa Pastel', hex: '#FED3D7' },
      { name: 'Verde', hex: '#394C38' },
      { name: 'Product(RED)', hex: '#BA0C2F' }
    ]
  },
  // iPhone 12 Pro / Pro Max
  {
    match: norm => norm.includes('12') && (norm.includes('pro') || norm.includes('max')),
    modelName: 'iPhone 12 Pro / Pro Max',
    swatches: [
      { name: 'Azul Pacífico (Pacific Blue)', hex: '#2C4353' },
      { name: 'Grafito', hex: '#535150' },
      { name: 'Oro (Gold)', hex: '#FCEBD3' },
      { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true }
    ]
  },
  // iPhone 12 / 12 mini
  {
    match: norm => norm.includes('12'),
    modelName: 'iPhone 12 / 12 mini',
    swatches: [
      { name: 'Negro', hex: '#1F2022' },
      { name: 'Blanco', hex: '#F0EBE3', darkBorder: true },
      { name: 'Azul', hex: '#264E70' },
      { name: 'Verde Menta', hex: '#AEE1CD' },
      { name: 'Púrpura', hex: '#BDB0D0' },
      { name: 'Product(RED)', hex: '#BA0C2F' }
    ]
  },
  // iPhone 11 Pro / Pro Max
  {
    match: norm => norm.includes('11') && (norm.includes('pro') || norm.includes('max')),
    modelName: 'iPhone 11 Pro / Pro Max',
    swatches: [
      { name: 'Verde Noche (Midnight Green)', hex: '#4E5851' },
      { name: 'Gris Espacial (Space Gray)', hex: '#4C4A48' },
      { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true },
      { name: 'Oro (Gold)', hex: '#ECCEB3' }
    ]
  },
  // iPhone 11
  {
    match: norm => norm.includes('11'),
    modelName: 'iPhone 11',
    swatches: [
      { name: 'Negro', hex: '#1F2022' },
      { name: 'Blanco', hex: '#F0EBE3', darkBorder: true },
      { name: 'Verde Claro', hex: '#CBE7D7' },
      { name: 'Amarillo', hex: '#FFE680' },
      { name: 'Púrpura', hex: '#D1CDDA' },
      { name: 'Product(RED)', hex: '#BA0C2F' }
    ]
  },
  // iPhone SE (2da y 3ra generación)
  {
    match: norm => norm.includes('se'),
    modelName: 'iPhone SE',
    swatches: [
      { name: 'Medianoche (Midnight)', hex: '#1E2530' },
      { name: 'Blanco Estelar (Starlight)', hex: '#F0EBE3', darkBorder: true },
      { name: 'Product(RED)', hex: '#BA0C2F' }
    ]
  },
  // iPhone XR
  {
    match: norm => norm.includes('xr'),
    modelName: 'iPhone XR',
    swatches: [
      { name: 'Negro', hex: '#1F2022' },
      { name: 'Blanco', hex: '#F0EBE3', darkBorder: true },
      { name: 'Azul', hex: '#4A90E2' },
      { name: 'Amarillo', hex: '#FFD13B' },
      { name: 'Coral', hex: '#FF6E52' },
      { name: 'Product(RED)', hex: '#BA0C2F' }
    ]
  },
  // iPhone X / XS / XS Max
  {
    match: norm => norm.includes('xs') || norm === 'x' || norm.includes('iphone x'),
    modelName: 'iPhone X / XS',
    swatches: [
      { name: 'Gris Espacial', hex: '#4C4A48' },
      { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true },
      { name: 'Oro (Gold)', hex: '#ECCEB3' }
    ]
  },
  // iPhone 8 / 7 / 6
  {
    match: norm => norm.includes('8') || norm.includes('7') || norm.includes('6'),
    modelName: 'iPhone Serie 6 / 7 / 8',
    swatches: [
      { name: 'Negro Mate', hex: '#1F2022' },
      { name: 'Jet Black (Brillante)', hex: '#0B0B0B' },
      { name: 'Gris Espacial', hex: '#4C4A48' },
      { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true },
      { name: 'Oro (Gold)', hex: '#ECCEB3' },
      { name: 'Oro Rosa (Rose Gold)', hex: '#E8B4B8' },
      { name: 'Product(RED)', hex: '#BA0C2F' }
    ]
  }
];

export const APPLE_GENERIC_SWATCHES: ColorSwatch[] = [
  { name: 'Titanio Natural', hex: '#9F9990' },
  { name: 'Titanio Negro', hex: '#3C3B37' },
  { name: 'Titanio Blanco', hex: '#E3E4E5', darkBorder: true },
  { name: 'Titanio Desierto', hex: '#C3B29E' },
  { name: 'Titanio Azul', hex: '#3F4856' },
  { name: 'Morado Oscuro (Deep Purple)', hex: '#48384D' },
  { name: 'Azul Sierra', hex: '#9BB5CE' },
  { name: 'Verde Alpino', hex: '#4F5B4E' },
  { name: 'Medianoche (Midnight)', hex: '#1E2530' },
  { name: 'Blanco Estelar (Starlight)', hex: '#F0EBE3', darkBorder: true },
  { name: 'Product(RED)', hex: '#BA0C2F' },
  { name: 'Oro (Gold)', hex: '#FCEBD3' },
  { name: 'Grafito / Gris Espacial', hex: '#535150' },
  { name: 'Plata (Silver)', hex: '#E2E4E1', darkBorder: true },
  { name: 'Negro Mate', hex: '#1F2022' },
  { name: 'Azul Pacífico', hex: '#2C4353' },
  { name: 'Rosa Pastel', hex: '#FED3D7' },
  { name: 'Amarillo', hex: '#F9E47A' },
  { name: 'Verde Menta', hex: '#AEE1CD' }
];

// ========================================================
// COLORES ESPECÍFICOS DE SAMSUNG GALAXY POR MODELO
// ========================================================
const SAMSUNG_MODEL_PALETTES: Array<{
  match: (norm: string) => boolean;
  modelName: string;
  swatches: ColorSwatch[];
}> = [
  // Galaxy S24 Ultra
  {
    match: norm => norm.includes('s24') && norm.includes('ultra'),
    modelName: 'Galaxy S24 Ultra',
    swatches: [
      { name: 'Gris Titanio (Titanium Gray)', hex: '#807E7B' },
      { name: 'Negro Titanio (Titanium Black)', hex: '#2E2F32' },
      { name: 'Violeta Titanio (Titanium Violet)', hex: '#5A5868' },
      { name: 'Amarillo Titanio (Titanium Yellow)', hex: '#E9DEBE' }
    ]
  },
  // Galaxy S24 / S24+
  {
    match: norm => norm.includes('s24'),
    modelName: 'Galaxy S24 / S24+',
    swatches: [
      { name: 'Negro Ónix (Onyx Black)', hex: '#242526' },
      { name: 'Gris Mármol (Marble Gray)', hex: '#C5C6C8' },
      { name: 'Violeta Cobalto (Cobalt Violet)', hex: '#504B67' },
      { name: 'Amarillo Ámbar (Amber Yellow)', hex: '#EFE3C3' }
    ]
  },
  // Galaxy S23 Ultra / S23 / S23+
  {
    match: norm => norm.includes('s23') && !norm.includes('fe'),
    modelName: 'Galaxy Serie S23',
    swatches: [
      { name: 'Phantom Black (Negro Fantasma)', hex: '#1B1B1D' },
      { name: 'Cream (Crema / Marfil)', hex: '#EFECE1', darkBorder: true },
      { name: 'Green (Verde Botella)', hex: '#39433B' },
      { name: 'Lavender (Lavanda)', hex: '#D4C9DF' }
    ]
  },
  // Galaxy S23 FE
  {
    match: norm => norm.includes('s23') && norm.includes('fe'),
    modelName: 'Galaxy S23 FE',
    swatches: [
      { name: 'Mint (Menta)', hex: '#BDD4C8' },
      { name: 'Graphite (Grafito)', hex: '#393B3F' },
      { name: 'Cream (Crema)', hex: '#F2EFEB', darkBorder: true },
      { name: 'Purple (Morado)', hex: '#887796' }
    ]
  },
  // Galaxy S22 Ultra
  {
    match: norm => norm.includes('s22') && norm.includes('ultra'),
    modelName: 'Galaxy S22 Ultra',
    swatches: [
      { name: 'Phantom Black', hex: '#1B1B1D' },
      { name: 'Phantom White', hex: '#F3F3F3', darkBorder: true },
      { name: 'Burgundy (Borgoña / Vinotinto)', hex: '#582A35' },
      { name: 'Green (Verde)', hex: '#2F3B35' }
    ]
  },
  // Galaxy S22 / S22+
  {
    match: norm => norm.includes('s22'),
    modelName: 'Galaxy S22 / S22+',
    swatches: [
      { name: 'Phantom Black', hex: '#1B1B1D' },
      { name: 'Phantom White', hex: '#F3F3F3', darkBorder: true },
      { name: 'Green (Verde)', hex: '#2F3B35' },
      { name: 'Pink Gold (Oro Rosa)', hex: '#ECC4B8' }
    ]
  },
  // Galaxy S21 Ultra / S21+ / S21 / FE
  {
    match: norm => norm.includes('s21'),
    modelName: 'Galaxy Serie S21',
    swatches: [
      { name: 'Phantom Black', hex: '#1B1B1D' },
      { name: 'Phantom Silver', hex: '#D8DBDE', darkBorder: true },
      { name: 'Phantom Violet', hex: '#7D728A' },
      { name: 'Phantom Gray', hex: '#4E5054' },
      { name: 'Phantom White', hex: '#F3F3F3', darkBorder: true },
      { name: 'Phantom Pink', hex: '#E8B6BA' }
    ]
  },
  // Galaxy S20 / S20 FE
  {
    match: norm => norm.includes('s20'),
    modelName: 'Galaxy Serie S20',
    swatches: [
      { name: 'Cloud Navy (Azul Marino)', hex: '#273248' },
      { name: 'Cloud Lavender', hex: '#CDC6DE' },
      { name: 'Cloud Mint (Menta)', hex: '#BCD8C1' },
      { name: 'Cloud Red (Rojo)', hex: '#C83C3C' },
      { name: 'Cloud White', hex: '#F4F4F4', darkBorder: true },
      { name: 'Cosmic Gray', hex: '#53565A' }
    ]
  },
  // Galaxy Plegables Z Fold
  {
    match: norm => norm.includes('fold'),
    modelName: 'Galaxy Z Fold',
    swatches: [
      { name: 'Silver Shadow (Plata Sombra)', hex: '#CBCDCE', darkBorder: true },
      { name: 'Navy (Azul Marino)', hex: '#232F3E' },
      { name: 'Phantom Black', hex: '#1B1B1D' },
      { name: 'Icy Blue (Azul Hielo)', hex: '#B8CEDB' },
      { name: 'Cream (Crema)', hex: '#EFECE1', darkBorder: true }
    ]
  },
  // Galaxy Plegables Z Flip
  {
    match: norm => norm.includes('flip'),
    modelName: 'Galaxy Z Flip',
    swatches: [
      { name: 'Mint (Menta)', hex: '#C8DFC9' },
      { name: 'Yellow (Amarillo)', hex: '#EBE0A8' },
      { name: 'Silver Shadow', hex: '#CBCDCE', darkBorder: true },
      { name: 'Lavender (Lavanda)', hex: '#D4C9DF' },
      { name: 'Graphite (Grafito)', hex: '#343538' },
      { name: 'Bora Purple', hex: '#8D6B9C' }
    ]
  },
  // Galaxy Note 20 / Note 10
  {
    match: norm => norm.includes('note'),
    modelName: 'Galaxy Note',
    swatches: [
      { name: 'Mystic Bronze', hex: '#A86F58' },
      { name: 'Mystic Black', hex: '#1B1B1D' },
      { name: 'Mystic White', hex: '#F3F3F3', darkBorder: true },
      { name: 'Aura Glow (Tornasol)', hex: '#B7C4CF' }
    ]
  },
  // Galaxy Serie A (A55, A54, A35, A34, etc.)
  {
    match: norm => norm.includes('a55') || norm.includes('a54') || norm.includes('a35') || norm.includes('a34') || norm.includes('a25') || norm.includes('a15'),
    modelName: 'Galaxy Serie A',
    swatches: [
      { name: 'Awesome Navy (Azul Marino)', hex: '#232F3E' },
      { name: 'Awesome Iceblue (Azul Hielo)', hex: '#C3DCED' },
      { name: 'Awesome Lemon (Amarillo)', hex: '#F5EDA8' },
      { name: 'Awesome Lilac (Lila)', hex: '#D1C4E9' },
      { name: 'Awesome Lime (Verde Lima)', hex: '#C6E089' },
      { name: 'Awesome Graphite (Grafito)', hex: '#3A3C40' }
    ]
  }
];

export const SAMSUNG_GENERIC_SWATCHES: ColorSwatch[] = [
  { name: 'Titanium Gray', hex: '#807E7B' },
  { name: 'Titanium Black', hex: '#2E2F32' },
  { name: 'Titanium Violet', hex: '#5A5868' },
  { name: 'Titanium Yellow', hex: '#E9DEBE' },
  { name: 'Phantom Black', hex: '#1B1B1D' },
  { name: 'Cream / Marfil', hex: '#EFECE1', darkBorder: true },
  { name: 'Green / Verde Botella', hex: '#39433B' },
  { name: 'Lavender / Lavanda', hex: '#D4C9DF' },
  { name: 'Bora Purple', hex: '#8D6B9C' },
  { name: 'Phantom White', hex: '#F3F3F3', darkBorder: true },
  { name: 'Mystic Bronze', hex: '#A86F58' },
  { name: 'Awesome Navy', hex: '#232F3E' },
  { name: 'Awesome Iceblue', hex: '#C3DCED' },
  { name: 'Awesome Lemon', hex: '#F5EDA8' },
  { name: 'Plata / Silver', hex: '#D6D9DD', darkBorder: true }
];

// ========================================================
// PALETA UNIVERSAL / GENERAL PARA TODAS LAS DEMÁS MARCAS
// (Xiaomi, Motorola, Infinix, Tecno, Honor, Huawei, etc.)
// ========================================================
export const UNIVERSAL_COLOR_SWATCHES: ColorSwatch[] = [
  { name: 'Negro Grafito', hex: '#111827' },
  { name: 'Blanco Nieve', hex: '#F9FAFB', darkBorder: true },
  { name: 'Azul Real', hex: '#2563EB' },
  { name: 'Azul Marino', hex: '#1E3A8A' },
  { name: 'Gris / Plata', hex: '#9CA3AF' },
  { name: 'Titanio / Gris Oscuro', hex: '#4B5563' },
  { name: 'Dorado / Oro', hex: '#D97706' },
  { name: 'Verde Esmeralda', hex: '#16A34A' },
  { name: 'Verde Menta / Lima', hex: '#4ADE80' },
  { name: 'Rojo Carmesí', hex: '#DC2626' },
  { name: 'Morado / Violeta', hex: '#9333EA' },
  { name: 'Celeste / Cyan', hex: '#00E5FF' },
  { name: 'Rosa Pastel', hex: '#F472B6' },
  { name: 'Naranja', hex: '#EA580C' },
  { name: 'Amarillo', hex: '#EAB308' },
  { name: 'Marrón / Bronce', hex: '#78350F' }
];

// ========================================================
// DETECTOR INTELIGENTE DE PALETA SEGÚN MARCA Y MODELO
// ========================================================
export function getDeviceColorPalette(brand: string, model: string): PaletteResult {
  const normBrand = (brand || '').trim().toLowerCase();
  const normModel = (model || '').trim().toLowerCase();

  const isApple = normBrand.includes('apple') || normBrand.includes('iphone') || normModel.includes('iphone');
  const isSamsung = normBrand.includes('samsung') || normModel.includes('galaxy') || normModel.includes('samsung');

  // 1. APPLE IPHONE
  if (isApple) {
    if (normModel) {
      for (const item of IPHONE_MODEL_PALETTES) {
        if (item.match(normModel)) {
          return {
            type: 'APPLE_MODEL',
            title: `Paleta Oficial ${item.modelName}`,
            modelDetected: item.modelName,
            swatches: item.swatches
          };
        }
      }
    }
    return {
      type: 'APPLE_GENERIC',
      title: 'Paleta Oficial Apple iPhone',
      modelDetected: model ? `iPhone (${model})` : 'Apple iPhone',
      swatches: APPLE_GENERIC_SWATCHES
    };
  }

  // 2. SAMSUNG GALAXY
  if (isSamsung) {
    if (normModel) {
      for (const item of SAMSUNG_MODEL_PALETTES) {
        if (item.match(normModel)) {
          return {
            type: 'SAMSUNG_MODEL',
            title: `Paleta Oficial ${item.modelName}`,
            modelDetected: item.modelName,
            swatches: item.swatches
          };
        }
      }
    }
    return {
      type: 'SAMSUNG_GENERIC',
      title: 'Paleta Oficial Samsung Galaxy',
      modelDetected: model ? `Samsung (${model})` : 'Samsung Galaxy',
      swatches: SAMSUNG_GENERIC_SWATCHES
    };
  }

  // 3. DEMÁS MARCAS (UNIVERSAL)
  const displayBrand = brand.trim() || 'General';
  return {
    type: 'UNIVERSAL',
    title: `Paleta Universal (${displayBrand})`,
    modelDetected: model ? `${displayBrand} ${model}` : displayBrand,
    swatches: UNIVERSAL_COLOR_SWATCHES
  };
}
