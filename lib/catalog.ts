/**
 * SKU catalog — single source of truth for every paid surface in the app.
 *
 * In production, prices come from the IAP receipt (so currency + tax is
 * correct). The numbers here are the display defaults that match what we'd
 * register in App Store Connect / Play Console.
 */

export type SkuCategory = 'subscription' | 'roses' | 'boosts' | 'super_likes' | 'peeks' | 'spotlight' | 'unlock' | 'stickers' | 'themes' | 'readreceipts' | 'gift';

export interface Sku {
  id: string;
  category: SkuCategory;
  label: string;
  description: string;
  amount_cents: number;
  currency: string;
  unit?: number; // pack size (e.g. 5 roses)
  bestValue?: boolean;
  popular?: boolean;
}

export const SKUS: Sku[] = [
  // Subscriptions
  { id: 'glow.plus.monthly',      category: 'subscription', label: 'Glow+ Monthly',      description: 'Unlimited likes, see admirers, undo, 5 super likes/mo', amount_cents:  999, currency: 'USD' },
  { id: 'glow.plus.yearly',       category: 'subscription', label: 'Glow+ Annual',       description: 'Save 50% — billed yearly',                                 amount_cents: 5999, currency: 'USD', bestValue: true },
  { id: 'glow.spotlight.monthly', category: 'subscription', label: 'Spotlight Monthly',  description: 'Everything in Glow+ plus 3 roses, 5 boosts, 5 peeks/mo',    amount_cents: 1999, currency: 'USD', popular: true },
  { id: 'glow.spotlight.yearly',  category: 'subscription', label: 'Spotlight Annual',   description: 'Save 50% — billed yearly',                                  amount_cents: 11999, currency: 'USD', bestValue: true },

  // Roses
  { id: 'pack.roses.1',  category: 'roses', label: '1 Rose',  description: 'Land at the top of their queue',  amount_cents:  199, currency: 'USD', unit: 1 },
  { id: 'pack.roses.5',  category: 'roses', label: '5 Roses', description: 'Save 30%',                         amount_cents:  699, currency: 'USD', unit: 5, popular: true },
  { id: 'pack.roses.12', category: 'roses', label: '12 Roses',description: 'Save 50%',                         amount_cents: 1199, currency: 'USD', unit: 12, bestValue: true },

  // Boosts
  { id: 'pack.boost.1', category: 'boosts', label: '1 Boost', description: '10× more views for 30 min',  amount_cents:  399, currency: 'USD', unit: 1 },
  { id: 'pack.boost.5', category: 'boosts', label: '5 Boosts',description: 'Save 25%',                     amount_cents: 1499, currency: 'USD', unit: 5, bestValue: true },

  // Super Likes
  { id: 'pack.superlikes.5',  category: 'super_likes', label: '5 Super Likes',  description: 'Stand out at first sight', amount_cents:  499, currency: 'USD', unit: 5 },
  { id: 'pack.superlikes.25', category: 'super_likes', label: '25 Super Likes', description: 'Save 40%',                  amount_cents: 1499, currency: 'USD', unit: 25, bestValue: true },

  // Peeks
  { id: 'pack.peeks.3',  category: 'peeks', label: '3 Peeks',  description: 'See who\'s at a venue without checking in', amount_cents:  499, currency: 'USD', unit: 3 },
  { id: 'pack.peeks.10', category: 'peeks', label: '10 Peeks', description: 'Save 40%',                                   amount_cents: 1499, currency: 'USD', unit: 10, bestValue: true },

  // Spotlight (venue glow)
  { id: 'spotlight.30m', category: 'spotlight', label: 'Spotlight 30 min', description: 'Glow at the top of the venue carousel', amount_cents:  499, currency: 'USD' },
  { id: 'spotlight.2h',  category: 'spotlight', label: 'Spotlight 2 hours', description: 'For the prime tonight window',         amount_cents: 1499, currency: 'USD', popular: true },
  // Power Hour
  { id: 'pack.powerhour.1', category: 'boosts', label: 'Power Hour ×1', description: '60 min mega boost — 3× a regular boost', amount_cents:  799, currency: 'USD', unit: 1, popular: true },
  { id: 'pack.powerhour.3', category: 'boosts', label: 'Power Hour ×3', description: 'Save 30%',                                amount_cents: 1699, currency: 'USD', unit: 3, bestValue: true },

  // Recover Unmatched
  { id: 'pack.recover.1', category: 'unlock', label: 'Recover 1 match', description: 'Bring back an unmatched conversation', amount_cents:  299, currency: 'USD', unit: 1 },
  { id: 'pack.recover.5', category: 'unlock', label: 'Recover 5 matches', description: 'Save 40%',                            amount_cents:  999, currency: 'USD', unit: 5, bestValue: true },

  // Travel + Incognito day passes
  { id: 'travel.1day',    category: 'unlock', label: 'Travel Mode 24h', description: 'Swipe in any city for a day',           amount_cents:  599, currency: 'USD' },
  { id: 'incognito.1day', category: 'unlock', label: 'Incognito 24h',   description: 'Hide from everyone\'s decks for a day', amount_cents:  599, currency: 'USD' },
  // Read receipts
  { id: 'readreceipts.1m', category: 'readreceipts', label: 'Read Receipts 1mo',  description: 'See when matches read your messages', amount_cents:  499, currency: 'USD' },
  { id: 'readreceipts.1y', category: 'readreceipts', label: 'Read Receipts 1yr',  description: 'Save 65% vs monthly',                  amount_cents: 1999, currency: 'USD', bestValue: true },

  // Sticker packs
  { id: 'sticker.cocktail', category: 'stickers', label: 'Cocktail Pack',  description: '12 drink stickers — Aperol, Negroni, Espresso Martini…', amount_cents: 199, currency: 'USD' },
  { id: 'sticker.neon',     category: 'stickers', label: 'Neon Pack',      description: '12 retro neon stickers',                                  amount_cents: 199, currency: 'USD' },
  { id: 'sticker.bangkok',  category: 'stickers', label: 'Bangkok Nights', description: '15 stickers — tuk-tuk, soi, late-night noodles',          amount_cents: 299, currency: 'USD', popular: true },
  { id: 'sticker.flirt',    category: 'stickers', label: 'Flirt Pack',     description: '20 cheeky stickers — wink, blush, fire…',                  amount_cents: 299, currency: 'USD' },

  // Chat themes
  { id: 'theme.chat.sunset',   category: 'themes', label: 'Sunset Chat',   description: 'Pink → orange gradient backdrop',  amount_cents: 299, currency: 'USD' },
  { id: 'theme.chat.cyberpunk',category: 'themes', label: 'Cyberpunk',     description: 'Animated neon grid',               amount_cents: 299, currency: 'USD' },
  { id: 'theme.chat.minimal',  category: 'themes', label: 'Minimal',       description: 'Clean monochrome with soft glow',  amount_cents: 199, currency: 'USD' },

  // Profile themes (borders)
  { id: 'theme.profile.gold',  category: 'themes', label: 'Gold Border',   description: 'Animated gold ring',               amount_cents: 299, currency: 'USD', popular: true },
  { id: 'theme.profile.flame', category: 'themes', label: 'Flame Border',  description: 'Flickering flame ring',            amount_cents: 299, currency: 'USD' },
  { id: 'theme.profile.gem',   category: 'themes', label: 'Gem Border',    description: 'Rotating rainbow gem',             amount_cents: 399, currency: 'USD', bestValue: true },
];

export function skuById(id: string): Sku | undefined {
  return SKUS.find((s) => s.id === id);
}

export function formatPrice(s: Sku): string {
  const amount = s.amount_cents / 100;
  return `${s.currency === 'USD' ? '$' : s.currency}${amount.toFixed(2)}`;
}
