'use client';

import { Icon } from '../Icon';

/** Cetak atau simpan halaman sebagai PDF lewat dialog cetak browser. */
export function PrintButton({ label, icon }: { label: string; icon: string }) {
  return (
    <button type="button" className="btn small ghost" onClick={() => window.print()}>
      <Icon path={icon} /> {label}
    </button>
  );
}
