-- Jalankan file ini jika ingin tabel Supabase tampil bersih
-- (hanya nama Indonesia, tanpa nama lama berbahasa Inggris).
-- CATATAN: setelah ini, app lama yang masih query ke nama Inggris akan error.

begin;

-- Hapus view kompatibilitas nama lama
drop view if exists public.admin_audit_logs cascade;
drop view if exists public.attendance_records cascade;
drop view if exists public.attendance_sessions cascade;
drop view if exists public.material_progress cascade;
drop view if exists public.leave_requests cascade;
drop view if exists public.task_submissions cascade;
drop view if exists public.course_tasks cascade;
drop view if exists public.course_materials cascade;
drop view if exists public.profiles cascade;

-- Hapus trigger/function kompatibilitas profiles
drop function if exists public.tgr_profiles_compat_iud() cascade;

-- Opsional: hapus bucket lama bahasa Inggris (jika tidak dipakai)
-- Uncomment jika ingin benar-benar bersih.
-- delete from storage.objects where bucket_id in ('profile-images','leave-attachments','task-attachments','material-pdfs');
-- delete from storage.buckets where id in ('profile-images','leave-attachments','task-attachments','material-pdfs');

commit;
