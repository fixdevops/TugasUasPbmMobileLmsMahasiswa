import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS, FONTS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import {
    type AttendanceRecord,
    type AttendanceSession,
    type CourseTask,
    type StudentAccount,
    type TaskSubmission,
    useAuth,
} from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useRouter } from "expo-router";
import React, { useMemo, useState, useEffect } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

const toCsv = (rows: string[][]) =>
  rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(","),
    )
    .join("\n");

const normalize = (value: string) => value.trim().toLowerCase();

const toTimestamp = (value: string) => new Date(value).getTime();

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatDayDate = (value: string) =>
  new Date(value).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const buildSubmissionKey = (taskTitle: string, studentNim: string) =>
  `${normalize(taskTitle)}::${studentNim.trim()}`;

const slugify = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = "";
  bytes.forEach((byte) => binary += String.fromCharCode(byte));
  if (typeof globalThis.btoa === "function") return globalThis.btoa(binary);
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  let index = 0;
  while (index < binary.length) {
    const byte1 = binary.charCodeAt(index++) & 0xff;
    const byte2 = index < binary.length ? binary.charCodeAt(index++) & 0xff : NaN;
    const byte3 = index < binary.length ? binary.charCodeAt(index++) & 0xff : NaN;
    const enc1 = byte1 >> 2;
    const enc2 = ((byte1 & 3) << 4) | (Number.isNaN(byte2) ? 0 : (byte2 >> 4));
    const enc3 = Number.isNaN(byte2) ? 64 : (((byte2 & 15) << 2) | (Number.isNaN(byte3) ? 0 : (byte3 >> 6)));
    const enc4 = Number.isNaN(byte3) ? 64 : (byte3 & 63);
    output += chars.charAt(enc1) + chars.charAt(enc2) + (enc3 === 64 ? "=" : chars.charAt(enc3)) + (enc4 === 64 ? "=" : chars.charAt(enc4));
  }
  return output;
};

type AttendanceSessionReport = {
  session: AttendanceSession;
  meetingNumber: number;
  meetingLabel: string;
  meetingDateLabel: string;
  totalStudents: number;
  records: AttendanceRecord[];
  presentCount: number;
  lateCount: number;
  absentStudents: StudentAccount[];
};

type TaskReport = {
  task: CourseTask;
  totalStudents: number;
  submittedEntries: {
    student: StudentAccount;
    submission: TaskSubmission;
  }[];
  pendingStudents: StudentAccount[];
};

export default function DosenReportsScreen() {
  const {
    isHydrated,
    session,
    students,
    submissions,
    tasks,
    attendanceRecords,
    attendanceSessions,
    deleteAttendanceSession,
  } = useAuth();
  
  const router = useRouter();

  const [expandedAttendanceMeetingId, setExpandedAttendanceMeetingId] = useState<string | null>(null);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [deletingMeetingId, setDeletingMeetingId] = useState<string | null>(null);

  // Filter for this lecturer
  const myCourses = useMemo(() => session?.teachingCourses || [], [session]);

  const mySessions = useMemo(() => {
    return attendanceSessions.filter(s => 
      myCourses.some(mc => normalize(mc) === normalize(s.courseName))
    ).sort((a,b) => toTimestamp(a.startsAt) - toTimestamp(b.startsAt));
  }, [attendanceSessions, myCourses]);

  const myTasks = useMemo(() => {
    return tasks.filter(t => 
      myCourses.some(mc => normalize(mc) === normalize(t.courseName))
    ).sort((a,b) => toTimestamp(a.dueAt) - toTimestamp(b.dueAt));
  }, [tasks, myCourses]);

  const mySubmissions = useMemo(() => {
    return submissions.filter(s => 
      myTasks.some(t => normalize(t.title) === normalize(s.taskTitle))
    );
  }, [submissions, myTasks]);

  // Redirection is handled by _layout.tsx.
  if (!isHydrated || !session || session.role !== "lecturer") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const attendanceReports = useMemo<AttendanceSessionReport[]>(() => {
    const runningOrderMap = new Map<string, number>();
    
    return mySessions.map((session) => {
        const key = `${normalize(session.courseName)}::${normalize(session.className)}`;
        const meetingNumber = (runningOrderMap.get(key) ?? 0) + 1;
        runningOrderMap.set(key, meetingNumber);

        const roster = students.filter(s => normalize(s.className) === normalize(session.className));
        const records = attendanceRecords.filter(r => r.sessionId === session.id);
        const attendedNims = new Set(records.map(r => r.studentNim));
        const absentStudents = roster.filter(s => !attendedNims.has(s.nim));

        return {
          session,
          meetingNumber,
          meetingLabel: `Pertemuan ${meetingNumber}`,
          meetingDateLabel: formatDayDate(session.startsAt),
          totalStudents: roster.length,
          records,
          presentCount: records.filter(r => r.status === "present").length,
          lateCount: records.filter(r => r.status === "late").length,
          absentStudents,
        };
    });
  }, [mySessions, students, attendanceRecords]);

  const taskReports = useMemo<TaskReport[]>(() => {
    return myTasks.map(task => {
        const taskSubs = mySubmissions.filter(s => normalize(s.taskTitle) === normalize(task.title));
        const submittedNims = new Set(taskSubs.map(s => s.studentNim));
        
        // Find students who should have submitted (based on course sessions)
        const relevantClasses = new Set(mySessions.filter(s => normalize(s.courseName) === normalize(task.courseName)).map(s => normalize(s.className)));
        const targetStudents = students.filter(s => relevantClasses.has(normalize(s.className)));
        
        const submittedEntries = taskSubs.map(sub => {
            const student = students.find(s => s.nim === sub.studentNim);
            return student ? { student, submission: sub } : null;
        }).filter((e): e is {student: StudentAccount, submission: TaskSubmission} => e !== null);

        const pendingStudents = targetStudents.filter(s => !submittedNims.has(s.nim));

        return {
          task,
          totalStudents: targetStudents.length,
          submittedEntries,
          pendingStudents
        };
    });
  }, [myTasks, mySubmissions, mySessions, students]);

  const downloadFile = async (fileName: string, content: string | Uint8Array, mimeType: string) => {
    if (Platform.OS === "web") {
      const blob = new Blob([content as any], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }
    const uri = `${FileSystem.cacheDirectory}${fileName}`;
    if (typeof content === "string") {
      await FileSystem.writeAsStringAsync(uri, content, { encoding: FileSystem.EncodingType.UTF8 });
    } else {
      await FileSystem.writeAsStringAsync(uri, bytesToBase64(content), { encoding: FileSystem.EncodingType.Base64 });
    }
    await Sharing.shareAsync(uri, { mimeType, dialogTitle: fileName });
  };

  const exportAllCsv = async () => {
    const rows = [["Tipe", "Matkul", "Kelas", "Judul", "Mahasiswa", "NIM", "Status", "Waktu"]];
    
    attendanceReports.forEach(rep => {
      rep.records.forEach(rec => {
        rows.push(["Presensi", rep.session.courseName, rep.session.className, rep.meetingLabel, rec.studentName, rec.studentNim, rec.status, rec.scannedAt]);
      });
      rep.absentStudents.forEach(abs => {
        rows.push(["Presensi", rep.session.courseName, rep.session.className, rep.meetingLabel, abs.name, abs.nim, "Alpha", "-"]);
      });
    });

    taskReports.forEach(rep => {
      rep.submittedEntries.forEach(ent => {
        rows.push(["Tugas", rep.task.courseName, "-", rep.task.title, ent.student.name, ent.student.nim, ent.submission.status, ent.submission.submittedAt]);
      });
      rep.pendingStudents.forEach(pen => {
        rows.push(["Tugas", rep.task.courseName, "-", rep.task.title, pen.name, pen.nim, "Belum Kumpul", "-"]);
      });
    });

    await downloadFile(`Laporan_Dosen_${session?.name || "User"}.csv`, toCsv(rows), "text/csv");
  };

  if (!isHydrated || !session || session.role !== "lecturer") {
    return <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}><ActivityIndicator color={COLORS.primary}/></View>;
  }

  return (
    <AdminShell
      eyebrow="LAPORAN DOSEN"
      title="Rekap Pengajaran"
      subtitle="Analisis data kehadiran dan pengumpulan tugas untuk seluruh mata kuliah Anda."
      metrics={[
        { label: "Sesi Mengajar", value: `${mySessions.length} sesi` },
        { label: "Total Tugas", value: `${myTasks.length} item` },
      ]}
    >
        <TouchableOpacity style={styles.exportBtn} onPress={exportAllCsv}>
            <Ionicons name="download-outline" size={18} color="#FFF" />
            <ThemedText style={styles.exportText}>Export Semua ke CSV</ThemedText>
        </TouchableOpacity>

        <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Monitoring Presensi</ThemedText>
            {attendanceReports.length === 0 ? (
                <ThemedText style={styles.emptyText}>Belum ada data presensi.</ThemedText>
            ) : (
                attendanceReports.map(rep => (
                    <View key={rep.session.id} style={styles.card}>
                        <TouchableOpacity 
                            style={styles.cardHeader} 
                            onPress={() => setExpandedAttendanceMeetingId(expandedAttendanceMeetingId === rep.session.id ? null : rep.session.id)}
                        >
                            <View style={{flex: 1}}>
                                <ThemedText style={styles.itemTitle}>{rep.meetingLabel} - {rep.session.courseName}</ThemedText>
                                <ThemedText style={styles.itemMeta}>{rep.session.className} • {rep.meetingDateLabel}</ThemedText>
                            </View>
                            <Ionicons name={expandedAttendanceMeetingId === rep.session.id ? "chevron-up" : "chevron-down"} size={18} color={COLORS.textGray} />
                        </TouchableOpacity>

                        {expandedAttendanceMeetingId === rep.session.id && (
                            <View style={styles.cardBody}>
                                <View style={styles.statRow}>
                                    <ThemedText style={styles.bodyText}>Hadir: {rep.presentCount}</ThemedText>
                                    <ThemedText style={styles.bodyText}>Terlambat: {rep.lateCount}</ThemedText>
                                    <ThemedText style={styles.bodyText}>Alpha: {rep.absentStudents.length}</ThemedText>
                                </View>
                                {rep.records.map(rec => (
                                    <View key={rec.id} style={styles.row}>
                                        <ThemedText style={styles.rowName}>{rec.studentName}</ThemedText>
                                        <ThemedText style={[styles.rowStatus, { color: rec.status === 'late' ? COLORS.warning : COLORS.success }]}>{rec.status}</ThemedText>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>
                ))
            )}
        </View>

        <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Monitoring Tugas</ThemedText>
            {taskReports.length === 0 ? (
                <ThemedText style={styles.emptyText}>Belum ada data tugas.</ThemedText>
            ) : (
                taskReports.map(rep => (
                    <View key={rep.task.id} style={styles.card}>
                        <TouchableOpacity 
                            style={styles.cardHeader} 
                            onPress={() => setExpandedTaskId(expandedTaskId === rep.task.id ? null : rep.task.id)}
                        >
                            <View style={{flex: 1}}>
                                <ThemedText style={styles.itemTitle}>{rep.task.title}</ThemedText>
                                <ThemedText style={styles.itemMeta}>{rep.task.courseName} • Deadline: {formatDateTime(rep.task.dueAt)}</ThemedText>
                            </View>
                            <Ionicons name={expandedTaskId === rep.task.id ? "chevron-up" : "chevron-down"} size={18} color={COLORS.textGray} />
                        </TouchableOpacity>

                        {expandedTaskId === rep.task.id && (
                            <View style={styles.cardBody}>
                                <ThemedText style={styles.bodyText}>Sudah Kumpul: {rep.submittedEntries.length} / {rep.totalStudents}</ThemedText>
                                {rep.submittedEntries.map(ent => (
                                    <View key={ent.submission.id} style={styles.row}>
                                        <ThemedText style={styles.rowName}>{ent.student.name}</ThemedText>
                                        <ThemedText style={styles.rowStatus}>{ent.submission.status}</ThemedText>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>
                ))
            )}
        </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textDark, marginLeft: 4 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden', ...CARD_SHADOW },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  cardBody: { padding: 16, backgroundColor: COLORS.surfaceAlt, borderTopWidth: 1, borderTopColor: COLORS.border },
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textDark },
  itemMeta: { fontSize: 12, color: COLORS.textGray, marginTop: 4 },
  bodyText: { fontSize: 13, fontWeight: '600', color: COLORS.textDark },
  statRow: { flexDirection: 'row', gap: 15, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowName: { fontSize: 12, color: COLORS.textDark },
  rowStatus: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  exportBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingVertical: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 16 },
  exportText: { color: '#FFF', fontWeight: '700' },
  emptyText: { color: COLORS.textGray, fontSize: 13, textAlign: 'center', padding: 10 },
});
