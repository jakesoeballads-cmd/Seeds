import { mdiBankOutline, mdiFoodApple, mdiPotMixOutline, mdiWaves, mdiSolarPowerVariantOutline, mdiForest, mdiHandHeartOutline, mdiLeafCircleOutline, mdiSproutOutline, mdiPineTree, mdiRecycle, mdiSchoolOutline, mdiSilo, mdiStorefrontOutline, mdiToolboxOutline, mdiWeatherPartlyRainy } from '@mdi/js';
import { ADW_FIELDS } from './adiwiyata';
import { WASTE_FIELDS } from './bank-sampah';
import { FB_FIELDS } from './food-bank';
import { PS_FIELDS } from './persemaian';
import { SG_FIELDS } from './sungai-pantai';
import { ET_FIELDS } from './energi';
import { KB_FIELDS } from './kebun';
import { KOP_FIELDS } from './koperasi';
import { KT_FIELDS } from './kth';
import { LB_FIELDS } from './lumbung';
import { PK_FIELDS } from './proklim';
import { RV_FIELDS } from './relawan';
import { SRV_FIELDS } from './servis-sewa';
import { OG_FIELDS } from './tani-organik';
import { SHOP_FIELDS } from './toko-hijau';
import { ECO_FIELDS } from './wisata-hijau';

// Buku kerja organisasi. Muncul di dashboard bila bidang di profil cocok. key = awalan i18n ({key}.title, {key}.dashCard).
export const TOOLS: { key: string; href: string; icon: string; fields: readonly string[] }[] = [
  { key: 'bs', href: '/bank-sampah', icon: mdiRecycle, fields: WASTE_FIELDS },
  { key: 'wh', href: '/wisata-hijau', icon: mdiPineTree, fields: ECO_FIELDS },
  { key: 'th', href: '/toko-hijau', icon: mdiStorefrontOutline, fields: SHOP_FIELDS },
  { key: 'aw', href: '/adiwiyata', icon: mdiSchoolOutline, fields: ADW_FIELDS },
  { key: 'pk', href: '/proklim', icon: mdiWeatherPartlyRainy, fields: PK_FIELDS },
  { key: 'rv', href: '/relawan', icon: mdiHandHeartOutline, fields: RV_FIELDS },
  { key: 'ko', href: '/koperasi', icon: mdiBankOutline, fields: KOP_FIELDS },
  { key: 'sr', href: '/servis-sewa', icon: mdiToolboxOutline, fields: SRV_FIELDS },
  { key: 'kb', href: '/kebun', icon: mdiSproutOutline, fields: KB_FIELDS },
  { key: 'og', href: '/tani-organik', icon: mdiLeafCircleOutline, fields: OG_FIELDS },
  { key: 'kt', href: '/kth', icon: mdiForest, fields: KT_FIELDS },
  { key: 'lb', href: '/lumbung', icon: mdiSilo, fields: LB_FIELDS },
  { key: 'fb', href: '/food-bank', icon: mdiFoodApple, fields: FB_FIELDS },
  { key: 'ps', href: '/persemaian', icon: mdiPotMixOutline, fields: PS_FIELDS },
  { key: 'sg', href: '/sungai-pantai', icon: mdiWaves, fields: SG_FIELDS },
  { key: 'et', href: '/energi', icon: mdiSolarPowerVariantOutline, fields: ET_FIELDS },
];
