# Supabase Setup

## 1) Buat project Supabase
- Buka Supabase dashboard.
- Buat project baru.
- Ambil nilai:
  - `Project URL`
  - `anon public key`

## 2) Jalankan schema
- Buka SQL Editor.
- Paste isi file `supabase/schema.sql`.
- Jalankan script.

## 3) Set environment Expo
- Salin `.env.example` menjadi `.env`.
- Isi:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## 4) Jalankan app
```bash
npm run start
```

## 5) Login awal
- Admin:
  - Nama: `Admin Akademik`
  - NIM: `000001`
- Mahasiswa:
  - Nama: `M Fikri Asyam Jauhary`
  - NIM: `241101008`

## Catatan keamanan
- Implementasi ini cocok untuk tahap prototipe.
- Saat production, gunakan Supabase Auth + RLS policy ketat (per-user access) agar data aman.
