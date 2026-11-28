import { mdiAccountGroup, mdiBank, mdiBullhorn, mdiOfficeBuilding, mdiPineTree, mdiRecycle, mdiSchoolOutline, mdiSprout, mdiStorefrontOutline, mdiWater } from '@mdi/js';

/** Ikon tiap sektor entitas. */
export const SECTOR_ICONS: Record<string, string> = {
  pemerintah: mdiBank,
  badan_usaha: mdiOfficeBuilding,
  umkm: mdiStorefrontOutline,
  nirlaba: mdiAccountGroup,
  kampanye: mdiBullhorn,
};

/** Ikon tiap kelompok bidang. */
export const GROUP_ICONS: Record<string, string> = {
  sampah: mdiRecycle,
  pangan: mdiSprout,
  hutan: mdiPineTree,
  air_energi: mdiWater,
  ekonomi: mdiStorefrontOutline,
  edukasi: mdiSchoolOutline,
};
