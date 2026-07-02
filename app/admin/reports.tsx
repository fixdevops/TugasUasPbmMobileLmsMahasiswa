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
import React, { useMemo, useState } from "react";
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

const normalize = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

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
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  if (typeof globalThis.btoa === "function") {
    return globalThis.btoa(binary);
  }

  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  let index = 0;

  while (index < binary.length) {
    const byte1 = binary.charCodeAt(index++) & 0xff;
    const byte2 = index < binary.length ? binary.charCodeAt(index++) & 0xff : NaN;
    const byte3 = index < binary.length ? binary.charCodeAt(index++) & 0xff : NaN;

    const enc1 = byte1 >> 2;
    const enc2 = ((byte1 & 3) << 4) | ((byte2 as number) >> 4);
    const enc3 = Number.isNaN(byte2)
      ? 64
      : (((byte2 as number) & 15) << 2) | ((byte3 as number) >> 6);
    const enc4 = Number.isNaN(byte3) ? 64 : ((byte3 as number) & 63);

    output += chars.charAt(enc1);
    output += chars.charAt(enc2);
    output += enc3 === 64 ? "=" : chars.charAt(enc3);
    output += enc4 === 64 ? "=" : chars.charAt(enc4);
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

type StudentReportSummary = {
  id: string;
  name: string;
  nim: string;
  className: string;
  totalMeetings: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  totalTasks: number;
  submittedTaskCount: number;
  pendingTaskCount: number;
};

export default function AdminReportsScreen() {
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

  // ── All hooks must be declared before any conditional return (Rules of Hooks) ──
  const [selectedMeetingId, setSelectedMeetingId] = useState("all");
  const [expandedAttendanceMeetingId, setExpandedAttendanceMeetingId] = useState<
    string | null
  >(null);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [deletingMeetingId, setDeletingMeetingId] = useState<string | null>(null);
  const [meetingKeyword, setMeetingKeyword] = useState("");

  const attendanceSessionsWithMeetingMeta = useMemo(
    () => {
      const runningOrderMap = new Map<string, number>();

      return attendanceSessions
        .slice()
        .sort((a, b) => toTimestamp(a.startsAt) - toTimestamp(b.startsAt))
        .map((session) => {
          const key = `${normalize(session.courseName)}::${normalize(session.className)}`;
          const meetingNumber = (runningOrderMap.get(key) ?? 0) + 1;
          runningOrderMap.set(key, meetingNumber);

          return {
            session,
            meetingNumber,
            meetingLabel: `Pertemuan ${meetingNumber}`,
            meetingDateLabel: formatDayDate(session.startsAt),
          };
        });
    },
    [attendanceSessions],
  );

  const attendanceReports = useMemo<AttendanceSessionReport[]>(
    () => {
      const activeMeetingId =
        selectedMeetingId !== "all" &&
        attendanceSessionsWithMeetingMeta.some(
          ({ session }) => session.id === selectedMeetingId,
        )
          ? selectedMeetingId
          : "all";

      return attendanceSessionsWithMeetingMeta
        .filter(({ session }) => {
          if (activeMeetingId === "all") return true;
          return session.id === activeMeetingId;
        })
        .map(({ session, meetingNumber, meetingLabel, meetingDateLabel }) => {
        const roster = students.filter(
          (student) =>
            normalize(student.className) === normalize(session.className),
        );
        const records = attendanceRecords
          .filter((record) => record.sessionId === session.id)
          .sort((a, b) => toTimestamp(a.scannedAt) - toTimestamp(b.scannedAt));
        const attendedNims = new Set(records.map((record) => record.studentNim));
        const absentStudents = roster.filter(
          (student) => !attendedNims.has(student.nim),
        );

        return {
          session,
          meetingNumber,
          meetingLabel,
          meetingDateLabel,
          totalStudents: roster.length,
          records,
          presentCount: records.filter((record) => record.status === "present").length,
          lateCount: records.filter((record) => record.status === "late").length,
          absentStudents,
        };
      });
    },
    [
      attendanceRecords,
      attendanceSessionsWithMeetingMeta,
      selectedMeetingId,
      students,
    ],
  );

  const availableMeetingOptions = useMemo(
    () =>
      attendanceSessionsWithMeetingMeta
        .slice()
        .sort((a, b) => toTimestamp(b.session.startsAt) - toTimestamp(a.session.startsAt)),
    [attendanceSessionsWithMeetingMeta],
  );

  const activeMeetingSelection = useMemo(
    () =>
      selectedMeetingId !== "all"
        ? availableMeetingOptions.find(
            ({ session }) => session.id === selectedMeetingId,
          ) ?? null
        : null,
    [availableMeetingOptions, selectedMeetingId],
  );

  const filteredMeetingOptions = useMemo(() => {
    const keyword = meetingKeyword.trim().toLowerCase();
    if (!keyword) return availableMeetingOptions;

    return availableMeetingOptions.filter((item) => {
      const haystack = [
        item.meetingLabel,
        item.session.courseName,
        item.session.className,
        item.meetingDateLabel,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(keyword);
    });
  }, [availableMeetingOptions, meetingKeyword]);

  const exportFileBaseName = useMemo(() => {
    if (activeMeetingSelection) {
      const meetingPart = slugify(activeMeetingSelection.meetingLabel);
      const coursePart = slugify(activeMeetingSelection.session.courseName);
      return `${meetingPart}-${coursePart}` || "laporan-pertemuan";
    }

    return "laporan-semua-pertemuan";
  }, [activeMeetingSelection]);

  const latestSubmissionMap = useMemo(() => {
    const entries = submissions
      .slice()
      .sort(
        (a, b) =>
          toTimestamp(b.updatedAt || b.submittedAt) -
          toTimestamp(a.updatedAt || a.submittedAt),
      );

    const nextMap = new Map<string, TaskSubmission>();
    entries.forEach((submission) => {
      const key = buildSubmissionKey(submission.taskTitle, submission.studentNim);
      if (!nextMap.has(key)) {
        nextMap.set(key, submission);
      }
    });
    return nextMap;
  }, [submissions]);

  const filteredTasks = useMemo(
    () => {
      const sortedTasks = tasks
        .slice()
        .sort((a, b) => toTimestamp(a.dueAt) - toTimestamp(b.dueAt));

      if (!activeMeetingSelection) {
        return sortedTasks;
      }

      const meetingPattern = new RegExp(
        `\\bpertemuan\\s*${activeMeetingSelection.meetingNumber}\\b`,
        "i",
      );

      return sortedTasks.filter((task) => meetingPattern.test(task.title));
    },
    [activeMeetingSelection, tasks],
  );

  const taskReports = useMemo<TaskReport[]>(
    () =>
      filteredTasks.map((task) => {
        const submittedEntries = students
          .map((student) => {
            const submission = latestSubmissionMap.get(
              buildSubmissionKey(task.title, student.nim),
            );
            if (!submission) return null;
            return { student, submission };
          })
          .filter(
            (
              item,
            ): item is { student: StudentAccount; submission: TaskSubmission } =>
              item !== null,
          );

        const submittedNims = new Set(
          submittedEntries.map((entry) => entry.student.nim),
        );
        const pendingStudents = students.filter(
          (student) => !submittedNims.has(student.nim),
        );

        return {
          task,
          totalStudents: students.length,
          submittedEntries,
          pendingStudents,
        };
      }),
    [filteredTasks, latestSubmissionMap, students],
  );

  const attendanceSummary = useMemo(
    () => ({
      totalSessions: attendanceReports.length,
      totalPresent: attendanceReports.reduce(
        (sum, report) => sum + report.presentCount,
        0,
      ),
      totalLate: attendanceReports.reduce(
        (sum, report) => sum + report.lateCount,
        0,
      ),
      totalAbsent: attendanceReports.reduce(
        (sum, report) => sum + report.absentStudents.length,
        0,
      ),
    }),
    [attendanceReports],
  );

  const taskSummary = useMemo(
    () => ({
      totalTasks: taskReports.length,
      totalSubmitted: taskReports.reduce(
        (sum, report) => sum + report.submittedEntries.length,
        0,
      ),
      totalPending: taskReports.reduce(
        (sum, report) => sum + report.pendingStudents.length,
        0,
      ),
    }),
    [taskReports],
  );

  const studentSummaries = useMemo<StudentReportSummary[]>(() => {
    const sessionsForScope = attendanceReports.map((item) => item.session);
    const totalTasks = filteredTasks.length;
    const scopedStudents = activeMeetingSelection
      ? students.filter(
          (student) =>
            normalize(student.className) ===
            normalize(activeMeetingSelection.session.className),
        )
      : students;

    return scopedStudents
      .map((student) => {
        const classKey = normalize(student.className);
        const classSessions = sessionsForScope.filter(
          (session) => normalize(session.className) === classKey,
        );
        const classSessionIds = new Set(classSessions.map((session) => session.id));
        const studentRecords = attendanceRecords.filter(
          (record) =>
            (record.studentId === student.id || record.studentNim === student.nim) &&
            classSessionIds.has(record.sessionId),
        );

        const presentCount = studentRecords.filter(
          (record) => record.status === "present",
        ).length;
        const lateCount = studentRecords.filter(
          (record) => record.status === "late",
        ).length;
        const totalMeetings = classSessions.length;
        const attendedCount = presentCount + lateCount;
        const absentCount = Math.max(totalMeetings - attendedCount, 0);

        const submittedTaskCount = filteredTasks.filter((task) =>
          latestSubmissionMap.has(buildSubmissionKey(task.title, student.nim)),
        ).length;
        const pendingTaskCount = Math.max(totalTasks - submittedTaskCount, 0);

        return {
          id: student.id,
          name: student.name,
          nim: student.nim,
          className: student.className,
          totalMeetings,
          presentCount,
          lateCount,
          absentCount,
          totalTasks,
          submittedTaskCount,
          pendingTaskCount,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [
    activeMeetingSelection,
    attendanceRecords,
    attendanceReports,
    filteredTasks,
    latestSubmissionMap,
    students,
  ]);

  const summaryTotals = useMemo(
    () => ({
      meetings: studentSummaries.reduce((sum, item) => sum + item.totalMeetings, 0),
      present: studentSummaries.reduce((sum, item) => sum + item.presentCount, 0),
      late: studentSummaries.reduce((sum, item) => sum + item.lateCount, 0),
      absent: studentSummaries.reduce((sum, item) => sum + item.absentCount, 0),
      totalTasks: studentSummaries.reduce((sum, item) => sum + item.totalTasks, 0),
      submitted: studentSummaries.reduce(
        (sum, item) => sum + item.submittedTaskCount,
        0,
      ),
      pending: studentSummaries.reduce(
        (sum, item) => sum + item.pendingTaskCount,
        0,
      ),
    }),
    [studentSummaries],
  );

  // Safety guard — placed AFTER all hooks to comply with Rules of Hooks
  if (!isHydrated || !session || session.role !== "admin") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const confirmAction = (
    title: string,
    message: string,
    onConfirm: () => void | Promise<void>,
  ) => {
    if (Platform.OS === "web" && typeof globalThis.confirm === "function") {
      if (globalThis.confirm(`${title}\n\n${message}`)) {
        void onConfirm();
      }
      return;
    }

    Alert.alert(title, message, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => {
          void onConfirm();
        },
      },
    ]);
  };

  const handleDeleteMeeting = (report: AttendanceSessionReport) => {
    if (deletingMeetingId) return;

    confirmAction(
      "Hapus Pertemuan",
      `${report.meetingLabel} • ${report.session.courseName}\n\nSesi ini beserta data absensinya akan dihapus permanen.`,
      async () => {
        setDeletingMeetingId(report.session.id);
        try {
          const result = await deleteAttendanceSession(report.session.id);
          if (!result.ok) {
            Alert.alert("Gagal", result.message);
            return;
          }

          if (expandedAttendanceMeetingId === report.session.id) {
            setExpandedAttendanceMeetingId(null);
          }
          if (selectedMeetingId === report.session.id) {
            setSelectedMeetingId("all");
          }
          Alert.alert("Berhasil", result.message);
        } finally {
          setDeletingMeetingId(null);
        }
      },
    );
  };

  const saveAndShareNativeFile = async (
    fileName: string,
    content: string | Uint8Array,
    mimeType: string,
  ) => {
    const uri = `${FileSystem.cacheDirectory}${fileName}`;
    
    if (typeof content === "string") {
      await FileSystem.writeAsStringAsync(uri, content, {
        encoding: FileSystem.EncodingType.UTF8,
      });
    } else {
      await FileSystem.writeAsStringAsync(uri, bytesToBase64(content), {
        encoding: FileSystem.EncodingType.Base64,
      });
    }

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      Alert.alert("Info", `File tersimpan di: ${uri}`);
      return;
    }

    await Sharing.shareAsync(uri, {
      mimeType,
      dialogTitle: fileName,
      UTI:
        mimeType === "application/pdf"
          ? "com.adobe.pdf"
          : "public.comma-separated-values-text",
    });
  };

  const shareExistingNativeFile = async (uri: string, mimeType: string) => {
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      Alert.alert("Info", `File tersimpan di: ${uri}`);
      return;
    }

    await Sharing.shareAsync(uri, {
      mimeType,
      dialogTitle: uri.split("/").pop() ?? "file",
      UTI:
        mimeType === "application/pdf"
          ? "com.adobe.pdf"
          : "public.data",
    });
  };

  const downloadFile = async (
    fileName: string,
    content: string | Uint8Array,
    mimeType: string,
  ) => {
    if (Platform.OS === "web") {
      const blob = new Blob([content as any], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }

    await saveAndShareNativeFile(fileName, content, mimeType);
  };

  const exportCsv = async () => {
    const rows: string[][] = [
      [
        "Jenis",
        "Mahasiswa",
        "NIM",
        "Kelas",
        "Tanggal",
        "Nama Sesi / Tugas",
        "Status",
        "Pertemuan",
        "Hadir",
        "Terlambat",
        "Alpha",
        "Total Tugas",
        "Sudah Kumpul",
        "Belum Kumpul",
        "Keterangan",
      ],
    ];

    studentSummaries.forEach((student) => {
      rows.push([
        "Ringkasan Mahasiswa",
        student.name,
        student.nim,
        student.className,
        "-",
        "-",
        "rekap",
        String(student.totalMeetings),
        String(student.presentCount),
        String(student.lateCount),
        String(student.absentCount),
        String(student.totalTasks),
        String(student.submittedTaskCount),
        String(student.pendingTaskCount),
        "Akumulasi hadir, alpha, dan pengumpulan tugas.",
      ]);
    });

    attendanceReports.forEach((report) => {
      report.records.forEach((record) => {
        rows.push([
          "Absensi",
          record.studentName,
          record.studentNim,
          report.session.className,
          report.meetingDateLabel,
          `${report.meetingLabel} - ${report.session.courseName} (${report.session.code})`,
          record.status === "late" ? "Terlambat" : "Hadir",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          `Scan ${formatDateTime(record.scannedAt)} via ${
            record.method === "qr" ? "QR" : "Kode"
          }`,
        ]);
      });

      report.absentStudents.forEach((student) => {
        rows.push([
          "Absensi",
          student.name,
          student.nim,
          report.session.className,
          report.meetingDateLabel,
          `${report.meetingLabel} - ${report.session.courseName} (${report.session.code})`,
          "Tidak Hadir",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "Tidak ada scan pada sesi ini",
        ]);
      });
    });

    taskReports.forEach((report) => {
      report.submittedEntries.forEach(({ student, submission }) => {
        rows.push([
          "Tugas",
          student.name,
          student.nim,
          student.className,
          formatDateTime(report.task.dueAt),
          report.task.title,
          submission.status,
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          `Submit ${formatDateTime(submission.submittedAt)}`,
        ]);
      });

      report.pendingStudents.forEach((student) => {
        rows.push([
          "Tugas",
          student.name,
          student.nim,
          student.className,
          formatDateTime(report.task.dueAt),
          report.task.title,
          "belum_kumpul",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "Belum ada submission",
        ]);
      });
    });

    const csv = toCsv(rows);
    await downloadFile(`${exportFileBaseName}.csv`, csv, "text/csv");
  };

  const exportPdf = async () => {
    if (Platform.OS !== "web") {
      const summaryHtml = studentSummaries
        .map(
          (student) => `
            <tr>
              <td>${student.name}</td>
              <td>${student.nim}</td>
              <td>${student.className}</td>
              <td>${student.totalMeetings}</td>
              <td>${student.presentCount}</td>
              <td>${student.lateCount}</td>
              <td>${student.absentCount}</td>
              <td>${student.totalTasks}</td>
              <td>${student.submittedTaskCount}</td>
              <td>${student.pendingTaskCount}</td>
            </tr>
          `,
        )
        .join("");

      const attendanceHtml = attendanceReports
        .map(
          (report) => `
            <div style="border:1px solid #dcdcdc;border-radius:12px;padding:14px;margin-bottom:14px;">
              <h3 style="margin:0 0 6px 0;">${report.meetingLabel} - ${report.session.courseName}</h3>
              <p style="margin:0 0 8px 0;color:#555;">${report.session.className} | ${report.meetingDateLabel} | ${formatDateTime(report.session.startsAt)} | Kode ${report.session.code}</p>
              <p style="margin:0 0 8px 0;">Total mahasiswa ${report.totalStudents} | Hadir ${report.presentCount} | Terlambat ${report.lateCount} | Tidak hadir ${report.absentStudents.length}</p>
              <p style="margin:10px 0 4px 0;font-weight:bold;">Mahasiswa hadir</p>
              <ul style="margin:0 0 10px 18px;padding:0;">
                ${
                  report.records.length > 0
                    ? report.records
                        .map(
                          (record) =>
                            `<li>${record.studentName} (${record.studentNim}) - ${
                              record.status === "late" ? "Terlambat" : "Hadir"
                            } - ${record.method === "qr" ? "Scan QR" : "Kode manual"} - ${formatDateTime(record.scannedAt)}</li>`,
                        )
                        .join("")
                    : "<li>Belum ada mahasiswa yang tercatat hadir.</li>"
                }
              </ul>
              <p style="margin:10px 0 4px 0;font-weight:bold;">Mahasiswa tidak hadir</p>
              <ul style="margin:0 0 0 18px;padding:0;">
                ${
                  report.absentStudents.length > 0
                    ? report.absentStudents
                        .map(
                          (student) =>
                            `<li>${student.name} (${student.nim}) - ${student.className}</li>`,
                        )
                        .join("")
                    : "<li>Semua mahasiswa pada pertemuan ini sudah tercatat hadir.</li>"
                }
              </ul>
            </div>
          `,
        )
        .join("");

      const taskHtml = taskReports
        .map(
          (report) => `
            <div style="border:1px solid #dcdcdc;border-radius:12px;padding:14px;margin-bottom:14px;">
              <h3 style="margin:0 0 6px 0;">${report.task.title}</h3>
              <p style="margin:0 0 8px 0;color:#555;">${report.task.courseName} | Deadline ${formatDateTime(report.task.dueAt)}</p>
              <p style="margin:0 0 8px 0;">Total mahasiswa ${report.totalStudents} | Sudah kumpul ${report.submittedEntries.length} | Belum kumpul ${report.pendingStudents.length}</p>
              <p style="margin:10px 0 4px 0;font-weight:bold;">Sudah mengumpulkan</p>
              <ul style="margin:0 0 10px 18px;padding:0;">
                ${
                  report.submittedEntries.length > 0
                    ? report.submittedEntries
                        .map(
                          ({ student, submission }) =>
                            `<li>${student.name} (${student.nim}) - ${student.className} - ${submission.status.toUpperCase()} - ${formatDateTime(submission.submittedAt)}</li>`,
                        )
                        .join("")
                    : "<li>Belum ada mahasiswa yang mengumpulkan tugas ini.</li>"
                }
              </ul>
              <p style="margin:10px 0 4px 0;font-weight:bold;">Belum mengumpulkan</p>
              <ul style="margin:0 0 0 18px;padding:0;">
                ${
                  report.pendingStudents.length > 0
                    ? report.pendingStudents
                        .map(
                          (student) =>
                            `<li>${student.name} (${student.nim}) - ${student.className}</li>`,
                        )
                        .join("")
                    : "<li>Semua mahasiswa sudah mengumpulkan tugas ini.</li>"
                }
              </ul>
            </div>
          `,
        )
        .join("");

      const html = `
        <html>
          <body style="font-family: Arial; padding: 24px; color: #17232D;">
            <h1 style="margin-bottom: 8px;">Laporan Detail Admin</h1>
            <p style="margin-top: 0; color: #555;">
              ${
                activeMeetingSelection
                  ? `Pertemuan dipilih: ${activeMeetingSelection.meetingLabel} - ${activeMeetingSelection.session.courseName}`
                  : "Semua pertemuan"
              }
            </p>
            <h2>Ringkasan</h2>
            <p>Sesi absensi: ${attendanceSummary.totalSessions}</p>
            <p>Hadir: ${attendanceSummary.totalPresent}</p>
            <p>Terlambat: ${attendanceSummary.totalLate}</p>
            <p>Tidak hadir: ${attendanceSummary.totalAbsent}</p>
            <p>Tugas terfilter: ${taskSummary.totalTasks}</p>
            <p>Sudah mengumpulkan: ${taskSummary.totalSubmitted}</p>
            <p>Belum mengumpulkan: ${taskSummary.totalPending}</p>
            <h2>Ringkasan Mahasiswa</h2>
            ${
              studentSummaries.length > 0
                ? `
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
              <thead>
                <tr>
                  <th style="border:1px solid #dcdcdc;padding:6px;text-align:left;">Nama</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;text-align:left;">NIM</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;text-align:left;">Kelas</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Pertemuan</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Hadir</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Terlambat</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Alpha</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Total Tugas</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Kumpul</th>
                  <th style="border:1px solid #dcdcdc;padding:6px;">Belum</th>
                </tr>
              </thead>
              <tbody>${summaryHtml}</tbody>
            </table>`
                : "<p>Data mahasiswa tidak tersedia untuk filter ini.</p>"
            }
            <h2>Rekap Absensi</h2>
            ${attendanceHtml || "<p>Tidak ada sesi absensi untuk laporan ini.</p>"}
            <h2>Rekap Tugas</h2>
            ${taskHtml || "<p>Tidak ada tugas untuk laporan ini.</p>"}
          </body>
        </html>
      `;

      const file = await Print.printToFileAsync({ html });
      if (!file?.uri) {
        throw new Error("Gagal membuat file PDF.");
      }
      await shareExistingNativeFile(file.uri, "application/pdf");
      return;
    }

    const { PDFDocument, StandardFonts, rgb } = await import(
      "pdf-lib/dist/pdf-lib.esm.js"
    );

    const pdfDoc = await PDFDocument.create();
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 44;
    const lineGap = 6;
    const sectionGap = 18;
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const textColor = rgb(0.09, 0.14, 0.18);
    const mutedColor = rgb(0.39, 0.46, 0.53);
    const accentColor = rgb(0.14, 0.36, 0.35);
    const dangerColor = rgb(0.77, 0.34, 0.34);
    const wrapWidth = pageWidth - margin * 2;

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let cursorY = pageHeight - margin;

    const ensureSpace = (requiredHeight: number) => {
      if (cursorY - requiredHeight > margin) return;
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - margin;
    };

    const wrapText = (
      text: string,
      fontSize: number,
      font: typeof fontRegular,
      maxWidth: number,
    ) => {
      const words = text.split(/\s+/);
      const lines: string[] = [];
      let currentLine = "";

      words.forEach((word) => {
        const nextLine = currentLine ? `${currentLine} ${word}` : word;
        const width = font.widthOfTextAtSize(nextLine, fontSize);
        if (width <= maxWidth) {
          currentLine = nextLine;
          return;
        }

        if (currentLine) {
          lines.push(currentLine);
        }
        currentLine = word;
      });

      if (currentLine) {
        lines.push(currentLine);
      }

      return lines.length > 0 ? lines : [text];
    };

    const drawParagraph = (
      text: string,
      options?: {
        size?: number;
        bold?: boolean;
        color?: ReturnType<typeof rgb>;
      },
    ) => {
      const size = options?.size ?? 11;
      const font = options?.bold ? fontBold : fontRegular;
      const color = options?.color ?? textColor;
      const lines = wrapText(text, size, font, wrapWidth);
      const requiredHeight = lines.length * (size + lineGap);
      ensureSpace(requiredHeight);

      lines.forEach((line) => {
        page.drawText(line, {
          x: margin,
          y: cursorY,
          size,
          font,
          color,
        });
        cursorY -= size + lineGap;
      });
    };

    const drawListItem = (text: string, color = textColor) => {
      drawParagraph(`- ${text}`, { size: 10, color });
    };

    drawParagraph("Laporan Detail Admin", {
      size: 18,
      bold: true,
      color: accentColor,
    });
    drawParagraph(
      activeMeetingSelection
        ? `Pertemuan dipilih: ${activeMeetingSelection.meetingLabel} - ${activeMeetingSelection.session.courseName}`
        : "Semua pertemuan",
      { size: 11, color: mutedColor },
    );
    cursorY -= 6;

    drawParagraph("Ringkasan", { size: 13, bold: true });
    drawListItem(`Sesi absensi: ${attendanceSummary.totalSessions}`);
    drawListItem(`Hadir: ${attendanceSummary.totalPresent}`);
    drawListItem(`Terlambat: ${attendanceSummary.totalLate}`);
    drawListItem(`Tidak hadir: ${attendanceSummary.totalAbsent}`);
    drawListItem(`Tugas terfilter: ${taskSummary.totalTasks}`);
    drawListItem(`Sudah mengumpulkan: ${taskSummary.totalSubmitted}`);
    drawListItem(`Belum mengumpulkan: ${taskSummary.totalPending}`);
    cursorY -= sectionGap;

    drawParagraph("Ringkasan Mahasiswa", { size: 13, bold: true });
    if (studentSummaries.length === 0) {
      drawParagraph("Data mahasiswa tidak tersedia untuk filter ini.", {
        size: 10,
        color: mutedColor,
      });
    } else {
      studentSummaries.forEach((student) => {
        drawParagraph(`${student.name} (${student.nim}) - ${student.className}`, {
          size: 11,
          bold: true,
        });
        drawListItem(
          `Pertemuan ${student.totalMeetings} | Hadir ${student.presentCount} | Terlambat ${student.lateCount} | Alpha ${student.absentCount}`,
        );
        drawListItem(
          `Total tugas ${student.totalTasks} | Sudah kumpul ${student.submittedTaskCount} | Belum ${student.pendingTaskCount}`,
        );
      });
    }
    cursorY -= sectionGap;

    drawParagraph("Rekap Absensi per Pertemuan", { size: 13, bold: true });
    if (attendanceReports.length === 0) {
      drawParagraph("Tidak ada sesi absensi untuk laporan ini.", {
        size: 10,
        color: mutedColor,
      });
    }

    attendanceReports.forEach((report) => {
      drawParagraph(`${report.meetingLabel} - ${report.session.courseName}`, {
        size: 12,
        bold: true,
      });
      drawParagraph(
        `${report.session.className} | ${report.meetingDateLabel} | ${formatDateTime(report.session.startsAt)} | Kode ${report.session.code}`,
        { size: 10, color: mutedColor },
      );
      drawParagraph(
        `Total mahasiswa ${report.totalStudents} | Hadir ${report.presentCount} | Terlambat ${report.lateCount} | Tidak hadir ${report.absentStudents.length}`,
        { size: 10 },
      );

      drawParagraph("Mahasiswa hadir", { size: 11, bold: true });
      if (report.records.length === 0) {
        drawParagraph("Belum ada mahasiswa yang tercatat hadir.", {
          size: 10,
          color: mutedColor,
        });
      } else {
        report.records.forEach((record) => {
          drawListItem(
            `${record.studentName} (${record.studentNim}) - ${
              record.status === "late" ? "Terlambat" : "Hadir"
            } - ${record.method === "qr" ? "Scan QR" : "Kode manual"} - ${formatDateTime(record.scannedAt)}`,
            record.status === "late" ? dangerColor : textColor,
          );
        });
      }

      drawParagraph("Mahasiswa tidak hadir", { size: 11, bold: true });
      if (report.absentStudents.length === 0) {
        drawParagraph("Semua mahasiswa pada pertemuan ini sudah tercatat hadir.", {
          size: 10,
          color: mutedColor,
        });
      } else {
        report.absentStudents.forEach((student) => {
          drawListItem(
            `${student.name} (${student.nim}) - ${student.className}`,
            dangerColor,
          );
        });
      }

      cursorY -= sectionGap;
    });

    drawParagraph("Rekap Tugas", { size: 13, bold: true });
    if (taskReports.length === 0) {
      drawParagraph("Tidak ada tugas untuk laporan ini.", {
        size: 10,
        color: mutedColor,
      });
    }

    taskReports.forEach((report) => {
      drawParagraph(report.task.title, { size: 12, bold: true });
      drawParagraph(
        `${report.task.courseName} | Deadline ${formatDateTime(report.task.dueAt)}`,
        { size: 10, color: mutedColor },
      );
      drawParagraph(
        `Total mahasiswa ${report.totalStudents} | Sudah kumpul ${report.submittedEntries.length} | Belum kumpul ${report.pendingStudents.length}`,
        { size: 10 },
      );

      drawParagraph("Sudah mengumpulkan", { size: 11, bold: true });
      if (report.submittedEntries.length === 0) {
        drawParagraph("Belum ada mahasiswa yang mengumpulkan tugas ini.", {
          size: 10,
          color: mutedColor,
        });
      } else {
        report.submittedEntries.forEach(({ student, submission }) => {
          drawListItem(
            `${student.name} (${student.nim}) - ${student.className} - ${submission.status.toUpperCase()} - ${formatDateTime(submission.submittedAt)}`,
          );
        });
      }

      drawParagraph("Belum mengumpulkan", { size: 11, bold: true });
      if (report.pendingStudents.length === 0) {
        drawParagraph("Semua mahasiswa sudah mengumpulkan tugas ini.", {
          size: 10,
          color: mutedColor,
        });
      } else {
        report.pendingStudents.forEach((student) => {
          drawListItem(
            `${student.name} (${student.nim}) - ${student.className}`,
            dangerColor,
          );
        });
      }

      cursorY -= sectionGap;
    });

    const pdfBytes = await pdfDoc.save();
    await downloadFile(`${exportFileBaseName}.pdf`, pdfBytes, "application/pdf");
  };

  return (
    <AdminShell
      eyebrow="PANEL ADMIN"
      title="Global Reports Monitoring"
      subtitle="Analisis data akademik dari seluruh mata kuliah, dosen, dan mahasiswa secara sistem-wide."
      metrics={[
        { label: "Total Pertemuan", value: `${attendanceSessions.length} sesi` },
        { label: "Siswa Terdaftar", value: `${students.length} mhs` },
      ]}
    >
      <View style={styles.formCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Filter Pelaporan
        </ThemedText>
        <ThemedText style={styles.helperText}>Pilih pertemuan yang tersedia</ThemedText>
        <TextInput
          value={meetingKeyword}
          onChangeText={setMeetingKeyword}
          style={styles.input}
          placeholder="Cari pertemuan (judul/kelas/tanggal)"
          placeholderTextColor={COLORS.textGray}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.meetingChipRow}
        >
          <TouchableOpacity
            style={[
              styles.meetingChip,
              selectedMeetingId === "all" && styles.meetingChipActive,
            ]}
            onPress={() => setSelectedMeetingId("all")}
          >
            <ThemedText
              style={[
                styles.meetingChipText,
                selectedMeetingId === "all" && styles.meetingChipTextActive,
              ]}
            >
              Semua Pertemuan
            </ThemedText>
          </TouchableOpacity>

          {filteredMeetingOptions.map((item) => {
            const isActive = selectedMeetingId === item.session.id;
            return (
              <TouchableOpacity
                key={item.session.id}
                style={[
                  styles.meetingChip,
                  isActive && styles.meetingChipActive,
                ]}
                onPress={() => setSelectedMeetingId(item.session.id)}
              >
                <ThemedText
                  style={[
                    styles.meetingChipText,
                    isActive && styles.meetingChipTextActive,
                  ]}
                >
                  {item.meetingLabel}
                </ThemedText>
                <ThemedText
                  style={[
                    styles.meetingChipMeta,
                    isActive && styles.meetingChipMetaActive,
                  ]}
                >
                  {item.session.className} • {item.meetingDateLabel}
                </ThemedText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        {filteredMeetingOptions.length === 0 ? (
          <ThemedText style={styles.emptyInline}>
            Tidak ada pertemuan yang cocok dengan kata kunci pencarian.
          </ThemedText>
        ) : null}
        <ThemedText style={styles.helperText}>
          Pilih Semua Pertemuan untuk download semua data, atau pilih pertemuan tertentu untuk download data pertemuan itu saja.
        </ThemedText>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => void exportCsv()}>
          <Ionicons name="download-outline" size={18} color={COLORS.cream} />
          <ThemedText style={styles.primaryBtnText}>Download CSV</ThemedText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => void exportPdf()}>
          <Ionicons
            name="document-text-outline"
            size={18}
            color={COLORS.primary}
          />
          <ThemedText style={styles.secondaryBtnText}>Download PDF</ThemedText>
        </TouchableOpacity>
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Ringkasan Periode
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Sesi absensi terfilter: {attendanceSummary.totalSessions}
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Total hadir: {attendanceSummary.totalPresent}
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Total terlambat: {attendanceSummary.totalLate}
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Total tidak hadir: {attendanceSummary.totalAbsent}
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Tugas terfilter: {taskSummary.totalTasks}
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Sudah mengumpulkan: {taskSummary.totalSubmitted}
        </ThemedText>
        <ThemedText style={styles.itemMeta}>
          Belum mengumpulkan: {taskSummary.totalPending}
        </ThemedText>
        {activeMeetingSelection ? (
          <ThemedText style={styles.noteText}>
            Saat satu pertemuan dipilih, seluruh rekap dan file download difokuskan ke pertemuan tersebut.
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Ringkasan Mahasiswa
        </ThemedText>
        <ThemedText style={styles.helperText}>
          Format tabel ringkas: pertemuan, hadir, alpha, total tugas, dan sudah/belum kumpul.
        </ThemedText>
        {studentSummaries.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Tidak ada data mahasiswa yang cocok dengan filter/cari saat ini.
          </ThemedText>
        ) : null}
        {studentSummaries.map((student) => (
          <View key={student.id} style={styles.summaryRowCard}>
            <View style={styles.summaryRowHeader}>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.personName}>{student.name}</ThemedText>
                <ThemedText style={styles.personMeta}>
                  {student.nim} • {student.className}
                </ThemedText>
              </View>
            </View>
            <View style={styles.summaryBadgeRow}>
              <View style={[styles.badge, styles.badgeInfo]}>
                <ThemedText style={styles.badgeText}>Pertemuan {student.totalMeetings}</ThemedText>
              </View>
              <View style={[styles.badge, styles.badgeSuccess]}>
                <ThemedText style={styles.badgeText}>
                  Hadir {student.presentCount + student.lateCount}
                </ThemedText>
              </View>
              <View style={[styles.badge, styles.badgeDanger]}>
                <ThemedText style={styles.badgeText}>Alpha {student.absentCount}</ThemedText>
              </View>
              <View style={[styles.badge, styles.badgeInfo]}>
                <ThemedText style={styles.badgeText}>Tugas {student.totalTasks}</ThemedText>
              </View>
              <View style={[styles.badge, styles.badgeSuccess]}>
                <ThemedText style={styles.badgeText}>Kumpul {student.submittedTaskCount}</ThemedText>
              </View>
              <View style={[styles.badge, styles.badgeDanger]}>
                <ThemedText style={styles.badgeText}>Belum {student.pendingTaskCount}</ThemedText>
              </View>
            </View>
          </View>
        ))}
        {studentSummaries.length > 0 ? (
          <ThemedText style={styles.noteText}>
            Total ringkasan saat ini: hadir {summaryTotals.present + summaryTotals.late}, alpha{" "}
            {summaryTotals.absent}, tugas terkumpul {summaryTotals.submitted}.
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Rekap Absensi per Pertemuan
        </ThemedText>

        {attendanceReports.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Tidak ada sesi absensi pada rentang tanggal ini.
          </ThemedText>
        ) : null}

        {attendanceReports.map((report) => {
          const isExpanded = expandedAttendanceMeetingId === report.session.id;
          return (
            <View key={report.session.id} style={styles.reportCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.reportAccordionHeader}
                onPress={() =>
                  setExpandedAttendanceMeetingId((current) =>
                    current === report.session.id ? null : report.session.id,
                  )
                }
              >
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.reportTitle}>
                    {report.meetingLabel} • {report.session.courseName}
                  </ThemedText>
                  <ThemedText style={styles.reportMeta}>
                    {report.session.className} • {report.meetingDateLabel}
                  </ThemedText>
                  <ThemedText style={styles.reportMeta}>
                    {formatDateTime(report.session.startsAt)} • {report.session.code}
                  </ThemedText>
                </View>
                <Ionicons
                  name={isExpanded ? "chevron-up-outline" : "chevron-down-outline"}
                  size={20}
                  color={COLORS.textGray}
                />
              </TouchableOpacity>

              <View style={styles.badgeRow}>
                <View style={[styles.badge, styles.badgeInfo]}>
                  <ThemedText style={styles.badgeText}>
                    Total Mahasiswa {report.totalStudents}
                  </ThemedText>
                </View>
                <View style={[styles.badge, styles.badgeSuccess]}>
                  <ThemedText style={styles.badgeText}>
                    Hadir {report.presentCount}
                  </ThemedText>
                </View>
                <View style={[styles.badge, styles.badgeWarning]}>
                  <ThemedText style={styles.badgeText}>
                    Terlambat {report.lateCount}
                  </ThemedText>
                </View>
                <View style={[styles.badge, styles.badgeDanger]}>
                  <ThemedText style={styles.badgeText}>
                    Tidak Hadir {report.absentStudents.length}
                  </ThemedText>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.deleteMeetingBtn,
                  deletingMeetingId === report.session.id && styles.deleteMeetingBtnDisabled,
                ]}
                onPress={() => handleDeleteMeeting(report)}
                disabled={deletingMeetingId !== null}
              >
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                <ThemedText style={styles.deleteMeetingText}>
                  {deletingMeetingId === report.session.id
                    ? "Menghapus pertemuan..."
                    : "Hapus Pertemuan"}
                </ThemedText>
              </TouchableOpacity>

              {!isExpanded ? (
                <ThemedText style={styles.emptyInline}>
                  Klik card pertemuan untuk melihat detail daftar mahasiswa.
                </ThemedText>
              ) : null}

              {isExpanded ? (
                <>
                  <ThemedText style={styles.groupTitle}>Mahasiswa hadir</ThemedText>
                  {report.records.length === 0 ? (
                    <ThemedText style={styles.emptyInline}>
                      Belum ada mahasiswa yang tercatat hadir.
                    </ThemedText>
                  ) : null}
                  {report.records.map((record) => (
                    <View key={record.id} style={styles.personRow}>
                      <View style={{ flex: 1 }}>
                        <ThemedText style={styles.personName}>
                          {record.studentName}
                        </ThemedText>
                        <ThemedText style={styles.personMeta}>
                          {record.studentNim} • {record.method === "qr" ? "Scan QR" : "Kode manual"} •{" "}
                          {formatDateTime(record.scannedAt)}
                        </ThemedText>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          record.status === "late"
                            ? styles.statusPillWarning
                            : styles.statusPillSuccess,
                        ]}
                      >
                        <ThemedText
                          style={[
                            styles.statusPillText,
                            {
                              color:
                                record.status === "late"
                                  ? COLORS.warning
                                  : COLORS.success,
                            },
                          ]}
                        >
                          {record.status === "late" ? "TERLAMBAT" : "HADIR"}
                        </ThemedText>
                      </View>
                    </View>
                  ))}

                  <ThemedText style={styles.groupTitle}>Mahasiswa tidak hadir</ThemedText>
                  {report.absentStudents.length === 0 ? (
                    <ThemedText style={styles.emptyInline}>
                      Semua mahasiswa pada pertemuan ini sudah tercatat hadir.
                    </ThemedText>
                  ) : null}
                  {report.absentStudents.map((student) => (
                    <View key={`${report.session.id}-${student.id}`} style={styles.personRow}>
                      <View style={{ flex: 1 }}>
                        <ThemedText style={styles.personName}>{student.name}</ThemedText>
                        <ThemedText style={styles.personMeta}>
                          {student.nim} • {student.className}
                        </ThemedText>
                      </View>
                      <View style={[styles.statusPill, styles.statusPillDanger]}>
                        <ThemedText
                          style={[styles.statusPillText, { color: COLORS.danger }]}
                        >
                          TIDAK HADIR
                        </ThemedText>
                      </View>
                    </View>
                  ))}
                </>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Rekap Pengumpulan Tugas
        </ThemedText>

        {taskReports.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Tidak ada tugas pada rentang tanggal ini.
          </ThemedText>
        ) : null}

        {taskReports.map((report) => {
          const isExpanded = expandedTaskId === report.task.id;
          return (
            <View key={report.task.id} style={styles.reportCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.reportAccordionHeader}
                onPress={() =>
                  setExpandedTaskId((current) =>
                    current === report.task.id ? null : report.task.id,
                  )
                }
              >
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.reportTitle}>{report.task.title}</ThemedText>
                  <ThemedText style={styles.reportMeta}>
                    {report.task.courseName} • Deadline {formatDateTime(report.task.dueAt)}
                  </ThemedText>
                </View>
                <Ionicons
                  name={isExpanded ? "chevron-up-outline" : "chevron-down-outline"}
                  size={20}
                  color={COLORS.textGray}
                />
              </TouchableOpacity>
              <View style={styles.badgeRow}>
                <View style={[styles.badge, styles.badgeInfo]}>
                  <ThemedText style={styles.badgeText}>
                    Total Mahasiswa {report.totalStudents}
                  </ThemedText>
                </View>
                <View style={[styles.badge, styles.badgeSuccess]}>
                  <ThemedText style={styles.badgeText}>
                    Sudah Kumpul {report.submittedEntries.length}
                  </ThemedText>
                </View>
                <View style={[styles.badge, styles.badgeDanger]}>
                  <ThemedText style={styles.badgeText}>
                    Belum Kumpul {report.pendingStudents.length}
                  </ThemedText>
                </View>
              </View>

              {!isExpanded ? (
                <ThemedText style={styles.emptyInline}>
                  Klik card tugas untuk melihat detail mahasiswa yang sudah/belum mengumpulkan.
                </ThemedText>
              ) : null}

              {isExpanded ? (
                <>
                  <ThemedText style={styles.groupTitle}>Sudah mengumpulkan</ThemedText>
                  {report.submittedEntries.length === 0 ? (
                    <ThemedText style={styles.emptyInline}>
                      Belum ada mahasiswa yang mengumpulkan tugas ini.
                    </ThemedText>
                  ) : null}
                  {report.submittedEntries.map(({ student, submission }) => (
                    <View key={`${report.task.id}-${student.id}`} style={styles.personRow}>
                      <View style={{ flex: 1 }}>
                        <ThemedText style={styles.personName}>{student.name}</ThemedText>
                        <ThemedText style={styles.personMeta}>
                          {student.nim} • {student.className} • Submit{" "}
                          {formatDateTime(submission.submittedAt)}
                        </ThemedText>
                      </View>
                      <View style={[styles.statusPill, styles.statusPillInfo]}>
                        <ThemedText
                          style={[styles.statusPillText, { color: COLORS.primary }]}
                        >
                          {submission.status.toUpperCase()}
                        </ThemedText>
                      </View>
                    </View>
                  ))}

                  <ThemedText style={styles.groupTitle}>Belum mengumpulkan</ThemedText>
                  {report.pendingStudents.length === 0 ? (
                    <ThemedText style={styles.emptyInline}>
                      Semua mahasiswa sudah mengumpulkan tugas ini.
                    </ThemedText>
                  ) : null}
                  {report.pendingStudents.map((student) => (
                    <View key={`${report.task.id}-pending-${student.id}`} style={styles.personRow}>
                      <View style={{ flex: 1 }}>
                        <ThemedText style={styles.personName}>{student.name}</ThemedText>
                        <ThemedText style={styles.personMeta}>
                          {student.nim} • {student.className}
                        </ThemedText>
                      </View>
                      <View style={[styles.statusPill, styles.statusPillDanger]}>
                        <ThemedText
                          style={[styles.statusPillText, { color: COLORS.danger }]}
                        >
                          BELUM KUMPUL
                        </ThemedText>
                      </View>
                    </View>
                  ))}
                </>
              ) : null}
            </View>
          );
        })}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  formCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  listCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  sectionTitle: {
    color: COLORS.textDark,
    marginBottom: 6,
    fontSize: 16,
    fontFamily: FONTS.display,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  rowInput: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: COLORS.textDark,
    backgroundColor: COLORS.surfaceAlt,
  },
  helperText: {
    color: COLORS.textGray,
    fontSize: 12,
    marginTop: -2,
  },
  meetingChipRow: {
    gap: 10,
    paddingVertical: 2,
    paddingRight: 6,
  },
  meetingChip: {
    minWidth: 140,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  meetingChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  meetingChipText: {
    color: COLORS.textDark,
    fontWeight: "700",
    fontSize: 12,
  },
  meetingChipTextActive: {
    color: COLORS.primary,
  },
  meetingChipMeta: {
    color: COLORS.textGray,
    fontSize: 11,
    lineHeight: 16,
  },
  meetingChipMetaActive: {
    color: COLORS.primary,
  },
  primaryBtn: {
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: "#F7FAFF",
    paddingVertical: 11,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700" },
  itemMeta: { color: COLORS.textGray, fontSize: 13 },
  noteText: {
    color: COLORS.primary,
    fontSize: 12,
    lineHeight: 18,
  },
  summaryRowCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceAlt,
    padding: 12,
    gap: 8,
  },
  summaryRowHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  summaryBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  emptyText: {
    color: COLORS.textGray,
    fontSize: 13,
    lineHeight: 20,
  },
  reportCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    padding: 14,
    gap: 10,
  },
  reportTitle: {
    color: COLORS.textDark,
    fontWeight: "700",
    fontSize: 15,
  },
  reportMeta: {
    color: COLORS.textGray,
    fontSize: 12,
    lineHeight: 18,
  },
  reportAccordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  deleteMeetingBtn: {
    marginTop: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FFF5F5",
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deleteMeetingBtnDisabled: {
    opacity: 0.7,
  },
  deleteMeetingText: {
    color: COLORS.danger,
    fontWeight: "700",
    fontSize: 12,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeSuccess: {
    backgroundColor: COLORS.successSoft,
  },
  badgeWarning: {
    backgroundColor: COLORS.warningSoft,
  },
  badgeDanger: {
    backgroundColor: COLORS.dangerSoft,
  },
  badgeInfo: {
    backgroundColor: COLORS.primarySoft,
  },
  badgeText: {
    color: COLORS.textDark,
    fontSize: 11,
    fontWeight: "700",
  },
  groupTitle: {
    color: COLORS.textDark,
    fontWeight: "700",
    fontSize: 13,
    marginTop: 4,
  },
  emptyInline: {
    color: COLORS.textGray,
    fontSize: 12,
    lineHeight: 18,
  },
  personRow: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    paddingVertical: 11,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  personName: {
    color: COLORS.textDark,
    fontWeight: "600",
  },
  personMeta: {
    marginTop: 3,
    color: COLORS.textGray,
    fontSize: 12,
    lineHeight: 18,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusPillSuccess: {
    backgroundColor: COLORS.successSoft,
  },
  statusPillWarning: {
    backgroundColor: COLORS.warningSoft,
  },
  statusPillDanger: {
    backgroundColor: COLORS.dangerSoft,
  },
  statusPillInfo: {
    backgroundColor: COLORS.primarySoft,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
  },
});
