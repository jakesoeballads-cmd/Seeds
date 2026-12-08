-- Benih tahap 10: pengaman tambahan.
-- Jalankan SETELAH semua file sebelumnya (urutan ada di README): SQL Editor → New query → tempel seluruh isi file → Run.
-- Aman dijalankan ulang ("or replace" / drop dulu). Trigger ini terpisah dari participants_guard,
-- jadi tetap berlaku walau schema.sql atau tahap2-benih.sql dijalankan ulang.

-- Kehadiran relawan (dan poinnya) baru boleh dikonfirmasi setelah kegiatan dimulai.
-- Sebelumnya penyelenggara bisa menandai "hadir" kapan saja, sehingga poin bisa dikumpulkan
-- lewat kegiatan yang belum (atau tidak pernah) berlangsung.
create or replace function public.participants_hadir_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  mulai timestamptz;
begin
  if current_user in ('authenticated', 'anon') and new.status = 'attended' and old.status <> 'attended' then
    select public.activity_starts_at(a.date, a.start_time) into mulai
      from public.activities a where a.id = new.activity_id;
    if mulai is null or mulai > now() then
      raise exception 'Kehadiran baru bisa dikonfirmasi setelah kegiatan dimulai' using hint = 'attendEarly';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists participants_hadir_guard_trg on public.participants;
create trigger participants_hadir_guard_trg
  before update on public.participants
  for each row execute function public.participants_hadir_guard();
