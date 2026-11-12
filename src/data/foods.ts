/** Snacks are prepared before the day starts; drinks are made by the player. */
export type SnackId = 'pazhampori' | 'parippuvada' | 'uzhunnuvada' | 'bonda' | 'baji' | 'puffs';
export type DrinkId = 'chaya' | 'kattan' | 'kaapi' | 'vellam';
export type ItemId = SnackId | DrinkId;

export interface SnackDef { id: SnackId; ml: string; en: string; price: number; stock: number; reserve: number; perTray: number }
export interface DrinkDef { id: DrinkId; ml: string; en: string; price: number; color: number }

export const SNACKS: Record<SnackId, SnackDef> = {
  pazhampori: { id: 'pazhampori', ml: 'പഴംപൊരി', en: 'Pazhampori', price: 15, stock: 3, reserve: 4, perTray: 6 },
  parippuvada: { id: 'parippuvada', ml: 'പരിപ്പുവട', en: 'Parippu vada', price: 10, stock: 4, reserve: 4, perTray: 8 },
  uzhunnuvada: { id: 'uzhunnuvada', ml: 'ഉഴുന്നുവട', en: 'Uzhunnu vada', price: 10, stock: 4, reserve: 3, perTray: 8 },
  bonda: { id: 'bonda', ml: 'ബോണ്ട', en: 'Bonda', price: 10, stock: 2, reserve: 0, perTray: 8 },
  baji: { id: 'baji', ml: 'ബജി', en: 'Baji', price: 12, stock: 3, reserve: 2, perTray: 6 },
  puffs: { id: 'puffs', ml: 'പഫ്സ്', en: 'Egg puffs', price: 20, stock: 3, reserve: 3, perTray: 6 },
};
export const SNACK_ORDER: SnackId[] = ['pazhampori', 'parippuvada', 'uzhunnuvada', 'bonda', 'baji', 'puffs'];

export const DRINKS: Record<DrinkId, DrinkDef> = {
  chaya: { id: 'chaya', ml: 'ചായ', en: 'Chaya (milk tea)', price: 12, color: 0xc9945a },
  kattan: { id: 'kattan', ml: 'കട്ടൻ', en: 'Kattan (black tea)', price: 10, color: 0x7a2e0e },
  kaapi: { id: 'kaapi', ml: 'കാപ്പി', en: 'Kaapi (coffee)', price: 15, color: 0x6b4126 },
  vellam: { id: 'vellam', ml: 'വെള്ളം', en: 'Water', price: 0, color: 0xcfe6f0 },
};
export const isSnack = (id: string): id is SnackId => id in SNACKS;
export const isDrink = (id: string): id is DrinkId => id in DRINKS;
export const itemMl = (id: ItemId) => (isSnack(id) ? SNACKS[id].ml : DRINKS[id as DrinkId].ml);
export const itemEn = (id: ItemId) => (isSnack(id) ? SNACKS[id].en : DRINKS[id as DrinkId].en);
export const itemPrice = (id: ItemId) => (isSnack(id) ? SNACKS[id].price : DRINKS[id as DrinkId].price);

export const ML_NUM = ['', 'ഒരു', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്'];
export const EN_NUM = ['', 'one', 'two', 'three', 'four', 'five'];
