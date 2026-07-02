import "react-native-url-polyfill/auto";

import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const hasSupabaseConfig = !!(supabaseUrl && supabaseAnonKey);

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export type DbRole = "admin" | "student" | "lecturer";
export type SubmissionStatus = "submitted" | "reviewed" | "rejected";
export type LeaveRequestStatus = "pending" | "approved" | "rejected";
export type AttendanceSessionStatus = "active" | "closed";
export type AttendanceRecordStatus = "present" | "late";
export type AttendanceMethod = "qr" | "manual";

export type DbProfile = {
  id: string;
  auth_user_id: string | null;
  email: string | null;
  name: string;
  nim: string;
  class_name: string | null;
  role: DbRole;
  teaching_courses: string[] | null;
  profile_image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type DbTaskSubmission = {
  id: string;
  student_id: string;
  student_name: string;
  student_nim: string;
  task_title: string;
  drive_link: string;
  notes: string | null;
  attachment_url: string | null;
  status: SubmissionStatus;
  score: number | null;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  submitted_at: string;
  updated_at: string;
};

export type DbCourseTask = {
  id: string;
  title: string;
  course_name: string;
  due_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type DbLeaveRequest = {
  id: string;
  student_id: string;
  student_name: string;
  student_nim: string;
  leave_timing: string | null;
  target_lecturer_id: string | null;
  target_lecturer_name: string | null;
  category: string;
  reason: string;
  attachment_url: string | null;
  status: LeaveRequestStatus;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  submitted_at: string;
  updated_at: string;
};

export type DbCourseMaterial = {
  id: string;
  title: string;
  course_name: string;
  meeting_label: string | null;
  date: string;
  summary: string;
  topics: string[];
  assignment: string;
  reading_minutes: number;
  drive_url: string | null;
  pdf_url: string | null;
  pdf_storage_path: string | null;
  is_active: boolean;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export type DbMaterialProgress = {
  id: string;
  material_id: string;
  student_id: string;
  student_nim: string;
  completed_at: string;
};

export type DbAttendanceSession = {
  id: string;
  code: string;
  course_name: string;
  class_name: string;
  starts_at: string;
  ends_at: string;
  notes: string | null;
  qr_payload: string;
  status: AttendanceSessionStatus;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export type DbAttendanceRecord = {
  id: string;
  session_id: string;
  session_code: string;
  student_id: string;
  student_name: string;
  student_nim: string;
  class_name: string;
  status: AttendanceRecordStatus;
  method: AttendanceMethod;
  scanned_at: string;
};

export type DbAdminAuditLog = {
  id: string;
  admin_id: string | null;
  admin_name: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

const guessContentType = (fileName: string) => {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
};

export const makeStoragePath = (
  folder: string,
  fileName: string,
  prefix?: string,
) => {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
  const base = prefix?.trim() ? `${prefix.trim()}/` : "";
  return `${base}${folder}/${Date.now()}-${safeName}`;
};

export const uploadFileToSupabase = async (input: {
  bucket:
    | "foto-profil"
    | "lampiran-izin"
    | "lampiran-tugas"
    | "pdf-materi";
  fileUri: string;
  fileName: string;
  pathPrefix?: string;
}) => {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const base64 = await FileSystem.readAsStringAsync(input.fileUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const arrayBuffer = decode(base64);
  const storagePath = makeStoragePath(
    input.bucket,
    input.fileName,
    input.pathPrefix,
  );

  const { error } = await supabase.storage
    .from(input.bucket)
    .upload(storagePath, arrayBuffer, {
      contentType: guessContentType(input.fileName),
      upsert: true,
    });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from(input.bucket).getPublicUrl(storagePath);
  return {
    path: storagePath,
    publicUrl: data.publicUrl,
  };
};

export const removeFileFromSupabase = async (input: {
  bucket:
    | "foto-profil"
    | "lampiran-izin"
    | "lampiran-tugas"
    | "pdf-materi";
  path: string;
}) => {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const { error } = await supabase.storage.from(input.bucket).remove([input.path]);
  if (error) {
    throw new Error(error.message);
  }
};


