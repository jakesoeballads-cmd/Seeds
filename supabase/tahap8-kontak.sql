-- Benih tahap 8: kontak member.
-- Setiap member bisa menyimpan member lain ke daftar kontaknya sendiri (satu arah, seperti bookmark).
-- Tidak ada permintaan atau persetujuan, dan member yang disimpan tidak diberi tahu.
-- Daftar kontak hanya bisa dilihat oleh pemiliknya.
-- Jalankan: Supabase → SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang.

create table if not exists public.contacts (
  owner_id uuid not null references auth.users (id) on delete cascade,
  contact_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id),
  constraint contacts_not_self check (owner_id <> contact_id)
);

create index if not exists contacts_owner_idx on public.contacts (owner_id, created_at desc);

alter table public.contacts enable row level security;

-- Hanya pemilik yang membaca, menambah, dan menghapus kontaknya sendiri.
drop policy if exists "pemilik membaca kontaknya" on public.contacts;
create policy "pemilik membaca kontaknya" on public.contacts for select to authenticated
  using (owner_id = auth.uid());

drop policy if exists "pemilik menambah kontak" on public.contacts;
create policy "pemilik menambah kontak" on public.contacts for insert to authenticated
  with check (owner_id = auth.uid() and contact_id <> auth.uid());

drop policy if exists "pemilik menghapus kontak" on public.contacts;
create policy "pemilik menghapus kontak" on public.contacts for delete to authenticated
  using (owner_id = auth.uid());

revoke all on public.contacts from anon;
grant select, insert, delete on public.contacts to authenticated;
