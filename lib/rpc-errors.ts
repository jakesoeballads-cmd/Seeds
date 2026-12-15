import type { T } from './i18n';

/** Kunci terjemahan untuk "hint" dari fungsi SQL (donate_benih, request_withdrawal, pay_participant, admin_*, activities_guard, participants_hadir_guard, waste_*, eco_*, shop_*, adw_*, rv_*, kop_*, srv_*, og_*, kt_*). */
const HINTS: Record<string, string> = {
  auth: 'err.login',
  amount: 'err.amount',
  balance: 'err.balance',
  bank: 'err.bank',
  self: 'err.self',
  message: 'err.msgLong',
  notFound: 'err.notFound',
  notOwner: 'err.notOwner',
  notAgreed: 'err.notAgreed',
  admin: 'err.notAdmin',
  processed: 'err.processed',
  editLocked: 'edit.locked',
  editDate: 'edit.dateErr',
  attendEarly: 'err.attendEarly',
  wasteLimit: 'bs.err.limit',
  wasteDate: 'bs.err.date',
  wasteItems: 'bs.err.items',
  wasteUsed: 'bs.err.used',
  wasteBalance: 'bs.err.balance',
  wasteAmount: 'bs.err.amount',
  ecoLimit: 'wh.err.limit',
  ecoDate: 'wh.err.date',
  ecoGuest: 'wh.err.guest',
  ecoAmount: 'bs.err.amount',
  ecoFull: 'wh.err.full',
  ecoShares: 'wh.err.shares',
  shopLimit: 'th.err.limit',
  shopDate: 'bs.err.date',
  shopItems: 'th.err.items',
  shopAmount: 'bs.err.amount',
  adwLimit: 'aw.err.limit',
  rvDate: 'rv.err.date',
  rvTitle: 'rv.err.title',
  rvStock: 'rv.err.stock',
  kopDate: 'rv.err.date',
  kopBalance: 'ko.err.balance',
  kopOverpay: 'ko.err.overpay',
  srvStock: 'sr.err.stock',
  ogOversell: 'og.err.oversell',
  ogSaleDate: 'og.err.saleDate',
  ktAlive: 'kt.err.alive',
  ktCheckDate: 'kt.err.checkDate',
};

export function rpcErrorText(t: T, error: { hint?: string | null; message: string }) {
  const key = error.hint ? HINTS[error.hint] : undefined;
  return key ? t(key) : t('err.generic', { msg: error.message });
}
