import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import * as FileSystem from "expo-file-system/legacy";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { courseMaterials as DEFAULT_MATERIAL_SEEDS } from "@/constants/course-materials";
import {
  type DbAdminAuditLog,
  type DbAttendanceRecord,
  type DbAttendanceSession,
  type DbCourseMaterial,
  type DbCourseTask,
  type DbLeaveRequest,
  type DbMaterialProgress,
  type DbProfile,
  type DbTaskSubmission,
  hasSupabaseConfig,
  type LeaveRequestStatus as LeaveRequestStatusType,
  removeFileFromSupabase,
  type SubmissionStatus as SubmissionStatusType,
  supabase,
  uploadFileToSupabase,
} from "@/lib/supabase";
import { createMaterialPdf } from "@/lib/material-pdf";

type Role = "student" | "admin" | "lecturer";

export type StudentAccount = {
  id: string;
  name: string;
  nim: string;
  className: string;
};

type AdminAccount = {
  id: string;
  name: string;
  nim: string;
};

export type LecturerAccount = {
  id: string;
  name: string;
  nim: string;
  teachingCourses: string[];
};

type Session = {
  id: string;
  name: string;
  nim: string;
  role: Role;
  className?: string;
  email?: string;
  teachingCourses: string[];
};

export type TaskSubmission = {
  id: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  taskTitle: string;
  driveLink: string;
  notes: string | null;
  status: SubmissionStatusType;
  score: number | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  submittedAt: string;
  updatedAt: string;
};

export type CourseTask = {
  id: string;
  title: string;
  courseName: string;
  dueAt: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type LeaveRequest = {
  id: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  leaveTiming: "sedang_izin" | "mau_izin";
  targetLecturerId: string | null;
  targetLecturerName: string | null;
  category: string;
  reason: string;
  attachmentUrl: string | null;
  status: LeaveRequestStatusType;
  adminNote: string | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  submittedAt: string;
  updatedAt: string;
};

export type AttendanceSessionStatus = "active" | "closed";
export type AttendanceRecordStatus = "present" | "late";
export type AttendanceMethod = "qr" | "manual";

export type AttendanceSession = {
  id: string;
  code: string;
  qrPayload?: string | null;
  courseName: string;
  className: string;
  startsAt: string;
  endsAt: string;
  notes: string | null;
  status: AttendanceSessionStatus;
  createdAt: string;
  createdBy: string;
  createdByName: string;
};

export type AttendanceRecord = {
  id: string;
  sessionId: string;
  sessionCode: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  className: string;
  status: AttendanceRecordStatus;
  method: AttendanceMethod;
  scannedAt: string;
};

export type CourseMaterial = {
  id: string;
  title: string;
  courseName: string;
  meetingLabel: string | null;
  date: string;
  summary: string;
  topics: string[];
  assignment: string;
  readingMinutes: number;
  driveUrl: string | null;
  pdfUrl: string | null;
  pdfStoragePath: string | null;
  isActive: boolean;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminAuditLog = {
  id: string;
  adminId: string | null;
  adminName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

type LoginResult = {
  ok: boolean;
  message: string;
  role?: Role;
  sessionCode?: string;
};

type MaterialProgress = Record<string, string[]>;

type AuthContextValue = {
  isHydrated: boolean;
  isSyncingData: boolean;
  isSupabaseEnabled: boolean;
  session: Session | null;
  pendingBiometricSession: Session | null;
  students: StudentAccount[];
  admins: AdminAccount[];
  lecturers: LecturerAccount[];
  submissions: TaskSubmission[];
  tasks: CourseTask[];
  leaveRequests: LeaveRequest[];
  attendanceSessions: AttendanceSession[];
  attendanceRecords: AttendanceRecord[];
  materials: CourseMaterial[];
  auditLogs: AdminAuditLog[];
  readMaterialIds: string[];
  isAuthenticated: boolean;
  isBiometricEnabled: boolean;
  loginWithNameNim: (
    name: string,
    nim: string,
    options?: { expectedRole?: "student" | "lecturer" },
  ) => Promise<LoginResult>;
  loginWithEmailPassword: (
    email: string,
    password: string,
  ) => Promise<LoginResult>;
  requestPasswordReset: (email: string) => Promise<LoginResult>;
  unlockWithBiometric: () => Promise<LoginResult>;
  setBiometricEnabled: (value: boolean) => Promise<LoginResult>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  addStudent: (input: Omit<StudentAccount, "id">) => Promise<LoginResult>;
  removeStudent: (id: string) => Promise<void>;
  addLecturer: (input: Omit<LecturerAccount, "id">) => Promise<LoginResult>;
  removeLecturer: (id: string) => Promise<void>;
  addCourseTask: (input: {
    title: string;
    courseName: string;
    className: string;
    dueAt: string;
  }) => Promise<LoginResult>;
  updateCourseTask: (input: {
    taskId: string;
    title: string;
    courseName: string;
    className: string;
    dueAt: string;
  }) => Promise<LoginResult>;
  deleteCourseTask: (taskId: string) => Promise<LoginResult>;
  submitTask: (input: {
    taskTitle: string;
    driveLink: string;
    notes?: string;
  }) => Promise<LoginResult>;
  submitLeaveRequest: (input: {
    leaveTiming: "sedang_izin" | "mau_izin";
    targetLecturerId: string;
    targetLecturerName: string;
    courseName: string;
    category: string;
    reason: string;
    attachmentUrl?: string | null;
  }) => Promise<LoginResult>;
  reviewSubmission: (input: {
    submissionId: string;
    status: SubmissionStatusType;
    score?: number | null;
    reviewNote?: string;
  }) => Promise<LoginResult>;
  reviewLeaveRequest: (input: {
    requestId: string;
    status: LeaveRequestStatusType;
    adminNote?: string;
  }) => Promise<LoginResult>;
  createAttendanceSession: (input: {
    courseName: string;
    className: string;
    startsAt: string;
    endsAt: string;
    notes?: string;
  }) => Promise<LoginResult>;
  closeAttendanceSession: (sessionId: string) => Promise<LoginResult>;
  deleteAttendanceSession: (sessionId: string) => Promise<LoginResult>;
  submitAttendance: (input: {
    sessionCode: string;
    method?: AttendanceMethod;
  }) => Promise<LoginResult>;
  markMaterialAsRead: (materialId: string) => Promise<LoginResult>;
  addCourseMaterial: (input: {
    title: string;
    courseName: string;
    className: string;
    meetingLabel?: string;
    date: string;
    summary: string;
    topics: string[];
    assignment: string;
    readingMinutes: number;
    driveUrl?: string | null;
  }) => Promise<LoginResult>;
  updateCourseMaterial: (input: {
    materialId: string;
    title: string;
    courseName: string;
    className: string;
    meetingLabel?: string;
    date: string;
    summary: string;
    topics: string[];
    assignment: string;
    readingMinutes: number;
    driveUrl?: string | null;
  }) => Promise<LoginResult>;
  deleteCourseMaterial: (materialId: string) => Promise<LoginResult>;
};

export type SubmissionStatus = SubmissionStatusType;
export type LeaveRequestStatus = LeaveRequestStatusType;

const STORAGE_KEYS = {
  session: "@apppzaki/auth/session",
  biometricPrefs: "@apppzaki/auth/biometric_prefs",
  students: "@apppzaki/cache/students",
  admins: "@apppzaki/cache/admins",
  lecturers: "@apppzaki/cache/lecturers",
  submissions: "@apppzaki/cache/submissions",
  tasks: "@apppzaki/cache/tasks",
  leaveRequests: "@apppzaki/cache/leave_requests",
  attendanceSessions: "@apppzaki/cache/attendance_sessions",
  attendanceRecords: "@apppzaki/cache/attendance_records",
  materialProgress: "@apppzaki/cache/material_progress",
  materials: "@apppzaki/cache/materials",
  auditLogs: "@apppzaki/cache/audit_logs",
} as const;

const LEGACY_STORAGE_KEYS = [
  "@apppzaki/cache/courses",
  "@apppzaki/cache/class_schedules",
] as const;

const DEFAULT_STUDENTS: StudentAccount[] = [
  {
    id: "std-241101008",
    name: "M Fikri Asyam Jauhary",
    nim: "241101008",
    className: "TI 4B",
  },
];

const DEFAULT_ADMINS: AdminAccount[] = [
  {
    id: "adm-000001",
    name: "Admin Akademik",
    nim: "000001",
  },
];

const DEFAULT_LECTURERS: LecturerAccount[] = [
  {
    id: "lec-19870001",
    name: "Dosen PBM",
    nim: "19870001",
    teachingCourses: ["Matkul PBM"],
  },
  {
    id: "lec-19900002",
    name: "Dosen Algo",
    nim: "19900002",
    teachingCourses: ["Algoritma"],
  },
];

const DEFAULT_TASKS: CourseTask[] = [
  {
    id: "task-1",
    title: "Pre-test",
    courseName: "Matkul PBM",
    dueAt: "2026-03-15T23:59:00.000Z",
    isActive: true,
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "task-2",
    title: "Tugas Pertemuan Pertama",
    courseName: "Matkul PBM",
    dueAt: "2026-03-22T23:59:00.000Z",
    isActive: true,
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
  },
];

const DEFAULT_MATERIALS: CourseMaterial[] = DEFAULT_MATERIAL_SEEDS.map(
  (item, index) => ({
    id: item.id,
    title: item.title,
    courseName: "Mobile Programming",
    meetingLabel: `Pertemuan ${index + 1}`,
    date: item.date,
    summary: item.summary,
    topics: item.topics,
    assignment: item.assignment,
    readingMinutes: item.readingMinutes,
    driveUrl: item.driveUrl ?? null,
    pdfUrl: null,
    pdfStoragePath: null,
    isActive: true,
    createdBy: null,
    createdByName: "Admin Akademik",
    createdAt: new Date(2026, 1, index + 3).toISOString(),
    updatedAt: new Date(2026, 1, index + 3).toISOString(),
  }),
);

type BiometricPrefs = Record<string, boolean>;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const normalize = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
const normalizeCourseName = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
const normalizeTaskTitle = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
const normalizeAttendanceCode = (value: string) =>
  value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
const toTimestamp = (value: string) => new Date(value).getTime();
const sortAttendanceSessions = (items: AttendanceSession[]) =>
  items
    .slice()
    .sort((a, b) => toTimestamp(b.startsAt) - toTimestamp(a.startsAt));
const sortAttendanceRecords = (items: AttendanceRecord[]) =>
  items
    .slice()
    .sort((a, b) => toTimestamp(b.scannedAt) - toTimestamp(a.scannedAt));
const buildAttendanceCode = () => {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ABS-${datePart}-${randomPart}`;
};
const isMissingCourseTasksTable = (message: string) => {
  const text = message.toLowerCase();
  if (!text.includes("tugas_kuliah")) return false;
  return (
    text.includes("relation") ||
    text.includes("does not exist") ||
    text.includes("could not find the table") ||
    text.includes("schema cache") ||
    text.includes("pgrst205")
  );
};
const isMissingLeaveRequestsTable = (message: string) => {
  const text = message.toLowerCase();
  if (!text.includes("pengajuan_izin")) return false;
  return (
    text.includes("relation") ||
    text.includes("does not exist") ||
    text.includes("could not find the table") ||
    text.includes("schema cache") ||
    text.includes("pgrst205")
  );
};
const sessionKey = (value: Session) => `${value.role}:${value.nim}`;
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
const sanitizeTeachingCourses = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
};
const normalizeSession = (
  value: (Session & { teachingCourses?: unknown }) | null,
): Session | null => {
  if (!value) return null;
  return {
    ...value,
    teachingCourses: sanitizeTeachingCourses(value.teachingCourses),
  };
};
const canManageAcademic = (value: Session | null) =>
  !!value && (value.role === "admin" || value.role === "lecturer");
const canManageTeachingOperations = (value: Session | null) =>
  !!value && (value.role === "admin" || value.role === "lecturer");
const canManageCourse = (value: Session | null, courseName: string) => {
  if (!value) return false;
  if (value.role === "admin") return true;
  if (value.role !== "lecturer") return false;
  const target = normalizeCourseName(courseName);
  if (!target) return false;
  return value.teachingCourses.some(
    (item) => normalizeCourseName(item) === target,
  );
};
const mapDbRoleToAppRole = (value: string): Role => {
  if (value === "mahasiswa") return "student";
  if (value === "dosen") return "lecturer";
  return "admin";
};

const mapDbSubmission = (row: DbTaskSubmission): TaskSubmission => ({
  id: row.id,
  studentId: row.student_id,
  studentName: row.student_name,
  studentNim: row.student_nim,
  taskTitle: row.task_title,
  driveLink: row.drive_link,
  notes: row.notes,
  status: row.status,
  score: row.score,
  reviewNote: row.review_note,
  reviewedBy: row.reviewed_by,
  reviewedByName: row.reviewed_by_name,
  submittedAt: row.submitted_at,
  updatedAt: row.updated_at,
});

const mapDbCourseTask = (row: DbCourseTask): CourseTask => ({
  id: row.id,
  title: row.title,
  courseName: row.course_name,
  dueAt: row.due_at,
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapDbLeaveRequest = (row: DbLeaveRequest): LeaveRequest => ({
  id: row.id,
  studentId: row.student_id,
  studentName: row.student_name,
  studentNim: row.student_nim,
  leaveTiming:
    row.leave_timing === "mau_izin" ? "mau_izin" : "sedang_izin",
  targetLecturerId: row.target_lecturer_id,
  targetLecturerName: row.target_lecturer_name,
  category: row.category,
  reason: row.reason,
  attachmentUrl: row.attachment_url,
  status: row.status,
  adminNote: row.admin_note,
  reviewedBy: row.reviewed_by,
  reviewedByName: row.reviewed_by_name,
  submittedAt: row.submitted_at,
  updatedAt: row.updated_at,
});

const mapDbAttendanceSession = (row: DbAttendanceSession): AttendanceSession => ({
  id: row.id,
  code: row.code,
  qrPayload: row.qr_payload,
  courseName: row.course_name,
  className: row.class_name,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  notes: row.notes,
  status: row.status,
  createdAt: row.created_at,
  createdBy: row.created_by ?? "",
  createdByName: row.created_by_name ?? "-",
});

const mapDbAttendanceRecord = (row: DbAttendanceRecord): AttendanceRecord => ({
  id: row.id,
  sessionId: row.session_id,
  sessionCode: row.session_code,
  studentId: row.student_id,
  studentName: row.student_name,
  studentNim: row.student_nim,
  className: row.class_name,
  status: row.status,
  method: row.method,
  scannedAt: row.scanned_at,
});

const mapDbMaterial = (row: DbCourseMaterial): CourseMaterial => ({
  id: row.id,
  title: row.title,
  courseName: row.course_name,
  meetingLabel: row.meeting_label,
  date: row.date,
  summary: row.summary,
  topics: row.topics,
  assignment: row.assignment,
  readingMinutes: row.reading_minutes,
  driveUrl: row.drive_url,
  pdfUrl: row.pdf_url,
  pdfStoragePath: row.pdf_storage_path,
  isActive: row.is_active,
  createdBy: row.created_by,
  createdByName: row.created_by_name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapDbAuditLog = (row: DbAdminAuditLog): AdminAuditLog => ({
  id: row.id,
  adminId: row.admin_id,
  adminName: row.admin_name,
  action: row.action,
  entityType: row.entity_type,
  entityId: row.entity_id,
  summary: row.summary,
  metadata: row.metadata,
  createdAt: row.created_at,
});

const parseJson = <T,>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSyncingData, setIsSyncingData] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [pendingBiometricSession, setPendingBiometricSession] =
    useState<Session | null>(null);
  const [students, setStudents] = useState<StudentAccount[]>(DEFAULT_STUDENTS);
  const [admins, setAdmins] = useState<AdminAccount[]>(DEFAULT_ADMINS);
  const [lecturers, setLecturers] = useState<LecturerAccount[]>(DEFAULT_LECTURERS);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [tasks, setTasks] = useState<CourseTask[]>(DEFAULT_TASKS);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [attendanceSessions, setAttendanceSessions] = useState<
    AttendanceSession[]
  >([]);
  const [attendanceRecords, setAttendanceRecords] = useState<
    AttendanceRecord[]
  >([]);
  const [materials, setMaterials] = useState<CourseMaterial[]>(DEFAULT_MATERIALS);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [materialProgress, setMaterialProgress] = useState<MaterialProgress>({});
  const [biometricPrefs, setBiometricPrefs] = useState<BiometricPrefs>({});

  const persistSession = useCallback(async (value: Session | null) => {
    if (!value) {
      await AsyncStorage.removeItem(STORAGE_KEYS.session);
      return;
    }
    await AsyncStorage.setItem(STORAGE_KEYS.session, JSON.stringify(value));
  }, []);

  const cacheData = useCallback(
    async (
      nextStudents: StudentAccount[],
      nextAdmins: AdminAccount[],
      nextLecturers: LecturerAccount[],
      nextSubmissions: TaskSubmission[],
      nextTasks: CourseTask[],
    ) => {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.students, JSON.stringify(nextStudents)),
        AsyncStorage.setItem(STORAGE_KEYS.admins, JSON.stringify(nextAdmins)),
        AsyncStorage.setItem(
          STORAGE_KEYS.lecturers,
          JSON.stringify(nextLecturers),
        ),
        AsyncStorage.setItem(
          STORAGE_KEYS.submissions,
          JSON.stringify(nextSubmissions),
        ),
        AsyncStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(nextTasks)),
      ]);
    },
    [],
  );

  const persistLeaveRequests = useCallback(async (nextLeaveRequests: LeaveRequest[]) => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.leaveRequests,
      JSON.stringify(nextLeaveRequests),
    );
  }, []);

  const persistAttendanceSessions = useCallback(
    async (nextAttendanceSessions: AttendanceSession[]) => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.attendanceSessions,
        JSON.stringify(nextAttendanceSessions),
      );
    },
    [],
  );

  const persistAttendanceRecords = useCallback(
    async (nextAttendanceRecords: AttendanceRecord[]) => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.attendanceRecords,
        JSON.stringify(nextAttendanceRecords),
      );
    },
    [],
  );

  const persistMaterialProgress = useCallback(
    async (nextMaterialProgress: MaterialProgress) => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.materialProgress,
        JSON.stringify(nextMaterialProgress),
      );
    },
    [],
  );

  const persistMaterials = useCallback(async (nextMaterials: CourseMaterial[]) => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.materials,
      JSON.stringify(nextMaterials),
    );
  }, []);

  const persistAuditLogs = useCallback(async (nextAuditLogs: AdminAuditLog[]) => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.auditLogs,
      JSON.stringify(nextAuditLogs),
    );
  }, []);

  const loadLocalCache = useCallback(async () => {
    const [
      storedStudents,
      storedAdmins,
      storedLecturers,
      storedSubmissions,
      storedTasks,
      storedLeaveRequests,
      storedAttendanceSessions,
      storedAttendanceRecords,
      storedMaterialProgress,
      storedMaterials,
      storedAuditLogs,
    ] =
      await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.students),
        AsyncStorage.getItem(STORAGE_KEYS.admins),
        AsyncStorage.getItem(STORAGE_KEYS.lecturers),
        AsyncStorage.getItem(STORAGE_KEYS.submissions),
        AsyncStorage.getItem(STORAGE_KEYS.tasks),
        AsyncStorage.getItem(STORAGE_KEYS.leaveRequests),
        AsyncStorage.getItem(STORAGE_KEYS.attendanceSessions),
        AsyncStorage.getItem(STORAGE_KEYS.attendanceRecords),
        AsyncStorage.getItem(STORAGE_KEYS.materialProgress),
        AsyncStorage.getItem(STORAGE_KEYS.materials),
        AsyncStorage.getItem(STORAGE_KEYS.auditLogs),
      ]);

    const nextStudents = parseJson<StudentAccount[]>(
      storedStudents,
      DEFAULT_STUDENTS,
    );
    const nextAdmins = parseJson<AdminAccount[]>(storedAdmins, DEFAULT_ADMINS);
    const nextLecturers = parseJson<LecturerAccount[]>(
      storedLecturers,
      DEFAULT_LECTURERS,
    ).map((item) => ({
      ...item,
      teachingCourses: sanitizeTeachingCourses(item.teachingCourses),
    }));
    const nextSubmissions = parseJson<TaskSubmission[]>(storedSubmissions, []);
    const nextTasks = parseJson<CourseTask[]>(storedTasks, DEFAULT_TASKS);
    const nextLeaveRequests = parseJson<LeaveRequest[]>(storedLeaveRequests, []);
    const nextAttendanceSessions = sortAttendanceSessions(
      parseJson<AttendanceSession[]>(storedAttendanceSessions, []),
    );
    const nextAttendanceRecords = sortAttendanceRecords(
      parseJson<AttendanceRecord[]>(storedAttendanceRecords, []),
    );
    const nextMaterialProgress = parseJson<MaterialProgress>(
      storedMaterialProgress,
      {},
    );
    const nextMaterials = parseJson<CourseMaterial[]>(
      storedMaterials,
      DEFAULT_MATERIALS,
    );
    const nextAuditLogs = parseJson<AdminAuditLog[]>(storedAuditLogs, []);

    setStudents(nextStudents);
    setAdmins(nextAdmins);
    setLecturers(nextLecturers);
    setSubmissions(nextSubmissions);
    setTasks(nextTasks);
    setLeaveRequests(nextLeaveRequests);
    setAttendanceSessions(nextAttendanceSessions);
    setAttendanceRecords(nextAttendanceRecords);
    setMaterialProgress(nextMaterialProgress);
    setMaterials(nextMaterials);
    setAuditLogs(nextAuditLogs);
  }, []);

  const loadSupabaseData = useCallback(async () => {
    if (!supabase) {
      return false;
    }

    const [
      storedTasks,
      storedLeaveRequests,
      storedAttendanceSessions,
      storedAttendanceRecords,
      storedMaterialProgress,
      storedMaterials,
      storedAuditLogs,
    ] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.tasks),
      AsyncStorage.getItem(STORAGE_KEYS.leaveRequests),
      AsyncStorage.getItem(STORAGE_KEYS.attendanceSessions),
      AsyncStorage.getItem(STORAGE_KEYS.attendanceRecords),
      AsyncStorage.getItem(STORAGE_KEYS.materialProgress),
      AsyncStorage.getItem(STORAGE_KEYS.materials),
      AsyncStorage.getItem(STORAGE_KEYS.auditLogs),
    ]);

    const [
      { data: profileRows, error: profileError },
      { data: mahasiswaKelasRows, error: mahasiswaKelasError },
      { data: dosenPengampuRows, error: dosenPengampuError },
      { data: submissionRows, error: submissionError },
      { data: leaveRequestRows, error: leaveRequestError },
      { data: materialRows, error: materialError },
      { data: materialProgressRows, error: materialProgressError },
      { data: attendanceSessionRows, error: attendanceSessionError },
      { data: attendanceRecordRows, error: attendanceRecordError },
      { data: auditLogRows, error: auditLogError },
    ] = await Promise.all([
      supabase
        .from("profil")
        .select(
          "id,auth_user_id,email,name:nama,nim,role:peran,profile_image_url:foto_profil_url,is_active:aktif,created_at:dibuat_pada,updated_at",
        )
        .eq("aktif", true)
        .order("dibuat_pada", { ascending: false }),
      supabase
        .from("mahasiswa_kelas")
        .select("mahasiswa_profil_id,kelas:kelas_id(kode),semester:semester_id(aktif)")
        .eq("aktif", true),
      supabase
        .from("pengampu_kelas")
        .select("id,dosen_profil_id,kelas:kelas_id(kode),mata_kuliah:mata_kuliah_id(nama),semester:semester_id(aktif)"),
      supabase
        .from("pengumpulan_tugas")
        .select(
          "id,student_id:mahasiswa_profil_id,student_name:nama_mahasiswa,student_nim:nim_mahasiswa,task_title:judul_tugas,drive_link:link_drive,notes:catatan,attachment_url:lampiran_url,status,score:nilai,review_note:catatan_reviewer,reviewed_by:ditinjau_oleh_profil_id,reviewed_by_name:ditinjau_oleh_nama,submitted_at:dikirim_pada,updated_at,tugas_id",
        )
        .order("dikirim_pada", { ascending: false }),
      supabase
        .from("pengajuan_izin")
        .select(
          "id,student_id:mahasiswa_profil_id,student_name:nama_mahasiswa,student_nim:nim_mahasiswa,leave_timing:waktu_izin,target_lecturer_id:dosen_tujuan_profil_id,target_lecturer_name:nama_dosen_tujuan,category:kategori,reason:alasan,attachment_url:lampiran_url,status,admin_note:catatan_admin,reviewed_by:ditinjau_oleh_profil_id,reviewed_by_name:ditinjau_oleh_nama,submitted_at:diajukan_pada,updated_at",
        )
        .order("diajukan_pada", { ascending: false }),
      supabase
        .from("materi_kuliah")
        .select(
          "id,title:judul,meeting_label:label_pertemuan,date:tanggal_label,summary:ringkasan,topics:topik,assignment:tugas,reading_minutes:estimasi_baca_menit,drive_url:url_drive,pdf_url:url_pdf,pdf_storage_path:path_pdf_storage,is_active:aktif,created_by:dibuat_oleh_profil_id,created_by_name:dibuat_oleh_nama,created_at:dibuat_pada,updated_at,pengampu_kelas_id",
        )
        .eq("aktif", true)
        .order("dibuat_pada", { ascending: true }),
      supabase
        .from("progres_materi").select("id,material_id:materi_id,student_id:mahasiswa_profil_id,student_nim:nim_mahasiswa,completed_at:selesai_pada"),
      supabase
        .from("sesi_absensi")
        .select(
          "id,code:kode,starts_at:mulai_pada,ends_at:selesai_pada,notes:catatan,qr_payload:payload_qr,status,created_by:dibuat_oleh_profil_id,created_by_name:dibuat_oleh_nama,created_at:dibuat_pada,updated_at,pengampu_kelas_id",
        )
        .order("mulai_pada", { ascending: false }),
      supabase
        .from("catatan_absensi")
        .select(
          "id,session_id:sesi_id,session_code:kode_sesi,student_id:mahasiswa_profil_id,student_name:nama_mahasiswa,student_nim:nim_mahasiswa,class_name:nama_kelas,status,method:metode,scanned_at:dipindai_pada",
        )
        .order("dipindai_pada", { ascending: false }),
      supabase
        .from("log_admin")
        .select("id,admin_id:admin_profil_id,admin_name:nama_admin,action:aksi,entity_type:jenis_entitas,entity_id:id_entitas,summary:ringkasan,metadata,created_at:dibuat_pada")
        .order("dibuat_pada", { ascending: false })
        .limit(100),
    ]);

    if (
      profileError ||
      mahasiswaKelasError ||
      dosenPengampuError ||
      submissionError ||
      materialError ||
      materialProgressError ||
      attendanceSessionError ||
      attendanceRecordError ||
      auditLogError
    ) {
      throw new Error(
        profileError?.message ||
          mahasiswaKelasError?.message ||
          dosenPengampuError?.message ||
          submissionError?.message ||
          materialError?.message ||
          materialProgressError?.message ||
          attendanceSessionError?.message ||
          attendanceRecordError?.message ||
          auditLogError?.message,
      );
    }

    const classByStudentId = new Map<string, string>();
    (mahasiswaKelasRows ?? []).forEach((row: any) => {
      const semesterAktif = row?.semester?.aktif;
      if (semesterAktif !== false) {
        const kode = row?.kelas?.kode;
        if (row?.mahasiswa_profil_id && typeof kode === "string") {
          classByStudentId.set(row.mahasiswa_profil_id, kode);
        }
      }
    });

    const pengampuById = new Map<string, { courseName: string; className: string }>();
    const coursesByLecturerId = new Map<string, string[]>();
    (dosenPengampuRows ?? []).forEach((row: any) => {
      const semesterAktif = row?.semester?.aktif;
      if (semesterAktif === false) return;
      const pengampuId = row?.id;
      const dosenId = row?.dosen_profil_id;
      const namaMatkul = row?.mata_kuliah?.nama;
      const kodeKelas = row?.kelas?.kode;
      if (pengampuId && typeof namaMatkul === "string") {
        pengampuById.set(pengampuId, {
          courseName: namaMatkul,
          className: typeof kodeKelas === "string" ? kodeKelas : "-",
        });
      }
      if (!dosenId || typeof namaMatkul !== "string") return;
      const current = coursesByLecturerId.get(dosenId) ?? [];
      if (!current.includes(namaMatkul)) {
        coursesByLecturerId.set(dosenId, [...current, namaMatkul]);
      }
    });

    const activeProfiles = ((profileRows ?? []) as DbProfile[])
      .filter((item) => item.is_active)
      .map((item) => ({ ...item, role: mapDbRoleToAppRole(String(item.role)) }));

    const nextStudents: StudentAccount[] = activeProfiles
      .filter((item) => item.role === "student")
      .map((item) => ({
        id: item.id,
        name: item.name,
        nim: item.nim,
        className: classByStudentId.get(item.id) ?? "-",
      }));

    const nextAdmins: AdminAccount[] = activeProfiles
      .filter((item) => item.role === "admin")
      .map((item) => ({
        id: item.id,
        name: item.name,
        nim: item.nim,
      }));

    const nextLecturers: LecturerAccount[] = activeProfiles
      .filter((item) => item.role === "lecturer")
      .map((item) => ({
        id: item.id,
        name: item.name,
        nim: item.nim,
        teachingCourses: sanitizeTeachingCourses(coursesByLecturerId.get(item.id) ?? []),
      }));

    const nextSubmissions = (submissionRows ?? []).map((row) =>
      mapDbSubmission(row as DbTaskSubmission),
    );

    let nextTasks = parseJson<CourseTask[]>(storedTasks, DEFAULT_TASKS);
    let nextLeaveRequests = parseJson<LeaveRequest[]>(storedLeaveRequests, []);
    let nextAttendanceSessions = sortAttendanceSessions(
      parseJson<AttendanceSession[]>(storedAttendanceSessions, []),
    );
    let nextAttendanceRecords = sortAttendanceRecords(
      parseJson<AttendanceRecord[]>(storedAttendanceRecords, []),
    );
    let nextMaterialProgress = parseJson<MaterialProgress>(
      storedMaterialProgress,
      {},
    );
    let nextMaterials = parseJson<CourseMaterial[]>(
      storedMaterials,
      DEFAULT_MATERIALS,
    );
    let nextAuditLogs = parseJson<AdminAuditLog[]>(storedAuditLogs, []);

    const { data: taskRows, error: taskError } = await supabase
      .from("tugas_kuliah")
      .select("id,title:judul,due_at:batas_waktu,is_active:aktif,created_at:dibuat_pada,updated_at,pengampu_kelas_id")
      .eq("aktif", true)
      .order("batas_waktu", { ascending: true });

    if (taskError) {
      if (!isMissingCourseTasksTable(taskError.message)) {
        throw new Error(taskError.message);
      }
    } else {
      nextTasks = (taskRows ?? []).map((row: any) => {
        const pengampu = pengampuById.get(row?.pengampu_kelas_id ?? "");
        return {
          id: row.id,
          title: row.title,
          courseName: pengampu?.courseName ?? "-",
          dueAt: row.due_at,
          isActive: row.is_active,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        } as CourseTask;
      });
    }

    if (leaveRequestError) {
      if (!isMissingLeaveRequestsTable(leaveRequestError.message)) {
        throw new Error(leaveRequestError.message);
      }
    } else {
      nextLeaveRequests = (leaveRequestRows ?? []).map((row) =>
        mapDbLeaveRequest(row as DbLeaveRequest),
      );
    }

    nextMaterials = (materialRows ?? []).map((row: any) => {
      const pengampu = pengampuById.get(row?.pengampu_kelas_id ?? "");
      return {
        id: row.id,
        title: row.title,
        courseName: pengampu?.courseName ?? "-",
        meetingLabel: row.meeting_label,
        date: row.date,
        summary: row.summary,
        topics: row.topics,
        assignment: row.assignment,
        readingMinutes: row.reading_minutes,
        driveUrl: row.drive_url,
        pdfUrl: row.pdf_url,
        pdfStoragePath: row.pdf_storage_path,
        isActive: row.is_active,
        createdBy: row.created_by,
        createdByName: row.created_by_name,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      } as CourseMaterial;
    });
    nextAttendanceSessions = sortAttendanceSessions(
      (attendanceSessionRows ?? []).map((row: any) => {
        const pengampu = pengampuById.get(row?.pengampu_kelas_id ?? "");
        return {
          id: row.id,
          code: row.code,
          qrPayload: row.qr_payload,
          courseName: pengampu?.courseName ?? "-",
          className: pengampu?.className ?? "-",
          startsAt: row.starts_at,
          endsAt: row.ends_at,
          notes: row.notes,
          status: row.status,
          createdAt: row.created_at,
          createdBy: row.created_by ?? "",
          createdByName: row.created_by_name ?? "-",
        } as AttendanceSession;
      }),
    );
    nextAttendanceRecords = sortAttendanceRecords(
      (attendanceRecordRows ?? []).map((row) =>
        mapDbAttendanceRecord(row as DbAttendanceRecord),
      ),
    );
    nextAuditLogs = (auditLogRows ?? []).map((row) =>
      mapDbAuditLog(row as DbAdminAuditLog),
    );
    nextMaterialProgress = (materialProgressRows ?? []).reduce<MaterialProgress>(
      (acc, row) => {
        const item = row as DbMaterialProgress;
        const current = acc[item.student_nim] ?? [];
        if (!current.includes(item.material_id)) {
          acc[item.student_nim] = [...current, item.material_id];
        }
        return acc;
      },
      {},
    );

    setStudents(nextStudents);
    setAdmins(nextAdmins);
    setLecturers(nextLecturers);
    setSubmissions(nextSubmissions);
    setTasks(nextTasks);
    setLeaveRequests(nextLeaveRequests);
    setAttendanceSessions(nextAttendanceSessions);
    setAttendanceRecords(nextAttendanceRecords);
    setMaterialProgress(nextMaterialProgress);
    setMaterials(nextMaterials);
    setAuditLogs(nextAuditLogs);
    await cacheData(
      nextStudents,
      nextAdmins,
      nextLecturers,
      nextSubmissions,
      nextTasks,
    );
    await persistLeaveRequests(nextLeaveRequests);
    await persistAttendanceSessions(nextAttendanceSessions);
    await persistAttendanceRecords(nextAttendanceRecords);
    await persistMaterialProgress(nextMaterialProgress);
    await persistMaterials(nextMaterials);
    await persistAuditLogs(nextAuditLogs);
    return true;
  }, [
    cacheData,
    persistAttendanceRecords,
    persistAttendanceSessions,
    persistAuditLogs,
    persistLeaveRequests,
    persistMaterialProgress,
    persistMaterials,
  ]);

  const refreshData = useCallback(async () => {
    setIsSyncingData(true);
    try {
      if (hasSupabaseConfig) {
        try {
          const ok = await loadSupabaseData();
          if (ok) return;
        } catch {
          await loadLocalCache();
          return;
        }
      }
      await loadLocalCache();
    } finally {
      setIsSyncingData(false);
    }
  }, [loadLocalCache, loadSupabaseData]);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [storedSession, storedPrefs] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.session),
          AsyncStorage.getItem(STORAGE_KEYS.biometricPrefs),
        ]);

        await Promise.all(
          LEGACY_STORAGE_KEYS.map((key) => AsyncStorage.removeItem(key)),
        );

        setBiometricPrefs(parseJson<BiometricPrefs>(storedPrefs, {}));
        await refreshData();

        if (storedSession) {
          const parsedSession = parseJson<Session | null>(storedSession, null);
          const normalizedSession = normalizeSession(parsedSession);
          if (normalizedSession) {
            const requiresBiometric =
              !!parseJson<BiometricPrefs>(storedPrefs, {})[
                sessionKey(normalizedSession)
              ];
            if (requiresBiometric) {
              setPendingBiometricSession(normalizedSession);
            } else {
              setSession(normalizedSession);
            }
          }
        }
      } finally {
        setIsHydrated(true);
      }
    };

    void bootstrap();
  }, [refreshData]);

  const buildSessionFromProfile = useCallback((profile: {
    id: string;
    name: string;
    nim: string;
    role: Role;
    className?: string | null;
    email?: string | null;
    teachingCourses?: unknown;
  }): Session => ({
    id: profile.id,
    name: profile.name,
    nim: profile.nim,
    role: profile.role,
    className: profile.className ?? undefined,
    email: profile.email ?? undefined,
    teachingCourses: sanitizeTeachingCourses(profile.teachingCourses),
  }), []);

  const resolveProfileIdByNim = useCallback(
    async (nim: string) => {
      if (!supabase) return null;
      const { data, error } = await supabase
        .from("profil")
        .select("id")
        .eq("nim", nim)
        .single();

      if (error || !data?.id) return null;
      return data.id as string;
    },
    [],
  );

  const resolvePengampuKelasId = useCallback(
    async (input: {
      dosenProfilId: string;
      courseName: string;
      classCode?: string | null;
    }) => {
      if (!supabase) return null;
      const cleanCourse = input.courseName.trim();
      const cleanClass = input.classCode?.trim() || null;

      let semesterId: string | null = null;
      const { data: semesterAktif } = await supabase
        .from("semester_akademik")
        .select("id")
        .eq("aktif", true)
        .order("dibuat_pada", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (semesterAktif?.id) semesterId = semesterAktif.id;

      const { data, error } = await supabase
        .from("pengampu_kelas")
        .select("id,kelas:kelas_id(kode),mata_kuliah:mata_kuliah_id(nama)")
        .eq("dosen_profil_id", input.dosenProfilId)
        .eq("semester_id", semesterId ?? "")
        .limit(50);

      if (error || !data) return null;

      const hit = data.find((row: any) => {
        const nama = String(row?.mata_kuliah?.nama ?? "");
        const kode = String(row?.kelas?.kode ?? "");
        const okCourse = normalizeCourseName(nama) === normalizeCourseName(cleanCourse);
        const okClass = cleanClass ? kode.toUpperCase() === cleanClass.toUpperCase() : true;
        return okCourse && okClass;
      });
      return hit?.id ?? null;
    },
    [],
  );

  const generateMaterialPdfBackup = useCallback(
    async (input: {
      materialId: string;
      title: string;
      courseName: string;
      meetingLabel?: string | null;
      date: string;
      summary: string;
      topics: string[];
      assignment: string;
      readingMinutes: number;
      driveUrl?: string | null;
      createdByName?: string | null;
    }) => {
      if (!supabase) {
        return { pdfUrl: null, pdfStoragePath: null };
      }

      const generated = await createMaterialPdf(input.materialId, input);
      try {
        const uploaded = await uploadFileToSupabase({
          bucket: "pdf-materi",
          fileUri: generated.fileUri,
          fileName: generated.fileName,
          pathPrefix: `materials/${input.materialId}`,
        });
        return {
          pdfUrl: uploaded.publicUrl,
          pdfStoragePath: uploaded.path,
        };
      } finally {
        try {
          await FileSystem.deleteAsync(generated.fileUri, { idempotent: true });
        } catch {
          // Ignore cleanup failure for temporary PDF files.
        }
      }
    },
    [],
  );

  const removeMaterialPdfBackup = useCallback(async (path: string | null | undefined) => {
    if (!supabase || !path?.trim()) return;
    try {
      await removeFileFromSupabase({ bucket: "pdf-materi", path: path.trim() });
    } catch {
      // Best-effort cleanup only.
    }
  }, []);

  const writeAuditLog = useCallback(
    async (
      input: Omit<AdminAuditLog, "id" | "createdAt" | "adminId" | "adminName"> & {
        adminId?: string | null;
      },
    ) => {
      if (!canManageAcademic(session)) return;
      const actor = session;
      if (!actor) return;

      const payload = {
        admin_profil_id: input.adminId ?? actor.id,
        nama_admin: actor.name,
        action: input.action,
        jenis_entitas: input.entityType,
        id_entitas: input.entityId,
        summary: input.summary,
        metadata: input.metadata,
      };

      if (supabase) {
        const { error } = await supabase.from("log_admin").insert(payload);
        if (!error) {
          await refreshData();
          return;
        }
      }

      const newLog: AdminAuditLog = {
        id: `audit-${Date.now()}`,
        adminId: input.adminId ?? actor.id,
        adminName: actor.name,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        metadata: input.metadata,
        createdAt: new Date().toISOString(),
      };
      const nextAuditLogs = [newLog, ...auditLogs].slice(0, 100);
      setAuditLogs(nextAuditLogs);
      await persistAuditLogs(nextAuditLogs);
    },
    [auditLogs, persistAuditLogs, refreshData, session],
  );

  const loginWithNameNim = useCallback(
    async (
      name: string,
      nim: string,
      options?: { expectedRole?: "student" | "lecturer" },
    ): Promise<LoginResult> => {
      const normalizedName = normalize(name);
      const normalizedNim = nim.trim();

      if (!normalizedName || !normalizedNim) {
        return { ok: false, message: "Nama dan NIM wajib diisi." };
      }

      const admin = admins.find(
        (item) =>
          normalize(item.name) === normalizedName && item.nim === normalizedNim,
      );
      if (admin) {
        return {
          ok: false,
          message:
            "Akses admin tidak tersedia dari login Nama + NIM. Gunakan akun kampus admin.",
        };
      }

      const lecturer = lecturers.find(
        (item) =>
          normalize(item.name) === normalizedName && item.nim === normalizedNim,
      );

      const student = students.find(
        (item) =>
          normalize(item.name) === normalizedName && item.nim === normalizedNim,
      );
      if (!student && !lecturer) {
        return {
          ok: false,
          message:
            "Data tidak ditemukan. Pastikan name dan NIM/NIDN sudah terdaftar oleh admin.",
        };
      }

      if (options?.expectedRole === "lecturer" && !lecturer) {
        return {
          ok: false,
          message:
            "Akun dosen tidak ditemukan. Pastikan login di halaman Mahasiswa jika ini akun mahasiswa.",
        };
      }

      if (options?.expectedRole === "student" && !student) {
        return {
          ok: false,
          message:
            "Akun mahasiswa tidak ditemukan. Pastikan login di halaman Dosen jika ini akun dosen.",
        };
      }

      const nextSession = lecturer
        ? buildSessionFromProfile({
            id: lecturer.id,
            name: lecturer.name,
            nim: lecturer.nim,
            role: "lecturer",
            teachingCourses: lecturer.teachingCourses,
          })
        : buildSessionFromProfile({
            id: student!.id,
            name: student!.name,
            nim: student!.nim,
            role: "student",
            className: student!.className,
            teachingCourses: [],
          });
      setSession(nextSession);
      setPendingBiometricSession(null);
      await persistSession(nextSession);
      return {
        ok: true,
        message: lecturer ? "Login dosen berhasil." : "Login mahasiswa berhasil.",
        role: lecturer ? "lecturer" : "student",
      };
    },
    [admins, buildSessionFromProfile, lecturers, persistSession, students],
  );

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password.trim()) {
        return { ok: false, message: "Email dan password wajib diisi." };
      }

      if (!supabase) {
        return {
          ok: false,
          message: "Supabase Auth belum aktif. Gunakan login nama + NIM dulu.",
        };
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authError || !authData.user) {
        return {
          ok: false,
          message: authError?.message ?? "Login akun kampus gagal.",
        };
      }

      const { data: profileRow, error: profileError } = await supabase
        .from("profil")
        .select("id,auth_user_id,email,name:nama,nim,role:peran")
        .or(`auth_user_id.eq.${authData.user.id},email.eq.${cleanEmail}`)
        .single();

      if (profileError || !profileRow) {
        await supabase.auth.signOut();
        return {
          ok: false,
          message:
            "Akun auth ditemukan, tapi profiles kampus belum terhubung. Hubungi admin.",
        };
      }

      if (mapDbRoleToAppRole(String(profileRow.role)) !== "admin") {
        await supabase.auth.signOut();
        return {
          ok: false,
          message:
            "Login email/password hanya untuk admin. Dosen/mahasiswa gunakan Nama + NIDN/NIM.",
        };
      }

      if (profileRow.auth_user_id !== authData.user.id) {
        await supabase
          .from("profil")
          .update({ auth_user_id: authData.user.id, email: cleanEmail })
          .eq("id", profileRow.id);
      }

      const nextSession = buildSessionFromProfile({
        id: profileRow.id,
        email: profileRow.email ?? cleanEmail,
        name: profileRow.name,
        nim: profileRow.nim,
        role: mapDbRoleToAppRole(String(profileRow.role)),
        teachingCourses: [],
      });
      setSession(nextSession);
      setPendingBiometricSession(null);
      await persistSession(nextSession);
      await refreshData();
      return {
        ok: true,
        message: "Login akun kampus berhasil.",
        role: nextSession.role,
      };
    },
    [buildSessionFromProfile, persistSession, refreshData],
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<LoginResult> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) {
        return { ok: false, message: "Email wajib diisi." };
      }
      if (!supabase) {
        return {
          ok: false,
          message: "Supabase Auth belum aktif di aplikasi ini.",
        };
      }

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: "apppzaki://login",
      });

      if (error) {
        return { ok: false, message: error?.message ?? "Gagal menambahkan materi." };
      }

      return {
        ok: true,
        message: "Email reset password sudah dikirim. Cek inbox akun kampus kamu.",
      };
    },
    [],
  );

  const unlockWithBiometric = useCallback(async (): Promise<LoginResult> => {
    if (!pendingBiometricSession) {
      return { ok: false, message: "Tidak ada sesi yang menunggu biometrik." };
    }

    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) {
      return {
        ok: false,
        message:
          "Perangkat tidak mendukung biometrik atau biometrik belum diaktifkan.",
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Masuk dengan Biometrik",
      fallbackLabel: "Gunakan Login Manual",
    });
    if (!result.success) {
      return { ok: false, message: "Verifikasi biometrik gagal." };
    }

    setSession(pendingBiometricSession);
    setPendingBiometricSession(null);
    await persistSession(pendingBiometricSession);
    return { ok: true, message: "Berhasil masuk dengan biometrik." };
  }, [pendingBiometricSession, persistSession]);

  const setBiometricEnabled = useCallback(
    async (value: boolean): Promise<LoginResult> => {
      if (!session) {
        return { ok: false, message: "Tidak ada sesi aktif." };
      }

      if (value) {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (!hasHardware || !isEnrolled) {
          return {
            ok: false,
            message:
              "Perangkat tidak mendukung biometrik atau biometrik belum diaktifkan.",
          };
        }

        const check = await LocalAuthentication.authenticateAsync({
          promptMessage: "Aktifkan Login Biometrik",
          fallbackLabel: "Batal",
        });
        if (!check.success) {
          return { ok: false, message: "Aktivasi biometrik dibatalkan." };
        }
      }

      const nextPrefs: BiometricPrefs = {
        ...biometricPrefs,
        [sessionKey(session)]: value,
      };
      setBiometricPrefs(nextPrefs);
      await AsyncStorage.setItem(
        STORAGE_KEYS.biometricPrefs,
        JSON.stringify(nextPrefs),
      );
      return {
        ok: true,
        message: value
          ? "Login biometrik berhasil diaktifkan."
          : "Login biometrik dinonaktifkan.",
      };
    },
    [biometricPrefs, session],
  );

  const logout = useCallback(async () => {
    setSession(null);
    setPendingBiometricSession(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
    await persistSession(null);
  }, [persistSession]);

  const addStudent = useCallback(
    async (input: Omit<StudentAccount, "id">): Promise<LoginResult> => {
      if (!session || session.role !== "admin") {
        return {
          ok: false,
          message: "Hanya admin yang dapat menambah mahasiswa.",
        };
      }

      const cleanName = input.name.trim().replace(/\s+/g, " ");
      const cleanNim = input.nim.trim();
      const cleanClass = input.className.trim().toUpperCase();

      if (!cleanName || !cleanNim || !cleanClass) {
        return { ok: false, message: "Nama, NIM, dan kelas wajib diisi." };
      }

      if (supabase) {
        const { data, error } = await supabase.from("profil").insert({
          nama: cleanName,
          nim: cleanNim,
          peran: "mahasiswa",
          aktif: true,
        }).select("id").single();
        if (error) {
          return { ok: false, message: error?.message ?? "Operasi gagal." };
        }
        if (data?.id) {
          await supabase.from("mahasiswa").insert({
            profil_id: data.id,
            angkatan: new Date().getFullYear(),
            program_studi: "Teknik Informatika",
          });

          const { data: semesterAktif } = await supabase
            .from("semester_akademik")
            .select("id")
            .eq("aktif", true)
            .order("dibuat_pada", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (semesterAktif?.id) {
            const { data: kelasRow } = await supabase
              .from("kelas")
              .select("id")
              .eq("semester_id", semesterAktif.id)
              .eq("kode", cleanClass)
              .maybeSingle();

            if (kelasRow?.id) {
              await supabase.from("mahasiswa_kelas").insert({
                semester_id: semesterAktif.id,
                mahasiswa_profil_id: data.id,
                kelas_id: kelasRow.id,
                aktif: true,
              });
            }
          }
        }
        await refreshData();
        await writeAuditLog({
          action: "create",
          entityType: "student",
          entityId: cleanNim,
          summary: `Menambahkan mahasiswa ${cleanName} (${cleanNim}).`,
          metadata: { className: cleanClass },
        });
        return { ok: true, message: "Mahasiswa berhasil ditambahkan." };
      }

      if (students.some((item) => item.nim === cleanNim)) {
        return { ok: false, message: "NIM sudah terdaftar." };
      }

      const newStudent: StudentAccount = {
        id: `std-${Date.now()}`,
        name: cleanName,
        nim: cleanNim,
        className: cleanClass,
      };
      const nextStudents = [newStudent, ...students];
      setStudents(nextStudents);
      await cacheData(nextStudents, admins, lecturers, submissions, tasks);
      await writeAuditLog({
        action: "create",
        entityType: "student",
        entityId: newStudent.id,
        summary: `Menambahkan mahasiswa ${cleanName} (${cleanNim}).`,
        metadata: { className: cleanClass },
      });
      return { ok: true, message: "Mahasiswa berhasil ditambahkan." };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const removeStudent = useCallback(
    async (id: string) => {
      if (!session || session.role !== "admin") {
        return;
      }

      if (supabase) {
        await supabase.from("profil").delete().eq("id", id);
        await refreshData();
        await writeAuditLog({
          action: "delete",
          entityType: "student",
          entityId: id,
          summary: "Menghapus data mahasiswa.",
          metadata: {},
        });
        return;
      }

      const nextStudents = students.filter((item) => item.id !== id);
      const nextSubmissions = submissions.filter((item) => item.studentId !== id);
      const nextLeaveRequests = leaveRequests.filter(
        (item) => item.studentId !== id,
      );
      const nextAttendanceRecords = attendanceRecords.filter(
        (item) => item.studentId !== id,
      );
      setStudents(nextStudents);
      setSubmissions(nextSubmissions);
      setLeaveRequests(nextLeaveRequests);
      setAttendanceRecords(nextAttendanceRecords);
      await cacheData(nextStudents, admins, lecturers, nextSubmissions, tasks);
      await persistLeaveRequests(nextLeaveRequests);
      await persistAttendanceRecords(nextAttendanceRecords);
      await writeAuditLog({
        action: "delete",
        entityType: "student",
        entityId: id,
        summary: "Menghapus data mahasiswa.",
        metadata: {},
      });
    },
    [
      admins,
      attendanceRecords,
      cacheData,
      lecturers,
      leaveRequests,
      persistAttendanceRecords,
      persistLeaveRequests,
      refreshData,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const addLecturer = useCallback(
    async (input: Omit<LecturerAccount, "id">): Promise<LoginResult> => {
      if (!session || session.role !== "admin") {
        return { ok: false, message: "Hanya admin yang dapat menambah dosen." };
      }

      const cleanName = input.name.trim().replace(/\s+/g, " ");
      const cleanNim = input.nim.trim();
      const teachingCourses = input.teachingCourses
        .map((item) => item.trim().replace(/\s+/g, " "))
        .filter(Boolean);

      if (!cleanName || !cleanNim || teachingCourses.length === 0) {
        return {
          ok: false,
          message: "Nama, NIDN/NIP, dan minimal 1 mata kuliah wajib diisi.",
        };
      }

      if (supabase) {
        const { data, error } = await supabase.from("profil").insert({
          nama: cleanName,
          nim: cleanNim,
          kelas: null,
          peran: "dosen",
          aktif: true,
        }).select("id").single();

        if (error) {
          return { ok: false, message: error?.message ?? "Operasi gagal." };
        }
        if (data?.id) {
          await supabase.from("dosen").insert({
            profil_id: data.id,
            nidn: cleanNim,
          });
        }

        await refreshData();
        await writeAuditLog({
          action: "create",
          entityType: "lecturer",
          entityId: cleanNim,
          summary: `Menambahkan dosen ${cleanName} (${cleanNim}).`,
          metadata: { teachingCourses },
        });
        return { ok: true, message: "Dosen berhasil ditambahkan." };
      }

      if (lecturers.some((item) => item.nim === cleanNim)) {
        return { ok: false, message: "NIDN/NIP sudah terdaftar." };
      }

      const newLecturer: LecturerAccount = {
        id: `lec-${Date.now()}`,
        name: cleanName,
        nim: cleanNim,
        teachingCourses,
      };
      const nextLecturers = [newLecturer, ...lecturers];
      setLecturers(nextLecturers);
      await cacheData(students, admins, nextLecturers, submissions, tasks);
      await writeAuditLog({
        action: "create",
        entityType: "lecturer",
        entityId: newLecturer.id,
        summary: `Menambahkan dosen ${cleanName} (${cleanNim}).`,
        metadata: { teachingCourses },
      });
      return { ok: true, message: "Dosen berhasil ditambahkan." };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const removeLecturer = useCallback(
    async (id: string) => {
      if (!session || session.role !== "admin") {
        return;
      }

      if (supabase) {
        await supabase.from("profil").delete().eq("id", id);
        await refreshData();
        await writeAuditLog({
          action: "delete",
          entityType: "lecturer",
          entityId: id,
          summary: "Menghapus data dosen.",
          metadata: {},
        });
        return;
      }

      const nextLecturers = lecturers.filter((item) => item.id !== id);
      setLecturers(nextLecturers);
      await cacheData(students, admins, nextLecturers, submissions, tasks);
      await writeAuditLog({
        action: "delete",
        entityType: "lecturer",
        entityId: id,
        summary: "Menghapus data dosen.",
        metadata: {},
      });
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const addCourseTask = useCallback(
    async (input: {
      title: string;
      courseName: string;
      className: string;
      dueAt: string;
    }): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat menambah assignment.",
        };
      }
      const actor = session!;

      const cleanTitle = input.title.trim().replace(/\s+/g, " ");
      const cleanCourse = input.courseName.trim().replace(/\s+/g, " ");
      const cleanClass = input.className.trim().toUpperCase();
      const dueAtDate = new Date(input.dueAt);

      if (!cleanTitle || !cleanCourse || !cleanClass || Number.isNaN(dueAtDate.getTime())) {
        return {
          ok: false,
          message: "Judul, mata kuliah, dan deadline wajib diisi dengan benar.",
        };
      }

      if (!canManageCourse(session, cleanCourse)) {
        return {
          ok: false,
          message:
            "Dosen hanya boleh menambah assignment untuk mata kuliah yang diampu.",
        };
      }

      if (
        tasks.some(
          (item) =>
            normalizeTaskTitle(item.title) === normalizeTaskTitle(cleanTitle),
        )
      ) {
        return { ok: false, message: "Judul assignment sudah ada." };
      }

      if (supabase) {
        const dosenId = (await resolveProfileIdByNim(actor.nim)) ?? actor.id;
        const pengampuKelasId = await resolvePengampuKelasId({
          dosenProfilId: dosenId,
          courseName: cleanCourse,
          classCode: cleanClass,
        });
        if (!pengampuKelasId) {
          return { ok: false, message: "Pengampu kelas untuk mata kuliah ini belum diset." };
        }
        const { error } = await supabase.from("tugas_kuliah").insert({
          judul: cleanTitle,
          pengampu_kelas_id: pengampuKelasId,
          batas_waktu: dueAtDate.toISOString(),
          aktif: true,
        });
        if (error) {
          if (!isMissingCourseTasksTable(error.message)) {
            return { ok: false, message: `Gagal tambah assignment: ${error.message}` };
          }
        } else {
          await refreshData();
          await writeAuditLog({
            action: "create",
            entityType: "task",
            entityId: cleanTitle,
            summary: `Menambahkan assignment ${cleanTitle}.`,
            metadata: { courseName: cleanCourse, dueAt: dueAtDate.toISOString() },
          });
          return { ok: true, message: "Tugas berhasil ditambahkan." };
        }
      }

      const now = new Date().toISOString();
      const newTask: CourseTask = {
        id: `task-${Date.now()}`,
        title: cleanTitle,
        courseName: cleanCourse,
        dueAt: dueAtDate.toISOString(),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };

      const nextTasks = [...tasks, newTask].sort(
        (a, b) => toTimestamp(a.dueAt) - toTimestamp(b.dueAt),
      );
      setTasks(nextTasks);
      await cacheData(students, admins, lecturers, submissions, nextTasks);
      await writeAuditLog({
        action: "create",
        entityType: "task",
        entityId: newTask.id,
        summary: `Menambahkan assignment ${cleanTitle}.`,
        metadata: { courseName: cleanCourse, dueAt: dueAtDate.toISOString() },
      });
      return { ok: true, message: "Tugas berhasil ditambahkan." };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      resolvePengampuKelasId,
      resolveProfileIdByNim,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const updateCourseTask = useCallback(
    async (input: {
      taskId: string;
      title: string;
      courseName: string;
      className: string;
      dueAt: string;
    }): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat memperbarui assignment.",
        };
      }
      const actor = session!;

      const cleanTitle = input.title.trim().replace(/\s+/g, " ");
      const cleanCourse = input.courseName.trim().replace(/\s+/g, " ");
      const cleanClass = input.className.trim().toUpperCase();
      const dueAtDate = new Date(input.dueAt);

      if (!cleanTitle || !cleanCourse || !cleanClass || Number.isNaN(dueAtDate.getTime())) {
        return {
          ok: false,
          message: "Judul, mata kuliah, dan deadline wajib diisi dengan benar.",
        };
      }

      const target = tasks.find((item) => item.id === input.taskId);
      if (!target) {
        return { ok: false, message: "Tugas tidak ditemukan." };
      }

      if (!canManageCourse(session, target.courseName)) {
        return {
          ok: false,
          message: "Tugas ini di luar mata kuliah yang kamu ampu.",
        };
      }

      if (!canManageCourse(session, cleanCourse)) {
        return {
          ok: false,
          message:
            "Dosen hanya boleh memindahkan assignment ke mata kuliah yang diampu.",
        };
      }

      if (
        tasks.some(
          (item) =>
            item.id !== input.taskId &&
            normalizeTaskTitle(item.title) === normalizeTaskTitle(cleanTitle),
        )
      ) {
        return { ok: false, message: "Judul assignment sudah dipakai assignment lain." };
      }

      if (supabase) {
        const dosenId = (await resolveProfileIdByNim(actor.nim)) ?? actor.id;
        const pengampuKelasId = await resolvePengampuKelasId({
          dosenProfilId: dosenId,
          courseName: cleanCourse,
          classCode: cleanClass,
        });
        if (!pengampuKelasId) {
          return { ok: false, message: "Pengampu kelas untuk mata kuliah ini belum diset." };
        }
        const { error } = await supabase
          .from("tugas_kuliah")
          .update({
            judul: cleanTitle,
            pengampu_kelas_id: pengampuKelasId,
            batas_waktu: dueAtDate.toISOString(),
          })
          .eq("id", input.taskId);
        if (error) {
          if (!isMissingCourseTasksTable(error.message)) {
            return {
              ok: false,
              message: `Gagal memperbarui assignment: ${error.message}`,
            };
          }
        } else {
          await refreshData();
          await writeAuditLog({
            action: "update",
            entityType: "task",
            entityId: input.taskId,
            summary: `Memperbarui assignment ${cleanTitle}.`,
            metadata: { courseName: cleanCourse, dueAt: dueAtDate.toISOString() },
          });
          return { ok: true, message: "Tugas berhasil diperbarui." };
        }
      }

      const now = new Date().toISOString();
      const nextTasks = tasks
        .map((item) =>
          item.id === input.taskId
            ? {
                ...item,
                title: cleanTitle,
                courseName: cleanCourse,
                dueAt: dueAtDate.toISOString(),
                updatedAt: now,
              }
            : item,
        )
        .sort((a, b) => toTimestamp(a.dueAt) - toTimestamp(b.dueAt));

      setTasks(nextTasks);
      await cacheData(students, admins, lecturers, submissions, nextTasks);
      await writeAuditLog({
        action: "update",
        entityType: "task",
        entityId: input.taskId,
        summary: `Memperbarui assignment ${cleanTitle}.`,
        metadata: { courseName: cleanCourse, dueAt: dueAtDate.toISOString() },
      });
      return { ok: true, message: "Tugas berhasil diperbarui." };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      resolvePengampuKelasId,
      resolveProfileIdByNim,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const deleteCourseTask = useCallback(
    async (taskId: string): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat menghapus assignment.",
        };
      }

      const target = tasks.find((item) => item.id === taskId);
      if (!target) {
        return { ok: false, message: "Tugas tidak ditemukan." };
      }

      if (!canManageCourse(session, target.courseName)) {
        return {
          ok: false,
          message: "Tugas ini di luar mata kuliah yang kamu ampu.",
        };
      }

      if (supabase) {
        const { error } = await supabase
          .from("tugas_kuliah")
          .update({ aktif: false })
          .eq("id", taskId);
        if (error) {
          if (!isMissingCourseTasksTable(error.message)) {
            return { ok: false, message: `Gagal menghapus assignment: ${error.message}` };
          }
        } else {
          await refreshData();
          await writeAuditLog({
            action: "delete",
            entityType: "task",
            entityId: taskId,
            summary: `Menghapus assignment ${target.title}.`,
            metadata: { courseName: target.courseName },
          });
          return { ok: true, message: "Tugas berhasil dihapus." };
        }
      }

      const nextTasks = tasks.filter((item) => item.id !== taskId);
      setTasks(nextTasks);
      await cacheData(students, admins, lecturers, submissions, nextTasks);
      await writeAuditLog({
        action: "delete",
        entityType: "task",
        entityId: taskId,
        summary: `Menghapus assignment ${target.title}.`,
        metadata: { courseName: target.courseName },
      });
      return { ok: true, message: "Tugas berhasil dihapus." };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const submitTask = useCallback(
    async (input: {
      taskTitle: string;
      driveLink: string;
      notes?: string;
    }): Promise<LoginResult> => {
      if (!session || session.role !== "student") {
        return { ok: false, message: "Hanya mahasiswa yang dapat kirim assignment." };
      }

      const cleanTitle = input.taskTitle.trim();
      const cleanDrive = input.driveLink.trim();
      const cleanNotes = input.notes?.trim() || null;

      if (!cleanTitle || !cleanDrive) {
        return { ok: false, message: "Judul assignment dan link wajib diisi." };
      }

      const selectedTask = tasks.find(
        (item) => normalizeTaskTitle(item.title) === normalizeTaskTitle(cleanTitle),
      );
      if (selectedTask && Date.now() > toTimestamp(selectedTask.dueAt)) {
          return {
            ok: false,
            message:
              "Batas waktu assignment sudah lewat. Hubungi dosen/admin jika butuh perpanjangan.",
          };
      }

      if (supabase) {
        let studentId = session.id;
        if (!isUuid(studentId)) {
          const { data: profileRow, error: profileError } = await supabase
            .from("profil")
            .select("id")
            .eq("nim", session.nim)
            .single();

          if (profileError || !profileRow?.id) {
            return {
              ok: false,
              message:
                "Akun mahasiswa belum sinkron dengan Supabase. Login ulang dan coba lagi.",
            };
          }

          studentId = profileRow.id;
        }

        if (!selectedTask || !isUuid(selectedTask.id)) {
          return {
            ok: false,
            message: "Tugas belum sinkron ke database. Coba refresh data lalu kirim lagi.",
          };
        }

        const { error } = await supabase.from("pengumpulan_tugas").insert({
          tugas_id: selectedTask.id,
          mahasiswa_profil_id: studentId,
          nama_mahasiswa: session.name,
          nim_mahasiswa: session.nim,
          judul_tugas: cleanTitle,
          link_drive: cleanDrive,
          catatan: cleanNotes,
          status: "submitted",
        });
        if (error) {
          return {
            ok: false,
            message: `Gagal simpan ke Supabase: ${error.message}`,
          };
        }

        await refreshData();
        return { ok: true, message: "Tugas berhasil dikirim." };
      }

      const now = new Date().toISOString();
      const newSubmission: TaskSubmission = {
        id: `sub-${Date.now()}`,
        studentId: session.id,
        studentName: session.name,
        studentNim: session.nim,
        taskTitle: cleanTitle,
        driveLink: cleanDrive,
        notes: cleanNotes,
        status: "submitted",
        score: null,
        reviewNote: null,
        reviewedBy: null,
        reviewedByName: null,
        submittedAt: now,
        updatedAt: now,
      };
      const nextSubmissions = [newSubmission, ...submissions];
      setSubmissions(nextSubmissions);
      await cacheData(students, admins, lecturers, nextSubmissions, tasks);
      return {
        ok: true,
        message: "Tugas berhasil dikirim (mode lokal).",
      };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      session,
      students,
      submissions,
      tasks,
    ],
  );

  const submitLeaveRequest = useCallback(
    async (input: {
      leaveTiming: "sedang_izin" | "mau_izin";
      targetLecturerId: string;
      targetLecturerName: string;
      courseName: string;
      category: string;
      reason: string;
      attachmentUrl?: string | null;
    }): Promise<LoginResult> => {
      if (!session || session.role !== "student") {
        return {
          ok: false,
          message: "Hanya mahasiswa yang dapat mengirim pengajuan izin.",
        };
      }

      const cleanCategory = input.category.trim().replace(/\s+/g, " ");
      const cleanReason = input.reason.trim().replace(/\s+/g, " ");
      const cleanAttachment = input.attachmentUrl?.trim() || null;
      const cleanTargetLecturerId = input.targetLecturerId.trim();
      const cleanTargetLecturerName = input.targetLecturerName
        .trim()
        .replace(/\s+/g, " ");
      const cleanCourseName = input.courseName.trim();
      const cleanLeaveTiming =
        input.leaveTiming === "mau_izin" ? "mau_izin" : "sedang_izin";

      if (
        !cleanCategory ||
        cleanReason.length < 5 ||
        !cleanTargetLecturerId ||
        !cleanTargetLecturerName ||
        !cleanCourseName
      ) {
        return {
          ok: false,
          message: "Status izin, dosen tujuan, jenis izin, dan alasan wajib diisi.",
        };
      }

      if (supabase) {
        let studentId = session.id;
        if (!isUuid(studentId)) {
          const { data: profileRow, error: profileError } = await supabase
            .from("profil")
            .select("id")
            .eq("nim", session.nim)
            .single();

          if (profileError || !profileRow?.id) {
            return {
              ok: false,
              message:
                "Akun mahasiswa belum sinkron dengan Supabase. Login ulang dan coba lagi.",
            };
          }

          studentId = profileRow.id;
        }

        const classCode = (session.className ?? "").trim();
        const selectedLecturer = lecturers.find((l) => l.id === cleanTargetLecturerId);
        const pengampuKelasId = await resolvePengampuKelasId({
          dosenProfilId: cleanTargetLecturerId,
          courseName: cleanCourseName,
          classCode: classCode || null,
        });
        if (!pengampuKelasId) {
          return {
            ok: false,
            message: "Relasi dosen-kelas-matkul belum diset untuk pengajuan ini.",
          };
        }

        const { error } = await supabase.from("pengajuan_izin").insert({
          pengampu_kelas_id: pengampuKelasId,
          mahasiswa_profil_id: studentId,
          nama_mahasiswa: session.name,
          nim_mahasiswa: session.nim,
          waktu_izin: cleanLeaveTiming,
          dosen_tujuan_profil_id: cleanTargetLecturerId,
          nama_dosen_tujuan: cleanTargetLecturerName,
          kategori: cleanCategory,
          alasan: cleanReason,
          lampiran_url: cleanAttachment,
          status: "pending",
        });
        if (!error) {
          await refreshData();
          return { ok: true, message: "Pengajuan izin berhasil dikirim." };
        }

        if (!isMissingLeaveRequestsTable(error.message)) {
          return {
            ok: false,
            message: `Gagal simpan pengajuan: ${error.message}`,
          };
        }
      }

      const now = new Date().toISOString();
      const newLeaveRequest: LeaveRequest = {
        id: `leave-${Date.now()}`,
        studentId: session.id,
        studentName: session.name,
        studentNim: session.nim,
        leaveTiming: cleanLeaveTiming,
        targetLecturerId: cleanTargetLecturerId,
        targetLecturerName: cleanTargetLecturerName,
        category: cleanCategory,
        reason: cleanReason,
        attachmentUrl: cleanAttachment,
        status: "pending",
        adminNote: null,
        reviewedBy: null,
        reviewedByName: null,
        submittedAt: now,
        updatedAt: now,
      };

      const nextLeaveRequests = [newLeaveRequest, ...leaveRequests];
      setLeaveRequests(nextLeaveRequests);
      await persistLeaveRequests(nextLeaveRequests);
      return {
        ok: true,
        message: "Pengajuan izin berhasil dikirim (mode lokal).",
      };
    },
    [lecturers, leaveRequests, persistLeaveRequests, refreshData, resolvePengampuKelasId, session],
  );

  const reviewSubmission = useCallback(
    async (input: {
      submissionId: string;
      status: SubmissionStatusType;
      score?: number | null;
      reviewNote?: string;
    }): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat mereview assignment.",
        };
      }
      const actor = session;
      if (!actor) {
        return {
          ok: false,
          message: "Sesi pengguna tidak ditemukan.",
        };
      }

      const targetSubmission = submissions.find(
        (item) => item.id === input.submissionId,
      );
      if (!targetSubmission) {
        return { ok: false, message: "Pengumpulan assignment tidak ditemukan." };
      }

      const targetTask = tasks.find(
        (item) =>
          normalizeTaskTitle(item.title) ===
          normalizeTaskTitle(targetSubmission.taskTitle),
      );
      if (actor.role === "lecturer" && !targetTask) {
        return {
          ok: false,
          message:
            "Mata kuliah assignment ini tidak ditemukan, sehingga review dosen dibatasi.",
        };
      }
      if (targetTask && !canManageCourse(actor, targetTask.courseName)) {
        return {
          ok: false,
          message: "Pengumpulan ini di luar mata kuliah yang kamu ampu.",
        };
      }

      const nextScore =
        input.score === undefined || input.score === null
          ? null
          : Math.max(0, Math.min(100, input.score));
      const nextNote = input.reviewNote?.trim() || null;

      if (supabase) {
        if (!isUuid(input.submissionId)) {
          return {
            ok: false,
            message:
              "Data assignment ini belum sinkron dengan Supabase. Klik Sinkronkan Data lalu coba lagi.",
          };
        }

        let adminId = actor.id;
        if (!isUuid(adminId)) {
          const { data: profileRow, error: profileError } = await supabase
            .from("profil")
            .select("id")
            .eq("nim", actor.nim)
            .single();

          if (profileError || !profileRow?.id) {
            return {
              ok: false,
              message:
                "Akun reviewer belum sinkron dengan Supabase. Logout lalu login ulang.",
            };
          }

          adminId = profileRow.id;
        }

        const { error } = await supabase
          .from("pengumpulan_tugas")
          .update({
            status: input.status,
            nilai: nextScore,
            catatan_reviewer: nextNote,
            ditinjau_oleh_profil_id: adminId,
            ditinjau_oleh_nama: actor.name,
          })
          .eq("id", input.submissionId);
        if (error) {
          return { ok: false, message: `Gagal simpan review: ${error.message}` };
        }
        await refreshData();
        await writeAuditLog({
          action: "review",
          entityType: "task_submission",
          entityId: input.submissionId,
          summary: `Mereview assignment dengan status ${input.status}.`,
          metadata: { score: nextScore, reviewNote: nextNote },
        });
        return { ok: true, message: "Review assignment berhasil disimpan." };
      }

      const nextSubmissions = submissions.map((item) =>
        item.id === input.submissionId
          ? {
              ...item,
              status: input.status,
              score: nextScore,
              reviewNote: nextNote,
              reviewedBy: actor.id,
              reviewedByName: actor.name,
              updatedAt: new Date().toISOString(),
            }
          : item,
      );
      setSubmissions(nextSubmissions);
      await cacheData(students, admins, lecturers, nextSubmissions, tasks);
      await writeAuditLog({
        action: "review",
        entityType: "task_submission",
        entityId: input.submissionId,
        summary: `Mereview assignment dengan status ${input.status}.`,
        metadata: { score: nextScore, reviewNote: nextNote },
      });
      return { ok: true, message: "Review assignment berhasil disimpan." };
    },
    [
      admins,
      cacheData,
      lecturers,
      refreshData,
      session,
      students,
      submissions,
      tasks,
      writeAuditLog,
    ],
  );

  const reviewLeaveRequest = useCallback(
    async (input: {
      requestId: string;
      status: LeaveRequestStatusType;
      adminNote?: string;
    }): Promise<LoginResult> => {
      if (!session || session.role !== "lecturer") {
        return {
          ok: false,
          message: "Hanya dosen yang dapat mereview pengajuan izin.",
        };
      }

      const target = leaveRequests.find((item) => item.id === input.requestId);
      if (!target) {
        return { ok: false, message: "Pengajuan izin tidak ditemukan." };
      }
      if (
        target.targetLecturerId &&
        target.targetLecturerId !== session.id &&
        target.targetLecturerName !== session.name
      ) {
        return {
          ok: false,
          message: "Pengajuan izin ini bukan ditujukan ke akun dosen kamu.",
        };
      }

      const nextNote = input.adminNote?.trim() || null;

      if (supabase && isUuid(input.requestId)) {
        let reviewerId = session.id;
        if (!isUuid(reviewerId)) {
          const { data: profileRow, error: profileError } = await supabase
            .from("profil")
            .select("id")
            .eq("nim", session.nim)
            .single();

          if (profileError || !profileRow?.id) {
            return {
              ok: false,
              message:
                "Akun dosen belum sinkron dengan Supabase. Logout lalu login ulang dosen.",
            };
          }

          reviewerId = profileRow.id;
        }

        const { error } = await supabase
          .from("pengajuan_izin")
          .update({
            status: input.status,
            catatan_admin: nextNote,
            ditinjau_oleh_profil_id: reviewerId,
            ditinjau_oleh_nama: session.name,
          })
          .eq("id", input.requestId);
        if (!error) {
          await refreshData();
          await writeAuditLog({
            action: "review",
            entityType: "leave_request",
            entityId: input.requestId,
            summary: `Mereview pengajuan izin dengan status ${input.status}.`,
            metadata: { adminNote: nextNote },
          });
          return {
            ok: true,
            message: "Review pengajuan izin berhasil disimpan.",
          };
        }

        if (!isMissingLeaveRequestsTable(error.message)) {
          return {
            ok: false,
            message: `Gagal simpan review izin: ${error.message}`,
          };
        }
      }

      const nextLeaveRequests = leaveRequests.map((item) =>
        item.id === input.requestId
          ? {
              ...item,
              status: input.status,
              adminNote: nextNote,
              reviewedBy: session.id,
              reviewedByName: session.name,
              updatedAt: new Date().toISOString(),
            }
          : item,
      );

      setLeaveRequests(nextLeaveRequests);
      await persistLeaveRequests(nextLeaveRequests);
      await writeAuditLog({
        action: "review",
        entityType: "leave_request",
        entityId: input.requestId,
        summary: `Mereview pengajuan izin dengan status ${input.status}.`,
        metadata: { adminNote: nextNote },
      });
      return {
        ok: true,
        message: "Review pengajuan izin berhasil disimpan.",
      };
    },
    [leaveRequests, persistLeaveRequests, refreshData, session, writeAuditLog],
  );

  const createAttendanceSession = useCallback(
    async (input: {
      courseName: string;
      className: string;
      startsAt: string;
      endsAt: string;
      notes?: string;
    }): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat membuat sesi absensi.",
        };
      }
      const actor = session;
      if (!actor) {
        return {
          ok: false,
          message: "Sesi pengguna tidak ditemukan.",
        };
      }

      const cleanCourse = input.courseName.trim().replace(/\s+/g, " ");
      const cleanClass = input.className.trim().toUpperCase();
      const cleanNotes = input.notes?.trim() || null;
      const startsAtDate = new Date(input.startsAt);
      const endsAtDate = new Date(input.endsAt);

      if (!cleanCourse || !cleanClass) {
        return {
          ok: false,
          message: "Mata kuliah dan kelas wajib diisi.",
        };
      }

      if (!canManageCourse(session, cleanCourse)) {
        return {
          ok: false,
          message:
            "Dosen hanya boleh membuat absensi untuk mata kuliah yang diampu.",
        };
      }

      if (
        Number.isNaN(startsAtDate.getTime()) ||
        Number.isNaN(endsAtDate.getTime()) ||
        endsAtDate.getTime() <= startsAtDate.getTime()
      ) {
        return {
          ok: false,
          message: "Waktu mulai dan selesai absensi tidak valid.",
        };
      }

      const hasCollision = attendanceSessions.some((item) => {
        if (item.status !== "active") return false;
        if (normalize(item.className) !== normalize(cleanClass)) return false;
        return (
          startsAtDate.getTime() < toTimestamp(item.endsAt) &&
          endsAtDate.getTime() > toTimestamp(item.startsAt)
        );
      });

      if (hasCollision) {
        return {
          ok: false,
          message: "Masih ada sesi absensi aktif yang bentrok untuk kelas ini.",
        };
      }

      const sessionCode = buildAttendanceCode();
      const qrPayload = JSON.stringify({
        code: sessionCode,
        courseName: cleanCourse,
        className: cleanClass,
        startsAt: startsAtDate.toISOString(),
      });
      const now = new Date().toISOString();
      const newSession: AttendanceSession = {
        id: `att-session-${Date.now()}`,
        code: sessionCode,
        qrPayload,
        courseName: cleanCourse,
        className: cleanClass,
        startsAt: startsAtDate.toISOString(),
        endsAt: endsAtDate.toISOString(),
        notes: cleanNotes,
        status: "active",
        createdAt: now,
        createdBy: actor.id,
        createdByName: actor.name,
      };

      if (supabase) {
        const dosenId = (await resolveProfileIdByNim(actor.nim)) ?? actor.id;
        const pengampuKelasId = await resolvePengampuKelasId({
          dosenProfilId: dosenId,
          courseName: cleanCourse,
          classCode: cleanClass,
        });
        if (!pengampuKelasId) {
          return { ok: false, message: "Pengampu kelas tidak ditemukan. Atur data pengampu dulu." };
        }
        const { error } = await supabase.from("sesi_absensi").insert({
          pengampu_kelas_id: pengampuKelasId,
          kode: sessionCode,
          mulai_pada: startsAtDate.toISOString(),
          selesai_pada: endsAtDate.toISOString(),
          catatan: cleanNotes,
          payload_qr: qrPayload,
          status: "active",
          dibuat_oleh_profil_id: (await resolveProfileIdByNim(actor.nim)) ?? actor.id,
          dibuat_oleh_nama: actor.name,
        });

        if (!error) {
          await refreshData();
          await writeAuditLog({
            action: "create",
            entityType: "attendance_session",
            entityId: sessionCode,
            summary: `Membuat sesi absensi ${cleanCourse} ${cleanClass}.`,
            metadata: {
              startsAt: startsAtDate.toISOString(),
              endsAt: endsAtDate.toISOString(),
            },
          });
          return {
            ok: true,
            message: "Sesi absensi berhasil dibuat.",
            sessionCode,
          };
        }
      }

      const nextAttendanceSessions = sortAttendanceSessions([
        newSession,
        ...attendanceSessions,
      ]);

      setAttendanceSessions(nextAttendanceSessions);
      await persistAttendanceSessions(nextAttendanceSessions);
      await writeAuditLog({
        action: "create",
        entityType: "attendance_session",
        entityId: sessionCode,
        summary: `Membuat sesi absensi ${cleanCourse} ${cleanClass}.`,
        metadata: {
          startsAt: startsAtDate.toISOString(),
          endsAt: endsAtDate.toISOString(),
        },
      });
      return {
        ok: true,
        message: "Sesi absensi berhasil dibuat.",
        sessionCode,
      };
    },
    [
      attendanceSessions,
      persistAttendanceSessions,
      refreshData,
      resolvePengampuKelasId,
      resolveProfileIdByNim,
      session,
      writeAuditLog,
    ],
  );

  const closeAttendanceSession = useCallback(
    async (sessionId: string): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat menutup sesi absensi.",
        };
      }

      const target = attendanceSessions.find((item) => item.id === sessionId);
      if (!target) {
        return { ok: false, message: "Sesi absensi tidak ditemukan." };
      }

      if (!canManageCourse(session, target.courseName)) {
        return {
          ok: false,
          message: "Sesi ini di luar mata kuliah yang kamu ampu.",
        };
      }

      if (target.status === "closed") {
        return { ok: true, message: "Sesi absensi sudah ditutup." };
      }

      const nextAttendanceSessions = sortAttendanceSessions(
        attendanceSessions.map((item) =>
          item.id === sessionId ? { ...item, status: "closed" } : item,
        ),
      );

      if (supabase && isUuid(sessionId)) {
        const { error } = await supabase
          .from("sesi_absensi")
          .update({ status: "closed" })
          .eq("id", sessionId);
        if (!error) {
          await refreshData();
          await writeAuditLog({
            action: "close",
            entityType: "attendance_session",
            entityId: sessionId,
            summary: `Menutup sesi absensi ${target.code}.`,
            metadata: {},
          });
          return { ok: true, message: "Sesi absensi berhasil ditutup." };
        }
      }

      setAttendanceSessions(nextAttendanceSessions);
      await persistAttendanceSessions(nextAttendanceSessions);
      await writeAuditLog({
        action: "close",
        entityType: "attendance_session",
        entityId: sessionId,
        summary: `Menutup sesi absensi ${target.code}.`,
        metadata: {},
      });
      return { ok: true, message: "Sesi absensi berhasil ditutup." };
    },
    [
      attendanceSessions,
      persistAttendanceSessions,
      refreshData,
      session,
      writeAuditLog,
    ],
  );

  const deleteAttendanceSession = useCallback(
    async (sessionId: string): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat menghapus sesi absensi.",
        };
      }

      const target = attendanceSessions.find((item) => item.id === sessionId);
      if (!target) {
        return { ok: false, message: "Sesi absensi tidak ditemukan." };
      }

      if (!canManageCourse(session, target.courseName)) {
        return {
          ok: false,
          message: "Sesi ini di luar mata kuliah yang kamu ampu.",
        };
      }

      const removedRecordsCount = attendanceRecords.filter(
        (item) => item.sessionId === sessionId,
      ).length;

      if (supabase && isUuid(sessionId)) {
        const { error: recordsError } = await supabase
          .from("catatan_absensi")
          .delete()
          .eq("sesi_id", sessionId);
        const { error: sessionError } = await supabase
          .from("sesi_absensi")
          .delete()
          .eq("id", sessionId);

        if (!sessionError) {
          await refreshData();
          await writeAuditLog({
            action: "delete",
            entityType: "attendance_session",
            entityId: sessionId,
            summary: `Menghapus sesi absensi ${target.code}.`,
            metadata: { removedRecordsCount },
          });
          return {
            ok: true,
            message: `Pertemuan berhasil dihapus (${removedRecordsCount} data absensi ikut terhapus).`,
          };
        }

        if (recordsError) {
          return {
            ok: false,
            message: `Gagal menghapus data absensi: ${recordsError.message}`,
          };
        }

        return {
          ok: false,
          message: `Gagal menghapus sesi absensi: ${sessionError.message}`,
        };
      }

      const nextAttendanceSessions = attendanceSessions.filter(
        (item) => item.id !== sessionId,
      );
      const nextAttendanceRecords = attendanceRecords.filter(
        (item) => item.sessionId !== sessionId,
      );

      setAttendanceSessions(nextAttendanceSessions);
      setAttendanceRecords(nextAttendanceRecords);
      await Promise.all([
        persistAttendanceSessions(nextAttendanceSessions),
        persistAttendanceRecords(nextAttendanceRecords),
      ]);
      await writeAuditLog({
        action: "delete",
        entityType: "attendance_session",
        entityId: sessionId,
        summary: `Menghapus sesi absensi ${target.code}.`,
        metadata: { removedRecordsCount },
      });
      return {
        ok: true,
        message: `Pertemuan berhasil dihapus (${removedRecordsCount} data absensi ikut terhapus).`,
      };
    },
    [
      attendanceRecords,
      attendanceSessions,
      persistAttendanceRecords,
      persistAttendanceSessions,
      refreshData,
      session,
      writeAuditLog,
    ],
  );

  const submitAttendance = useCallback(
    async (input: {
      sessionCode: string;
      method?: AttendanceMethod;
    }): Promise<LoginResult> => {
      if (!session || session.role !== "student") {
        return {
          ok: false,
          message: "Hanya mahasiswa yang dapat mengirim absensi.",
        };
      }

      const cleanCode = normalizeAttendanceCode(input.sessionCode);
      if (!cleanCode) {
        return { ok: false, message: "Kode absensi wajib diisi." };
      }

      const targetSession = attendanceSessions.find(
        (item) => normalizeAttendanceCode(item.code) === cleanCode,
      );

      if (!targetSession) {
        return { ok: false, message: "Kode absensi tidak ditemukan." };
      }

      if (targetSession.status !== "active") {
        return { ok: false, message: "Sesi absensi ini sudah ditutup." };
      }

      // Mahasiswa dapat absen ke kelas manapun sesuai instruksi (bebas kelas)

      const hasSubmitted = attendanceRecords.some(
        (item) =>
          item.sessionId === targetSession.id &&
          (item.studentId === session.id || item.studentNim === session.nim),
      );

      if (hasSubmitted) {
        return {
          ok: false,
          message: "Kamu sudah tercatat hadir pada sesi absensi ini.",
        };
      }

      const now = Date.now();
      const startsAt = toTimestamp(targetSession.startsAt);
      const endsAt = toTimestamp(targetSession.endsAt);

      if (now < startsAt - 30 * 60 * 1000) {
        return {
          ok: false,
          message: "Sesi absensi belum dibuka. Coba lagi saat jam kuliah mulai.",
        };
      }

      if (now > endsAt) {
        return {
          ok: false,
          message: "Sesi absensi sudah melewati batas waktu.",
        };
      }

      const status: AttendanceRecordStatus =
        now <= startsAt + 15 * 60 * 1000 ? "present" : "late";
      const newRecord: AttendanceRecord = {
        id: `att-record-${Date.now()}`,
        sessionId: targetSession.id,
        sessionCode: targetSession.code,
        studentId: session.id,
        studentName: session.name,
        studentNim: session.nim,
        className: session.className ?? "-",
        status,
        method: input.method ?? "manual",
        scannedAt: new Date(now).toISOString(),
      };

      if (supabase && isUuid(targetSession.id)) {
        let studentId = session.id;
        if (!isUuid(studentId)) {
          const resolvedId = await resolveProfileIdByNim(session.nim);
          if (!resolvedId) {
            return {
              ok: false,
              message:
                "Profil mahasiswa belum sinkron ke Supabase. Login ulang lalu coba lagi.",
            };
          }
          studentId = resolvedId;
        }

        const { error } = await supabase.from("catatan_absensi").insert({
          sesi_id: targetSession.id,
          kode_sesi: targetSession.code,
          mahasiswa_profil_id: studentId,
          nama_mahasiswa: session.name,
          nim_mahasiswa: session.nim,
          nama_kelas: session.className ?? "-",
          status,
          metode: input.method ?? "manual",
          dipindai_pada: new Date(now).toISOString(),
        });
        if (!error) {
          await refreshData();
          return {
            ok: true,
            message:
              status === "late"
                ? "Absensi berhasil dicatat sebagai terlambat."
                : "Absensi berhasil dicatat.",
          };
        }
      }

      const nextAttendanceRecords = sortAttendanceRecords([
        newRecord,
        ...attendanceRecords,
      ]);
      setAttendanceRecords(nextAttendanceRecords);
      await persistAttendanceRecords(nextAttendanceRecords);

      return {
        ok: true,
        message:
          status === "late"
            ? "Absensi berhasil dicatat sebagai terlambat."
            : "Absensi berhasil dicatat.",
      };
    },
    [
      attendanceRecords,
      attendanceSessions,
      persistAttendanceRecords,
      refreshData,
      resolveProfileIdByNim,
      session,
    ],
  );

  const markMaterialAsRead = useCallback(
    async (materialId: string): Promise<LoginResult> => {
      if (!session || session.role !== "student") {
        return {
          ok: false,
          message: "Hanya mahasiswa yang dapat menandai materi selesai.",
        };
      }

      const cleanMaterialId = materialId.trim();
      if (!cleanMaterialId) {
        return { ok: false, message: "ID materi tidak valid." };
      }

      const current = materialProgress[session.nim] ?? [];
      if (current.includes(cleanMaterialId)) {
        return { ok: true, message: "Materi ini sudah ditandai selesai." };
      }

      if (supabase && isUuid(cleanMaterialId)) {
        let studentId = session.id;
        if (!isUuid(studentId)) {
          const resolvedId = await resolveProfileIdByNim(session.nim);
          if (!resolvedId) {
            return {
              ok: false,
              message:
                "Profil mahasiswa belum sinkron ke Supabase. Login ulang lalu coba lagi.",
            };
          }
          studentId = resolvedId;
        }

        const { error } = await supabase.from("progres_materi").insert({
          materi_id: cleanMaterialId,
          mahasiswa_profil_id: studentId,
          nim_mahasiswa: session.nim,
        });

        if (!error) {
          await refreshData();
          return { ok: true, message: "Materi berhasil ditandai selesai." };
        }
      }

      const nextMaterialProgress: MaterialProgress = {
        ...materialProgress,
        [session.nim]: [...current, cleanMaterialId],
      };

      setMaterialProgress(nextMaterialProgress);
      await persistMaterialProgress(nextMaterialProgress);
      return { ok: true, message: "Materi berhasil ditandai selesai." };
    },
    [
      materialProgress,
      persistMaterialProgress,
      refreshData,
      resolveProfileIdByNim,
      session,
    ],
  );

  const addCourseMaterial = useCallback(
    async (input: {
      title: string;
      courseName: string;
      className: string;
      meetingLabel?: string;
      date: string;
      summary: string;
      topics: string[];
      assignment: string;
      readingMinutes: number;
      driveUrl?: string | null;
    }): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat menambah materi.",
        };
      }
      const actor = session;
      if (!actor) {
        return {
          ok: false,
          message: "Sesi pengguna tidak ditemukan.",
        };
      }

      const title = input.title.trim();
      const courseName = input.courseName.trim();
      const className = input.className.trim().toUpperCase();
      const meetingLabel = input.meetingLabel?.trim() || null;
      const summary = input.summary.trim();
      const assignment = input.assignment.trim();
      const topics = input.topics.map((item) => item.trim()).filter(Boolean);
      const readingMinutes = Math.max(1, input.readingMinutes);
      const driveUrl = input.driveUrl?.trim() || null;

      if (!title || !courseName || !className || !input.date.trim() || !summary) {
        return { ok: false, message: "Data materi wajib diisi lengkap." };
      }

      if (!canManageCourse(session, courseName)) {
        return {
          ok: false,
          message:
            "Dosen hanya boleh menambah materi untuk mata kuliah yang diampu.",
        };
      }

      if (supabase) {
        const createdBy = (await resolveProfileIdByNim(actor.nim)) ?? actor.id;
        const pengampuKelasId = await resolvePengampuKelasId({
          dosenProfilId: createdBy,
          courseName,
          classCode: className,
        });
        if (!pengampuKelasId) {
          return { ok: false, message: "Pengampu kelas untuk materi ini belum diset." };
        }
        const { data, error } = await supabase
          .from("materi_kuliah")
          .insert({
            pengampu_kelas_id: pengampuKelasId,
            judul: title,
            label_pertemuan: meetingLabel,
            tanggal_label: input.date.trim(),
            ringkasan: summary,
            topik: topics,
            tugas: assignment,
            estimasi_baca_menit: readingMinutes,
            url_drive: driveUrl,
            aktif: true,
            dibuat_oleh_profil_id: createdBy,
            dibuat_oleh_nama: actor.name,
          })
          .select("id")
          .single();
        if (!error && data?.id) {
          const backup = await generateMaterialPdfBackup({
            materialId: data.id as string,
            title,
            courseName,
            meetingLabel,
            date: input.date.trim(),
            summary,
            topics,
            assignment,
            readingMinutes,
            driveUrl,
            createdByName: actor.name,
          });

          await supabase
            .from("materi_kuliah")
            .update({
              url_pdf: backup.pdfUrl,
              path_pdf_storage: backup.pdfStoragePath,
            })
            .eq("id", data.id);

          await refreshData();
          await writeAuditLog({
            action: "create",
            entityType: "material",
            entityId: data.id as string,
            summary: `Menambahkan materi ${title}.`,
            metadata: { courseName, meetingLabel, pdfUrl: backup.pdfUrl },
          });
          return { ok: true, message: "Materi berhasil ditambahkan." };
        }
        return { ok: false, message: error?.message ?? "Operasi gagal." };
      }

      const now = new Date().toISOString();
      const newMaterial: CourseMaterial = {
        id: `material-${Date.now()}`,
        title,
        courseName,
        meetingLabel,
        date: input.date.trim(),
        summary,
        topics,
        assignment,
        readingMinutes,
        driveUrl,
        pdfUrl: null,
        pdfStoragePath: null,
        isActive: true,
        createdBy: actor.id,
        createdByName: actor.name,
        createdAt: now,
        updatedAt: now,
      };
      const nextMaterials = [...materials, newMaterial];
      setMaterials(nextMaterials);
      await persistMaterials(nextMaterials);
      await writeAuditLog({
        action: "create",
        entityType: "material",
        entityId: newMaterial.id,
        summary: `Menambahkan materi ${title}.`,
        metadata: { courseName, meetingLabel },
      });
      return { ok: true, message: "Materi berhasil ditambahkan." };
    },
    [
      generateMaterialPdfBackup,
      materials,
      persistMaterials,
      refreshData,
      resolvePengampuKelasId,
      resolveProfileIdByNim,
      session,
      writeAuditLog,
    ],
  );

  const updateCourseMaterial = useCallback(
    async (input: {
      materialId: string;
      title: string;
      courseName: string;
      className: string;
      meetingLabel?: string;
      date: string;
      summary: string;
      topics: string[];
      assignment: string;
      readingMinutes: number;
      driveUrl?: string | null;
    }): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat mengubah materi.",
        };
      }
      const actor = session!;

      const title = input.title.trim();
      const courseName = input.courseName.trim();
      const className = input.className.trim().toUpperCase();
      const meetingLabel = input.meetingLabel?.trim() || null;
      const summary = input.summary.trim();
      const assignment = input.assignment.trim();
      const topics = input.topics.map((item) => item.trim()).filter(Boolean);
      const readingMinutes = Math.max(1, input.readingMinutes);
      const driveUrl = input.driveUrl?.trim() || null;

      if (!title || !courseName || !className || !input.date.trim() || !summary) {
        return { ok: false, message: "Data materi wajib diisi lengkap." };
      }

      const existing = materials.find((item) => item.id === input.materialId);
      if (!existing) {
        return { ok: false, message: "Materi tidak ditemukan." };
      }

      if (!canManageCourse(session, existing.courseName)) {
        return {
          ok: false,
          message: "Materi ini di luar mata kuliah yang kamu ampu.",
        };
      }

      if (!canManageCourse(session, courseName)) {
        return {
          ok: false,
          message:
            "Dosen hanya boleh memindahkan materi ke mata kuliah yang diampu.",
        };
      }

      if (supabase && isUuid(input.materialId)) {
        const dosenId = (await resolveProfileIdByNim(actor.nim)) ?? actor.id;
        const pengampuKelasId = await resolvePengampuKelasId({
          dosenProfilId: dosenId,
          courseName,
          classCode: className,
        });
        if (!pengampuKelasId) {
          return { ok: false, message: "Pengampu kelas untuk materi ini belum diset." };
        }
        const backup = await generateMaterialPdfBackup({
          materialId: input.materialId,
          title,
          courseName,
          meetingLabel,
          date: input.date.trim(),
          summary,
          topics,
          assignment,
          readingMinutes,
          driveUrl,
          createdByName: existing.createdByName,
        });

        const { error } = await supabase
          .from("materi_kuliah")
          .update({
            pengampu_kelas_id: pengampuKelasId,
            judul: title,
            label_pertemuan: meetingLabel,
            tanggal_label: input.date.trim(),
            ringkasan: summary,
            topik: topics,
            tugas: assignment,
            estimasi_baca_menit: readingMinutes,
            url_drive: driveUrl,
            url_pdf: backup.pdfUrl,
            path_pdf_storage: backup.pdfStoragePath,
          })
          .eq("id", input.materialId);
        if (!error) {
          if (existing.pdfStoragePath && existing.pdfStoragePath !== backup.pdfStoragePath) {
            await removeMaterialPdfBackup(existing.pdfStoragePath);
          }
          await refreshData();
          await writeAuditLog({
            action: "update",
            entityType: "material",
            entityId: input.materialId,
            summary: `Memperbarui materi ${title}.`,
            metadata: { courseName, meetingLabel, pdfUrl: backup.pdfUrl },
          });
          return { ok: true, message: "Materi berhasil diperbarui." };
        }
        return { ok: false, message: error?.message ?? "Operasi gagal." };
      }

      const nextMaterials = materials.map((item) =>
        item.id === input.materialId
          ? {
              ...item,
              title,
              courseName,
              meetingLabel,
              date: input.date.trim(),
              summary,
              topics,
              assignment,
              readingMinutes,
              driveUrl,
              pdfUrl: item.pdfUrl,
              pdfStoragePath: item.pdfStoragePath,
              updatedAt: new Date().toISOString(),
            }
          : item,
      );
      setMaterials(nextMaterials);
      await persistMaterials(nextMaterials);
      await writeAuditLog({
        action: "update",
        entityType: "material",
        entityId: input.materialId,
        summary: `Memperbarui materi ${title}.`,
        metadata: { courseName, meetingLabel },
      });
      return { ok: true, message: "Materi berhasil diperbarui." };
    },
    [
      generateMaterialPdfBackup,
      materials,
      persistMaterials,
      refreshData,
      removeMaterialPdfBackup,
      resolvePengampuKelasId,
      resolveProfileIdByNim,
      session,
      writeAuditLog,
    ],
  );

  const deleteCourseMaterial = useCallback(
    async (materialId: string): Promise<LoginResult> => {
      if (!canManageTeachingOperations(session)) {
        return {
          ok: false,
          message: "Hanya dosen yang dapat menghapus materi.",
        };
      }

      const target = materials.find((item) => item.id === materialId);
      if (!target) {
        return { ok: false, message: "Materi tidak ditemukan." };
      }

      if (!canManageCourse(session, target.courseName)) {
        return {
          ok: false,
          message: "Materi ini di luar mata kuliah yang kamu ampu.",
        };
      }

      if (supabase && isUuid(materialId)) {
        await removeMaterialPdfBackup(target.pdfStoragePath);
        const { error } = await supabase
          .from("materi_kuliah")
          .delete()
          .eq("id", materialId);
        if (!error) {
          await refreshData();
          await writeAuditLog({
            action: "delete",
            entityType: "material",
            entityId: materialId,
            summary: "Menghapus materi kuliah.",
            metadata: {},
          });
          return { ok: true, message: "Materi berhasil dihapus." };
        }
        return { ok: false, message: error?.message ?? "Operasi gagal." };
      }

      const nextMaterials = materials.filter((item) => item.id !== materialId);
      setMaterials(nextMaterials);
      await persistMaterials(nextMaterials);
      await writeAuditLog({
        action: "delete",
        entityType: "material",
        entityId: materialId,
        summary: "Menghapus materi kuliah.",
        metadata: {},
      });
      return { ok: true, message: "Materi berhasil dihapus." };
    },
    [
      materials,
      persistMaterials,
      refreshData,
      removeMaterialPdfBackup,
      session,
      writeAuditLog,
    ],
  );

  const isAuthenticated = !!session;
  const isBiometricEnabled =
    session && biometricPrefs[sessionKey(session)]
      ? biometricPrefs[sessionKey(session)]
      : false;
  const readMaterialIds = session?.role === "student"
    ? materialProgress[session.nim] ?? []
    : [];
  const lecturerCourseSet = useMemo(
    () =>
      new Set(
        (session?.role === "lecturer" ? session.teachingCourses : []).map((item) =>
          normalizeCourseName(item),
        ),
      ),
    [session],
  );
  const isLecturerSession = session?.role === "lecturer";
  const taskCourseByTitle = useMemo(() => {
    const next = new Map<string, string>();
    tasks.forEach((item) => {
      next.set(normalizeTaskTitle(item.title), item.courseName);
    });
    return next;
  }, [tasks]);
  const visibleTasks = useMemo(() => {
    if (!isLecturerSession) {
      return tasks.filter((item) => item.isActive);
    }
    return tasks.filter(
      (item) =>
        item.isActive &&
        lecturerCourseSet.has(normalizeCourseName(item.courseName)),
    );
  }, [isLecturerSession, lecturerCourseSet, tasks]);
  const visibleMaterials = useMemo(() => {
    if (!isLecturerSession) return materials.filter((item) => item.isActive);
    return materials.filter(
      (item) =>
        item.isActive &&
        lecturerCourseSet.has(normalizeCourseName(item.courseName)),
    );
  }, [isLecturerSession, lecturerCourseSet, materials]);
  const visibleAttendanceSessions = useMemo(() => {
    if (!isLecturerSession) return attendanceSessions;
    return attendanceSessions.filter((item) =>
      lecturerCourseSet.has(normalizeCourseName(item.courseName)),
    );
  }, [attendanceSessions, isLecturerSession, lecturerCourseSet]);
  const visibleAttendanceSessionIds = useMemo(
    () => new Set(visibleAttendanceSessions.map((item) => item.id)),
    [visibleAttendanceSessions],
  );
  const visibleAttendanceRecords = useMemo(() => {
    if (!isLecturerSession) return attendanceRecords;
    return attendanceRecords.filter((item) =>
      visibleAttendanceSessionIds.has(item.sessionId),
    );
  }, [attendanceRecords, isLecturerSession, visibleAttendanceSessionIds]);
  const visibleSubmissions = useMemo(() => {
    if (!isLecturerSession) return submissions;
    return submissions.filter((item) => {
      const courseName = taskCourseByTitle.get(normalizeTaskTitle(item.taskTitle));
      if (!courseName) return false;
      return lecturerCourseSet.has(normalizeCourseName(courseName));
    });
  }, [isLecturerSession, lecturerCourseSet, submissions, taskCourseByTitle]);
  const visibleLeaveRequests = useMemo(
    () =>
      session?.role === "lecturer"
        ? leaveRequests.filter((item) =>
            item.targetLecturerId
              ? item.targetLecturerId === session.id ||
                item.targetLecturerName === session.name
              : true,
          )
        : [],
    [leaveRequests, session?.id, session?.name, session?.role],
  );
  const visibleAuditLogs = useMemo(() => {
    if (!session) return [];
    if (session.role === "admin") return auditLogs;
    if (session.role === "lecturer") {
      return auditLogs.filter(
        (item) => item.adminId === session.id || item.adminName === session.name,
      );
    }
    return [];
  }, [auditLogs, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isHydrated,
      isSyncingData,
      isSupabaseEnabled: hasSupabaseConfig,
      session,
      pendingBiometricSession,
      students,
      admins,
      lecturers,
      submissions: visibleSubmissions,
      tasks: visibleTasks,
      leaveRequests: visibleLeaveRequests,
      attendanceSessions: visibleAttendanceSessions,
      attendanceRecords: visibleAttendanceRecords,
      materials: visibleMaterials,
      auditLogs: visibleAuditLogs,
      readMaterialIds,
      isAuthenticated,
      isBiometricEnabled,
      loginWithNameNim,
      loginWithEmailPassword,
      requestPasswordReset,
      unlockWithBiometric,
      setBiometricEnabled,
      logout,
      refreshData,
      addStudent,
      removeStudent,
      addLecturer,
      removeLecturer,
      addCourseTask,
      updateCourseTask,
      deleteCourseTask,
      submitTask,
      submitLeaveRequest,
      reviewSubmission,
      reviewLeaveRequest,
      createAttendanceSession,
      closeAttendanceSession,
      deleteAttendanceSession,
      submitAttendance,
      markMaterialAsRead,
      addCourseMaterial,
      updateCourseMaterial,
      deleteCourseMaterial,
    }),
    [
      addCourseMaterial,
      addStudent,
      addCourseTask,
      addLecturer,
      admins,
      lecturers,
      visibleAuditLogs,
      visibleAttendanceRecords,
      visibleAttendanceSessions,
      deleteCourseTask,
      deleteCourseMaterial,
      isAuthenticated,
      isBiometricEnabled,
      isHydrated,
      isSyncingData,
      visibleLeaveRequests,
      loginWithEmailPassword,
      loginWithNameNim,
      logout,
      markMaterialAsRead,
      visibleMaterials,
      pendingBiometricSession,
      requestPasswordReset,
      readMaterialIds,
      refreshData,
      removeStudent,
      removeLecturer,
      reviewLeaveRequest,
      reviewSubmission,
      session,
      setBiometricEnabled,
      createAttendanceSession,
      closeAttendanceSession,
      deleteAttendanceSession,
      submitLeaveRequest,
      submitAttendance,
      students,
      submitTask,
      visibleSubmissions,
      visibleTasks,
      unlockWithBiometric,
      updateCourseMaterial,
      updateCourseTask,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
















