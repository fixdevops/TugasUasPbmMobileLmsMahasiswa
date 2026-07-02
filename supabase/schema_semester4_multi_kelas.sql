-- Skema Semester 4 TI (multi-kelas, multi-dosen, multi-matkul)
-- Fokus:
-- 1) Mahasiswa terdaftar jelas di kelas mana
-- 2) 1 dosen bisa mengajar banyak kelas/matkul
-- 3) Materi/tugas/absensi/izin terikat ke pengampu kelas
-- 4) Cascade delete bersih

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
-- MASTER PENGGUNA
-- =====================================================
drop table if exists public.log_admin cascade;
drop table if exists public.catatan_absensi cascade;
drop table if exists public.sesi_absensi cascade;
drop table if exists public.progres_materi cascade;
drop table if exists public.pengajuan_izin cascade;
drop table if exists public.pengumpulan_tugas cascade;
drop table if exists public.tugas_kuliah cascade;
drop table if exists public.materi_kuliah cascade;
drop table if exists public.mahasiswa_kelas cascade;
drop table if exists public.pengampu_kelas cascade;
drop table if exists public.mata_kuliah cascade;
drop table if exists public.kelas cascade;
drop table if exists public.semester_akademik cascade;
drop table if exists public.mahasiswa cascade;
drop table if exists public.dosen cascade;
drop table if exists public.profil cascade;

create table public.profil (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  email text unique,
  nama text not null,
  nim text unique,
  peran text not null check (peran in ('admin', 'dosen', 'mahasiswa')),
  foto_profil_url text,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.dosen (
  profil_id uuid primary key references public.profil(id) on delete cascade,
  nidn text unique,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mahasiswa (
  profil_id uuid primary key references public.profil(id) on delete cascade,
  angkatan int not null,
  program_studi text not null default 'Teknik Informatika',
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================
-- MASTER AKADEMIK
-- =====================================================
create table public.semester_akademik (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,            -- contoh: 2025-GANJIL
  nama text not null,                   -- contoh: Semester Ganjil 2025/2026
  semester_ke int not null check (semester_ke >= 1 and semester_ke <= 14),
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.kelas (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semester_akademik(id) on delete cascade,
  kode text not null,                   -- 4A / 4B / 4C
  nama text not null,                   -- Kelas 4A, dst
  unik_kelas text generated always as (semester_id::text || ':' || kode) stored,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unik_kelas)
);

create table public.mata_kuliah (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,            -- IF401, dst
  nama text not null,
  sks int not null check (sks >= 1 and sks <= 6),
  semester_ke int not null check (semester_ke >= 1 and semester_ke <= 14),
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- relasi inti: dosen + kelas + matkul + semester
create table public.pengampu_kelas (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semester_akademik(id) on delete cascade,
  kelas_id uuid not null references public.kelas(id) on delete cascade,
  mata_kuliah_id uuid not null references public.mata_kuliah(id) on delete cascade,
  dosen_profil_id uuid not null references public.dosen(profil_id) on delete cascade,
  hari text,
  jam_mulai time,
  jam_selesai time,
  ruang text,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (semester_id, kelas_id, mata_kuliah_id, dosen_profil_id)
);

-- mahasiswa terdaftar di kelas mana (inti pertanyaanmu)
create table public.mahasiswa_kelas (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semester_akademik(id) on delete cascade,
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  kelas_id uuid not null references public.kelas(id) on delete cascade,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (semester_id, mahasiswa_profil_id) -- 1 mahasiswa = 1 kelas aktif di 1 semester
);

-- =====================================================
-- FITUR AKADEMIK TERIKAT PENGAMPU_KELAS
-- =====================================================
create table public.materi_kuliah (
  id uuid primary key default gen_random_uuid(),
  pengampu_kelas_id uuid not null references public.pengampu_kelas(id) on delete cascade,
  judul text not null,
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
  pengampu_kelas_id uuid not null references public.pengampu_kelas(id) on delete cascade,
  judul text not null,
  batas_waktu timestamptz not null,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pengumpulan_tugas (
  id uuid primary key default gen_random_uuid(),
  tugas_id uuid not null references public.tugas_kuliah(id) on delete cascade,
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nama_mahasiswa text not null,
  nim_mahasiswa text not null,
  link_drive text not null,
  catatan text,
  lampiran_url text,
  status text not null default 'submitted' check (status in ('submitted', 'reviewed', 'rejected')),
  nilai int check (nilai is null or (nilai >= 0 and nilai <= 100)),
  catatan_reviewer text,
  ditinjau_oleh_profil_id uuid references public.profil(id) on delete set null,
  ditinjau_oleh_nama text,
  dikirim_pada timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tugas_id, mahasiswa_profil_id)
);

create table public.pengajuan_izin (
  id uuid primary key default gen_random_uuid(),
  pengampu_kelas_id uuid not null references public.pengampu_kelas(id) on delete cascade,
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nama_mahasiswa text not null,
  nim_mahasiswa text not null,
  waktu_izin text not null default 'sedang_izin' check (waktu_izin in ('sedang_izin', 'mau_izin')),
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
  pengampu_kelas_id uuid not null references public.pengampu_kelas(id) on delete cascade,
  kode text not null unique,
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
  mahasiswa_profil_id uuid not null references public.mahasiswa(profil_id) on delete cascade,
  nama_mahasiswa text not null,
  nim_mahasiswa text not null,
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
-- TRIGGER updated_at
-- =====================================================
drop trigger if exists trg_profil_updated_at on public.profil;
create trigger trg_profil_updated_at before update on public.profil for each row execute function public.set_updated_at();
drop trigger if exists trg_dosen_updated_at on public.dosen;
create trigger trg_dosen_updated_at before update on public.dosen for each row execute function public.set_updated_at();
drop trigger if exists trg_mahasiswa_updated_at on public.mahasiswa;
create trigger trg_mahasiswa_updated_at before update on public.mahasiswa for each row execute function public.set_updated_at();
drop trigger if exists trg_semester_akademik_updated_at on public.semester_akademik;
create trigger trg_semester_akademik_updated_at before update on public.semester_akademik for each row execute function public.set_updated_at();
drop trigger if exists trg_kelas_updated_at on public.kelas;
create trigger trg_kelas_updated_at before update on public.kelas for each row execute function public.set_updated_at();
drop trigger if exists trg_mata_kuliah_updated_at on public.mata_kuliah;
create trigger trg_mata_kuliah_updated_at before update on public.mata_kuliah for each row execute function public.set_updated_at();
drop trigger if exists trg_pengampu_kelas_updated_at on public.pengampu_kelas;
create trigger trg_pengampu_kelas_updated_at before update on public.pengampu_kelas for each row execute function public.set_updated_at();
drop trigger if exists trg_mahasiswa_kelas_updated_at on public.mahasiswa_kelas;
create trigger trg_mahasiswa_kelas_updated_at before update on public.mahasiswa_kelas for each row execute function public.set_updated_at();
drop trigger if exists trg_materi_kuliah_updated_at on public.materi_kuliah;
create trigger trg_materi_kuliah_updated_at before update on public.materi_kuliah for each row execute function public.set_updated_at();
drop trigger if exists trg_tugas_kuliah_updated_at on public.tugas_kuliah;
create trigger trg_tugas_kuliah_updated_at before update on public.tugas_kuliah for each row execute function public.set_updated_at();
drop trigger if exists trg_pengumpulan_tugas_updated_at on public.pengumpulan_tugas;
create trigger trg_pengumpulan_tugas_updated_at before update on public.pengumpulan_tugas for each row execute function public.set_updated_at();
drop trigger if exists trg_pengajuan_izin_updated_at on public.pengajuan_izin;
create trigger trg_pengajuan_izin_updated_at before update on public.pengajuan_izin for each row execute function public.set_updated_at();
drop trigger if exists trg_sesi_absensi_updated_at on public.sesi_absensi;
create trigger trg_sesi_absensi_updated_at before update on public.sesi_absensi for each row execute function public.set_updated_at();

-- =====================================================
-- Seed minimum Semester 4
-- =====================================================
insert into public.semester_akademik (kode, nama, semester_ke, aktif)
values ('2026-GENAP', 'Semester Genap 2025/2026', 4, true);

insert into public.kelas (semester_id, kode, nama)
select s.id, x.kode, x.nama
from public.semester_akademik s
cross join (values
  ('4A', 'Kelas 4A'),
  ('4B', 'Kelas 4B'),
  ('4C', 'Kelas 4C')
) as x(kode, nama)
where s.kode = '2026-GENAP';
