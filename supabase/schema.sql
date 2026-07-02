-- Skema LMS versi Indonesia (rapi + cascade bersih)
-- Jalankan di Supabase SQL Editor.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================
-- RESET TABEL (urut dari anak -> induk)
-- =====================================================
drop table if exists public.log_admin cascade;
drop table if exists public.catatan_absensi cascade;
drop table if exists public.sesi_absensi cascade;
drop table if exists public.progres_materi cascade;
drop table if exists public.pengajuan_izin cascade;
drop table if exists public.pengumpulan_tugas cascade;
drop table if exists public.tugas_kuliah cascade;
drop table if exists public.materi_kuliah cascade;
drop table if exists public.mahasiswa cascade;
drop table if exists public.dosen cascade;
drop table if exists public.profil cascade;

-- Buang tabel lama berbahasa Inggris agar tidak dobel
-- (aman karena if exists)
drop table if exists public.admin_audit_logs cascade;
drop table if exists public.attendance_records cascade;
drop table if exists public.attendance_sessions cascade;
drop table if exists public.course_materials cascade;
drop table if exists public.course_tasks cascade;
drop table if exists public.leave_requests cascade;
drop table if exists public.material_progress cascade;
drop table if exists public.task_submissions cascade;
drop table if exists public.profiles cascade;

-- =====================================================
-- TABEL INDUK
-- =====================================================
create table public.profil (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  email text unique,
  nama text not null,
  nim text unique,
  kelas text,
  peran text not null check (peran in ('admin', 'dosen', 'mahasiswa')),
  foto_profil_url text,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cek_nim_mahasiswa check (
    (peran = 'mahasiswa' and nim is not null) or (peran in ('admin', 'dosen'))
  )
);

-- Admin hanya di tabel profil (sesuai permintaan).
-- Tabel dosen dan mahasiswa terpisah, relasi 1:1 ke profil.
create table public.dosen (
  profil_id uuid primary key references public.profil(id) on delete cascade,
  nidn text unique,
  mata_kuliah_ampu text[] not null default '{}',
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mahasiswa (
  profil_id uuid primary key references public.profil(id) on delete cascade,
  angkatan int,
  program_studi text,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================
-- TABEL FITUR AKADEMIK
-- =====================================================
create table public.materi_kuliah (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  nama_mata_kuliah text not null,
  label_pertemuan text,
  tanggal_label text not null,
  ringkasan text not null,
  topik text[] not null default '{}',
  tugas text not null,
  estimasi_baca_menit int not null default 20,
  url_drive text,
  url_pdf text,
  path_pdf_storage text,
  aktif boolean not null default true,
  dibuat_oleh_profil_id uuid references public.profil(id) on delete set null,
  dibuat_oleh_nama text,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.progres_materi (
  id uuid primary key default gen_random_uuid(),
  materi_id uuid not null references public.materi_kuliah(id) on delete cascade,
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nim_mahasiswa text not null,
  selesai_pada timestamptz not null default now(),
  unique (materi_id, mahasiswa_profil_id)
);

create table public.tugas_kuliah (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  nama_mata_kuliah text not null,
  batas_waktu timestamptz not null,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pengumpulan_tugas (
  id uuid primary key default gen_random_uuid(),
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nama_mahasiswa text not null,
  nim_mahasiswa text not null,
  tugas_id uuid references public.tugas_kuliah(id) on delete set null,
  judul_tugas text not null,
  link_drive text not null,
  catatan text,
  lampiran_url text,
  status text not null default 'submitted' check (status in ('submitted', 'reviewed', 'rejected')),
  nilai int check (nilai is null or (nilai >= 0 and nilai <= 100)),
  catatan_reviewer text,
  ditinjau_oleh_profil_id uuid references public.profil(id) on delete set null,
  ditinjau_oleh_nama text,
  dikirim_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pengajuan_izin (
  id uuid primary key default gen_random_uuid(),
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nama_mahasiswa text not null,
  nim_mahasiswa text not null,
  waktu_izin text not null default 'sedang_izin' check (waktu_izin in ('sedang_izin', 'mau_izin')),
  dosen_tujuan_profil_id uuid references public.dosen(profil_id) on delete set null,
  nama_dosen_tujuan text,
  kategori text not null,
  alasan text not null,
  lampiran_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  catatan_admin text,
  ditinjau_oleh_profil_id uuid references public.profil(id) on delete set null,
  ditinjau_oleh_nama text,
  diajukan_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sesi_absensi (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama_mata_kuliah text not null,
  nama_kelas text not null,
  mulai_pada timestamptz not null,
  selesai_pada timestamptz not null,
  catatan text,
  payload_qr text not null,
  status text not null default 'active' check (status in ('active', 'closed')),
  dibuat_oleh_profil_id uuid references public.profil(id) on delete set null,
  dibuat_oleh_nama text,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.catatan_absensi (
  id uuid primary key default gen_random_uuid(),
  sesi_id uuid not null references public.sesi_absensi(id) on delete cascade,
  kode_sesi text not null,
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nama_mahasiswa text not null,
  nim_mahasiswa text not null,
  nama_kelas text not null,
  status text not null check (status in ('present', 'late')),
  metode text not null check (metode in ('qr', 'manual')),
  dipindai_pada timestamptz not null default now(),
  unique (sesi_id, mahasiswa_profil_id)
);

create table public.log_admin (
  id uuid primary key default gen_random_uuid(),
  admin_profil_id uuid references public.profil(id) on delete set null,
  nama_admin text not null,
  aksi text not null,
  jenis_entitas text not null,
  id_entitas text,
  ringkasan text not null,
  metadata jsonb not null default '{}'::jsonb,
  dibuat_pada timestamptz not null default now()
);

-- =====================================================
-- TRIGGER UPDATED_AT
-- =====================================================
drop trigger if exists trg_profil_updated_at on public.profil;
create trigger trg_profil_updated_at before update on public.profil
for each row execute function public.set_updated_at();

drop trigger if exists trg_dosen_updated_at on public.dosen;
create trigger trg_dosen_updated_at before update on public.dosen
for each row execute function public.set_updated_at();

drop trigger if exists trg_mahasiswa_updated_at on public.mahasiswa;
create trigger trg_mahasiswa_updated_at before update on public.mahasiswa
for each row execute function public.set_updated_at();

drop trigger if exists trg_materi_kuliah_updated_at on public.materi_kuliah;
create trigger trg_materi_kuliah_updated_at before update on public.materi_kuliah
for each row execute function public.set_updated_at();

drop trigger if exists trg_tugas_kuliah_updated_at on public.tugas_kuliah;
create trigger trg_tugas_kuliah_updated_at before update on public.tugas_kuliah
for each row execute function public.set_updated_at();

drop trigger if exists trg_pengumpulan_tugas_updated_at on public.pengumpulan_tugas;
create trigger trg_pengumpulan_tugas_updated_at before update on public.pengumpulan_tugas
for each row execute function public.set_updated_at();

drop trigger if exists trg_pengajuan_izin_updated_at on public.pengajuan_izin;
create trigger trg_pengajuan_izin_updated_at before update on public.pengajuan_izin
for each row execute function public.set_updated_at();

drop trigger if exists trg_sesi_absensi_updated_at on public.sesi_absensi;
create trigger trg_sesi_absensi_updated_at before update on public.sesi_absensi
for each row execute function public.set_updated_at();

-- =====================================================
-- INDEX
-- =====================================================
create index idx_profil_peran on public.profil(peran);
create index idx_profil_nim on public.profil(nim);
create index idx_profil_auth_user_id on public.profil(auth_user_id);
create index idx_dosen_mata_kuliah_ampu on public.dosen using gin (mata_kuliah_ampu);

create index idx_progres_materi_mahasiswa on public.progres_materi(mahasiswa_profil_id);
create index idx_progres_materi_materi on public.progres_materi(materi_id);
create index idx_tugas_kuliah_batas_waktu on public.tugas_kuliah(batas_waktu);
create index idx_pengumpulan_tugas_mahasiswa on public.pengumpulan_tugas(mahasiswa_profil_id);
create index idx_pengajuan_izin_mahasiswa on public.pengajuan_izin(mahasiswa_profil_id);
create index idx_sesi_absensi_status on public.sesi_absensi(status);
create index idx_catatan_absensi_sesi on public.catatan_absensi(sesi_id);
create index idx_log_admin_waktu on public.log_admin(dibuat_pada desc);

-- =====================================================
-- STORAGE BUCKET
-- =====================================================
insert into storage.buckets (id, name, public)
values
  ('foto-profil', 'foto-profil', true),
  ('lampiran-izin', 'lampiran-izin', true),
  ('lampiran-tugas', 'lampiran-tugas', true),
  ('pdf-materi', 'pdf-materi', true),
  ('profile-images', 'profile-images', true),
  ('leave-attachments', 'leave-attachments', true),
  ('task-attachments', 'task-attachments', true),
  ('material-pdfs', 'material-pdfs', true)
on conflict (id) do nothing;

drop policy if exists "Public read lms buckets" on storage.objects;
create policy "Public read lms buckets"
on storage.objects
for select
to public
using (bucket_id in ('foto-profil', 'lampiran-izin', 'lampiran-tugas', 'pdf-materi', 'profile-images', 'leave-attachments', 'task-attachments', 'material-pdfs'));

drop policy if exists "Public upload lms buckets" on storage.objects;
create policy "Public upload lms buckets"
on storage.objects
for insert
to public
with check (bucket_id in ('foto-profil', 'lampiran-izin', 'lampiran-tugas', 'pdf-materi', 'profile-images', 'leave-attachments', 'task-attachments', 'material-pdfs'));

drop policy if exists "Public update lms buckets" on storage.objects;
create policy "Public update lms buckets"
on storage.objects
for update
to public
using (bucket_id in ('foto-profil', 'lampiran-izin', 'lampiran-tugas', 'pdf-materi', 'profile-images', 'leave-attachments', 'task-attachments', 'material-pdfs'))
with check (bucket_id in ('foto-profil', 'lampiran-izin', 'lampiran-tugas', 'pdf-materi', 'profile-images', 'leave-attachments', 'task-attachments', 'material-pdfs'));

drop policy if exists "Public delete lms buckets" on storage.objects;
create policy "Public delete lms buckets"
on storage.objects
for delete
to public
using (bucket_id in ('foto-profil', 'lampiran-izin', 'lampiran-tugas', 'pdf-materi', 'profile-images', 'leave-attachments', 'task-attachments', 'material-pdfs'));

-- =====================================================
-- DATA AWAL
-- =====================================================
insert into public.profil (nama, nim, kelas, peran, email)
values
  ('Admin Akademik', '000001', null, 'admin', 'admin@kampus.ac.id'),
  ('Dosen Mobile Programming', '19870001', null, 'dosen', 'dosen.mobile@kampus.ac.id'),
  ('Mahasiswa Contoh', '241101008', 'TI 4B', 'mahasiswa', '241101008@kampus.ac.id');

insert into public.dosen (profil_id, nidn, mata_kuliah_ampu)
select p.id, '19870001', '{Mobile Programming}'::text[]
from public.profil p
where p.peran = 'dosen';

insert into public.mahasiswa (profil_id, angkatan, program_studi)
select p.id, 2024, 'Teknik Informatika'
from public.profil p
where p.peran = 'mahasiswa';

-- =====================================================
-- LAPIS KOMPATIBILITAS (NAMA TABEL/KOLOM LAMA UNTUK APP)
-- =====================================================
drop view if exists public.profiles cascade;
create view public.profiles as
select
  p.id,
  p.auth_user_id,
  p.email,
  p.nama as name,
  p.nim,
  p.kelas as class_name,
  case
    when p.peran = 'mahasiswa' then 'student'
    when p.peran = 'dosen' then 'lecturer'
    else 'admin'
  end as role,
  p.foto_profil_url as profile_image_url,
  p.aktif as is_active,
  p.dibuat_pada as created_at,
  p.updated_at,
  case when p.peran = 'dosen' then coalesce(d.mata_kuliah_ampu, '{}'::text[]) else '{}'::text[] end as teaching_courses
from public.profil p
left join public.dosen d on d.profil_id = p.id;

create or replace function public.tgr_profiles_compat_iud()
returns trigger
language plpgsql
as $$
declare
  mapped_peran text;
begin
  if tg_op = 'INSERT' then
    mapped_peran := case new.role when 'student' then 'mahasiswa' when 'lecturer' then 'dosen' else 'admin' end;

    insert into public.profil (
      id, auth_user_id, email, nama, nim, kelas, peran, foto_profil_url, aktif, dibuat_pada, updated_at
    ) values (
      coalesce(new.id, gen_random_uuid()),
      new.auth_user_id,
      new.email,
      new.name,
      new.nim,
      new.class_name,
      mapped_peran,
      new.profile_image_url,
      coalesce(new.is_active, true),
      coalesce(new.created_at, now()),
      coalesce(new.updated_at, now())
    );

    if mapped_peran = 'dosen' then
      insert into public.dosen (profil_id, mata_kuliah_ampu)
      values (coalesce(new.id, (select id from public.profil where nim = new.nim)), coalesce(new.teaching_courses, '{}'::text[]))
      on conflict (profil_id) do update set mata_kuliah_ampu = excluded.mata_kuliah_ampu;
    elsif mapped_peran = 'mahasiswa' then
      insert into public.mahasiswa (profil_id)
      values (coalesce(new.id, (select id from public.profil where nim = new.nim)))
      on conflict (profil_id) do nothing;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    mapped_peran := case new.role when 'student' then 'mahasiswa' when 'lecturer' then 'dosen' else 'admin' end;

    update public.profil
    set
      auth_user_id = new.auth_user_id,
      email = new.email,
      nama = new.name,
      nim = new.nim,
      kelas = new.class_name,
      peran = mapped_peran,
      foto_profil_url = new.profile_image_url,
      aktif = new.is_active,
      updated_at = now()
    where id = old.id;

    if mapped_peran = 'dosen' then
      insert into public.dosen (profil_id, mata_kuliah_ampu)
      values (old.id, coalesce(new.teaching_courses, '{}'::text[]))
      on conflict (profil_id) do update set mata_kuliah_ampu = excluded.mata_kuliah_ampu;
      delete from public.mahasiswa where profil_id = old.id;
    elsif mapped_peran = 'mahasiswa' then
      insert into public.mahasiswa (profil_id) values (old.id)
      on conflict (profil_id) do nothing;
      delete from public.dosen where profil_id = old.id;
    else
      delete from public.dosen where profil_id = old.id;
      delete from public.mahasiswa where profil_id = old.id;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    delete from public.profil where id = old.id;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_profiles_compat_iud on public.profiles;
create trigger trg_profiles_compat_iud
instead of insert or update or delete on public.profiles
for each row execute function public.tgr_profiles_compat_iud();

drop view if exists public.course_materials cascade;
create view public.course_materials as
select
  id,
  judul as title,
  nama_mata_kuliah as course_name,
  label_pertemuan as meeting_label,
  tanggal_label as date,
  ringkasan as summary,
  topik as topics,
  tugas as assignment,
  estimasi_baca_menit as reading_minutes,
  url_drive as drive_url,
  url_pdf as pdf_url,
  path_pdf_storage as pdf_storage_path,
  aktif as is_active,
  dibuat_oleh_profil_id as created_by,
  dibuat_oleh_nama as created_by_name,
  dibuat_pada as created_at,
  updated_at
from public.materi_kuliah;

drop view if exists public.material_progress cascade;
create view public.material_progress as
select
  id,
  materi_id as material_id,
  mahasiswa_profil_id as student_id,
  nim_mahasiswa as student_nim,
  selesai_pada as completed_at
from public.progres_materi;

drop view if exists public.course_tasks cascade;
create view public.course_tasks as
select
  id,
  judul as title,
  nama_mata_kuliah as course_name,
  batas_waktu as due_at,
  aktif as is_active,
  dibuat_pada as created_at,
  updated_at
from public.tugas_kuliah;

drop view if exists public.task_submissions cascade;
create view public.task_submissions as
select
  id,
  mahasiswa_profil_id as student_id,
  nama_mahasiswa as student_name,
  nim_mahasiswa as student_nim,
  judul_tugas as task_title,
  link_drive as drive_link,
  catatan as notes,
  lampiran_url as attachment_url,
  status,
  nilai as score,
  catatan_reviewer as review_note,
  ditinjau_oleh_profil_id as reviewed_by,
  ditinjau_oleh_nama as reviewed_by_name,
  dikirim_pada as submitted_at,
  updated_at
from public.pengumpulan_tugas;

drop view if exists public.leave_requests cascade;
create view public.leave_requests as
select
  id,
  mahasiswa_profil_id as student_id,
  nama_mahasiswa as student_name,
  nim_mahasiswa as student_nim,
  waktu_izin as leave_timing,
  dosen_tujuan_profil_id as target_lecturer_id,
  nama_dosen_tujuan as target_lecturer_name,
  kategori as category,
  alasan as reason,
  lampiran_url as attachment_url,
  status,
  catatan_admin as admin_note,
  ditinjau_oleh_profil_id as reviewed_by,
  ditinjau_oleh_nama as reviewed_by_name,
  diajukan_pada as submitted_at,
  updated_at
from public.pengajuan_izin;

drop view if exists public.attendance_sessions cascade;
create view public.attendance_sessions as
select
  id,
  kode as code,
  nama_mata_kuliah as course_name,
  nama_kelas as class_name,
  mulai_pada as starts_at,
  selesai_pada as ends_at,
  catatan as notes,
  payload_qr as qr_payload,
  status,
  dibuat_oleh_profil_id as created_by,
  dibuat_oleh_nama as created_by_name,
  dibuat_pada as created_at,
  updated_at
from public.sesi_absensi;

drop view if exists public.attendance_records cascade;
create view public.attendance_records as
select
  id,
  sesi_id as session_id,
  kode_sesi as session_code,
  mahasiswa_profil_id as student_id,
  nama_mahasiswa as student_name,
  nim_mahasiswa as student_nim,
  nama_kelas as class_name,
  status,
  metode as method,
  dipindai_pada as scanned_at
from public.catatan_absensi;

drop view if exists public.admin_audit_logs cascade;
create view public.admin_audit_logs as
select
  id,
  admin_profil_id as admin_id,
  nama_admin as admin_name,
  aksi as action,
  jenis_entitas as entity_type,
  id_entitas as entity_id,
  ringkasan as summary,
  metadata,
  dibuat_pada as created_at
from public.log_admin;
