import { AdminShell } from "@/components/admin-panel/admin-shell";
import {
    CARD_SHADOW,
    COLORS,
} from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import {
    type AttendanceRecord,
    type AttendanceSession,
    useAuth,
} from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    Share,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import QRCode from "react-native-qrcode-svg";

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const recordBadge = (status: AttendanceRecord["status"]) => {
  if (status === "late") return { bg: "#FEF3C7", text: COLORS.warning, label: "TERLAMBAT" };
  return { bg: "#DCFCE7", text: COLORS.success, label: "HADIR" };
};

export default function AdminAbsensiScreen() {
  const {
    isHydrated,
    session,
    lecturers,
    students,
    attendanceSessions,
    attendanceRecords,
    createAttendanceSession,
    closeAttendanceSession,
    deleteAttendanceSession,
  } = useAuth();
  const router = useRouter();

  // Redirection is handled by _layout.tsx.
  if (!isHydrated || !session || session.role !== "admin") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const now = new Date();
  const [courseName, setCourseName] = useState("Mobile Programming");
  const [className, setClassName] = useState("TI 4B");
  const [sessionDate, setSessionDate] = useState(
    now.toLocaleDateString("sv-SE")
  );
  const [startTime, setStartTime] = useState(
    now.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", hour12: false })
  );
  const [endTime, setEndTime] = useState(
    new Date(now.getTime() + 90 * 60 * 1000).toLocaleTimeString("sv-SE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [searchHistory, setSearchHistory] = useState("");
  const [filterLecturer, setFilterLecturer] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);

  // Semua sesi aktif
  const activeSessions = useMemo(
    () => attendanceSessions.filter((s) => s.status === "active"),
    [attendanceSessions]
  );

  // Histori global semua dosen, bisa filter per dosen
  const allHistorySessions = useMemo(() => {
    const keyword = searchHistory.toLowerCase();
    return attendanceSessions
      .filter((s) => {
        if (s.status !== "closed") return false;
        if (filterLecturer !== "all" && s.createdBy !== filterLecturer) return false;
        if (keyword === "") return true;
        return (
          s.courseName.toLowerCase().includes(keyword) ||
          s.className.toLowerCase().includes(keyword) ||
          s.createdByName.toLowerCase().includes(keyword)
        );
      })
      .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
  }, [attendanceSessions, searchHistory, filterLecturer]);

  // Statistik per dosen
  const lecturerStats = useMemo(() => {
    return lecturers.map((lec) => {
      const lecSessions = attendanceSessions.filter(
        (s) => s.createdBy === lec.id && s.status === "closed"
      );
      const totalRecords = lecSessions.reduce(
        (acc, s) =>
          acc + attendanceRecords.filter((r) => r.sessionId === s.id).length,
        0
      );
      return {
        ...lec,
        totalSessions: lecSessions.length,
        totalPresence: totalRecords,
      };
    });
  }, [lecturers, attendanceSessions, attendanceRecords]);

  const selectedSession = useMemo(
    () => attendanceSessions.find((item) => item.id === selectedSessionId) ?? null,
    [attendanceSessions, selectedSessionId]
  );

  const selectedSessionRecords = useMemo(
    () =>
      selectedSession
        ? attendanceRecords.filter((item) => item.sessionId === selectedSession.id)
        : [],
    [attendanceRecords, selectedSession]
  );

  const selectedRoster = useMemo(() => {
    if (!selectedSession) return [];
    return students
      .filter(
        (s) =>
          s.className.trim().toUpperCase() ===
          selectedSession.className.trim().toUpperCase()
      )
      .map((student) => ({
        student,
        record:
          selectedSessionRecords.find(
            (r) => r.studentId === student.id || r.studentNim === student.nim
          ) ?? null,
      }))
      .sort((a, b) => a.student.name.localeCompare(b.student.name));
  }, [selectedSession, selectedSessionRecords, students]);

  const handleShareSession = async (course: string, code: string) => {
    try {
      const message = `*PRESENSI KULIAH*\n\nMata Kuliah: *${course}*\nKode Absen: *${code}*\n\nSilakan masukkan kode di aplikasi untuk melakukan absensi sekarang.`;
      if (Platform.OS === "web") {
        await Clipboard.setStringAsync(message);
        Alert.alert("Berhasil", "Pesan absen disalin ke clipboard.");
      } else {
        await Share.share({ message });
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleCreateSession = async () => {
    const startsAt = new Date(`${sessionDate}T${startTime}:00`);
    const endsAt = new Date(`${sessionDate}T${endTime}:00`);
    const result = await createAttendanceSession({
      courseName: courseName.trim(),
      className: className.trim().toUpperCase(),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      notes: "",
    });
    if (result.ok) {
      Alert.alert("Berhasil", `Kode Absen: ${result.sessionCode}`);
      setShowForm(false);
      const nextNow = new Date();
      setSessionDate(nextNow.toLocaleDateString("sv-SE"));
    } else {
      Alert.alert("Gagal", result.message);
    }
  };

  const handleCloseSession = async (s: AttendanceSession) => {
    const result = await closeAttendanceSession(s.id);
    if (result.ok)
      Alert.alert("Sesi Ditutup", "Data kehadiran telah dikunci dan masuk ke history.");
  };

  const handleDeleteSession = async (id: string) => {
    Alert.alert("Hapus Sesi", "Yakin ingin menghapus riwayat sesi ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          if (deleteAttendanceSession) {
            const result = await deleteAttendanceSession(id);
            if (result.ok && selectedSessionId === id) setSelectedSessionId(null);
          }
        },
      },
    ]);
  };

  // Redirect handled by _layout

  return (
    <AdminShell
      eyebrow="PANEL ADMIN"
      title="Global Attendance Monitoring"
      subtitle="Pantau seluruh sesi aktif dan riwayat kehadiran dari semua dosen di sistem."
      metrics={[
        { label: "Sesi Aktif", value: `${activeSessions.length}` },
        { label: "Riwayat Global", value: `${allHistorySessions.length}` },
      ]}
    >
      {/* STATISTIK PER DOSEN */}
      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Monitoring Absensi Per Dosen
        </ThemedText>
        {lecturerStats.length === 0 && (
          <ThemedText style={styles.emptyText}>
            Belum ada dosen yang terdaftar.
          </ThemedText>
        )}
        {lecturerStats.map((lec) => (
          <TouchableOpacity
            key={lec.id}
            style={[
              styles.lecturerStatCard,
              filterLecturer === lec.id && styles.lecturerStatCardActive,
            ]}
            onPress={() =>
              setFilterLecturer(filterLecturer === lec.id ? "all" : lec.id)
            }
          >
            <View style={styles.lecturerAvatarWrap}>
              <Ionicons name="school-outline" size={22} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText style={styles.lecturerName}>{lec.name}</ThemedText>
              <ThemedText style={styles.lecturerMeta}>
                {lec.teachingCourses.length > 0
                  ? lec.teachingCourses.join(", ")
                  : "–"}
              </ThemedText>
            </View>
            <View style={styles.lecturerStatBadges}>
              <View style={styles.statBadge}>
                <ThemedText style={styles.statBadgeNum}>
                  {lec.totalSessions}
                </ThemedText>
                <ThemedText style={styles.statBadgeLabel}>Sesi</ThemedText>
              </View>
              <View style={[styles.statBadge, { backgroundColor: "#DCFCE7" }]}>
                <ThemedText style={[styles.statBadgeNum, { color: COLORS.success }]}>
                  {lec.totalPresence}
                </ThemedText>
                <ThemedText style={[styles.statBadgeLabel, { color: COLORS.success }]}>
                  Hadir
                </ThemedText>
              </View>
            </View>
            {filterLecturer === lec.id && (
              <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* FORM BUKA SESI (TOGGLE) */}
      <TouchableOpacity
        style={styles.toggleFormBtn}
        onPress={() => setShowForm(!showForm)}
      >
        <Ionicons
          name={showForm ? "chevron-up" : "add-circle-outline"}
          size={18}
          color={COLORS.cream}
        />
        <ThemedText style={styles.primaryBtnText}>
          {showForm ? "Tutup Form" : "Buka Sesi Presensi Baru"}
        </ThemedText>
      </TouchableOpacity>

      {showForm && (
        <View style={styles.formCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            Buka Sesi Presensi (Admin)
          </ThemedText>
          <TextInput
            value={courseName}
            onChangeText={setCourseName}
            style={styles.input}
            placeholder="Mata Kuliah"
            placeholderTextColor={COLORS.textGray}
          />
          <TextInput
            value={className}
            onChangeText={setClassName}
            style={styles.input}
            placeholder="Kelas (Contoh: TI 4B)"
            placeholderTextColor={COLORS.textGray}
          />
          <View style={styles.row}>
            <TextInput
              value={sessionDate}
              onChangeText={setSessionDate}
              style={[styles.input, { flex: 2 }]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.textGray}
            />
            <TextInput
              value={startTime}
              onChangeText={setStartTime}
              style={[styles.input, { flex: 1 }]}
              placeholder="Mulai"
              placeholderTextColor={COLORS.textGray}
            />
            <TextInput
              value={endTime}
              onChangeText={setEndTime}
              style={[styles.input, { flex: 1 }]}
              placeholder="Selesai"
              placeholderTextColor={COLORS.textGray}
            />
          </View>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => void handleCreateSession()}
          >
            <Ionicons name="add-circle-outline" size={18} color={COLORS.cream} />
            <ThemedText style={styles.primaryBtnText}>Buka Presensi</ThemedText>
          </TouchableOpacity>
        </View>
      )}

      {/* SESI AKTIF */}
      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Sesi Sedang Berjalan ({activeSessions.length})
        </ThemedText>
        {activeSessions.length === 0 && (
          <ThemedText style={styles.emptyText}>
            Tidak ada sesi aktif saat ini.
          </ThemedText>
        )}
        {activeSessions.map((s) => (
          <View
            key={s.id}
            style={[
              styles.sessionCard,
              selectedSessionId === s.id && styles.activeBorder,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.studentName}>
                  {s.courseName} ({s.className})
                </ThemedText>
                <ThemedText style={styles.reviewMeta}>
                  Dosen: {s.createdByName}
                </ThemedText>
              </View>
              <TouchableOpacity onPress={() => handleShareSession(s.courseName, s.code)}>
                <Ionicons name="share-social-outline" size={22} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => setSelectedSessionId(s.id)}
              style={styles.qrInsideCard}
            >
              <QRCode value={s.qrPayload ?? s.code} size={120} color={COLORS.textDark} />
              <ThemedText style={styles.tapHint}>
                Ketuk untuk lihat kehadiran sementara
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => handleCloseSession(s)}
            >
              <ThemedText style={styles.closeBtnText}>
                Tutup & Simpan ke History
              </ThemedText>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* DETAIL REKAP */}
      {selectedSession && (
        <View style={styles.listCard}>
          <View style={styles.rowBetween}>
            <View>
              <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
                Rekap: {selectedSession.courseName}
              </ThemedText>
              <ThemedText style={styles.reviewMeta}>
                Kelas: {selectedSession.className} • Dosen: {selectedSession.createdByName}
              </ThemedText>
            </View>
            <TouchableOpacity onPress={() => setSelectedSessionId(null)}>
              <Ionicons name="close-circle" size={24} color={COLORS.textGray} />
            </TouchableOpacity>
          </View>

          {selectedRoster.map(({ student, record }) => (
            <View
              key={student.id}
              style={[styles.studentRow, !record && styles.notPresentRow]}
            >
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.studentName}>{student.name}</ThemedText>
                <ThemedText style={styles.studentInfo}>{student.nim}</ThemedText>
              </View>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: record
                      ? recordBadge(record.status).bg
                      : "#FEE2E2",
                  },
                ]}
              >
                <ThemedText
                  style={{
                    color: record
                      ? recordBadge(record.status).text
                      : COLORS.danger,
                    fontSize: 10,
                    fontWeight: "800",
                  }}
                >
                  {record ? recordBadge(record.status).label : "ALFA"}
                </ThemedText>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* HISTORY GLOBAL SEMUA DOSEN */}
      <View style={styles.listCard}>
        <View style={styles.rowBetween}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            Riwayat Monitoring{" "}
            {filterLecturer !== "all"
              ? `(${lecturers.find((l) => l.id === filterLecturer)?.name ?? "Dosen"})`
              : "Semua Dosen"}
          </ThemedText>
          {filterLecturer !== "all" && (
            <TouchableOpacity
              onPress={() => setFilterLecturer("all")}
              style={styles.clearFilterBtn}
            >
              <Ionicons name="close" size={14} color={COLORS.textGray} />
              <ThemedText style={styles.clearFilterText}>Hapus Filter</ThemedText>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={COLORS.textGray} />
          <TextInput
            placeholder="Cari matkul, kelas, atau dosen..."
            style={styles.searchInput}
            value={searchHistory}
            onChangeText={setSearchHistory}
            placeholderTextColor={COLORS.textGray}
          />
        </View>

        {allHistorySessions.length === 0 && (
          <ThemedText style={styles.emptyText}>Riwayat tidak ditemukan.</ThemedText>
        )}

        {allHistorySessions.map((s) => {
          const records = attendanceRecords.filter((r) => r.sessionId === s.id);
          const hadirCount = records.filter((r) => r.status === "present").length;
          const terlambatCount = records.filter((r) => r.status === "late").length;
          return (
            <View key={s.id} style={styles.historyWrapper}>
              <TouchableOpacity
                style={styles.historyItem}
                onPress={() => setSelectedSessionId(s.id)}
              >
                <View style={styles.historyIcon}>
                  <Ionicons name="document-text" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.historyTextMain}>
                    {s.courseName} - {s.className}
                  </ThemedText>
                  <ThemedText style={styles.historyTextSub}>
                    {s.createdByName} • {formatDateTime(s.startsAt)}
                  </ThemedText>
                  <View style={styles.historyStatRow}>
                    <ThemedText style={[styles.historyStatText, { color: COLORS.success }]}>
                      ✓ {hadirCount}
                    </ThemedText>
                    <ThemedText style={[styles.historyStatText, { color: COLORS.warning }]}>
                      ⏱ {terlambatCount}
                    </ThemedText>
                  </View>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleDeleteSession(s.id)}
                style={styles.deleteAction}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  formCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 24,
    gap: 10,
    ...CARD_SHADOW,
  },
  listCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 24,
    gap: 12,
    marginTop: 16,
    ...CARD_SHADOW,
  },
  sectionTitle: { fontSize: 16, color: COLORS.textDark, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    backgroundColor: COLORS.surfaceAlt,
    color: COLORS.textDark,
  },
  row: { flexDirection: "row", gap: 10 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  toggleFormBtn: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 16,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 5,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  sessionCard: {
    padding: 16,
    backgroundColor: "#F8FAFC",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    gap: 10,
  },
  activeBorder: {
    borderColor: COLORS.primary,
    backgroundColor: "#F0F9FF",
    borderWidth: 2,
  },
  qrInsideCard: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 18,
    marginVertical: 4,
    ...CARD_SHADOW,
  },
  tapHint: {
    fontSize: 10,
    color: COLORS.textGray,
    marginTop: 10,
    fontStyle: "italic",
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#F0FDF4",
    borderRadius: 14,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  notPresentRow: {
    backgroundColor: "#FFF5F5",
    borderLeftColor: COLORS.danger,
  },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  studentName: { fontSize: 14, fontWeight: "700", color: COLORS.textDark },
  studentInfo: { fontSize: 12, color: COLORS.textGray },
  reviewMeta: { fontSize: 12, color: COLORS.textGray, marginTop: 2 },
  closeBtn: {
    padding: 14,
    backgroundColor: "#FFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  closeBtnText: {
    color: COLORS.danger,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
  },
  historyWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 16,
    marginBottom: 8,
    paddingRight: 8,
  },
  historyItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  historyIcon: {
    width: 40,
    height: 40,
    backgroundColor: "#E0F2FE",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  historyTextMain: { fontSize: 13, fontWeight: "700", color: COLORS.textDark },
  historyTextSub: { fontSize: 11, color: COLORS.textGray },
  historyStatRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  historyStatText: { fontSize: 10, fontWeight: "700" },
  deleteAction: { padding: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 13, color: COLORS.textDark },
  emptyText: {
    textAlign: "center",
    color: COLORS.textGray,
    padding: 20,
    fontSize: 13,
  },
  // Statistik per dosen
  lecturerStatCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lecturerStatCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
  },
  lecturerAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  lecturerName: { fontSize: 13, fontWeight: "700", color: COLORS.textDark },
  lecturerMeta: { fontSize: 11, color: COLORS.textGray, marginTop: 2 },
  lecturerStatBadges: { flexDirection: "row", gap: 8 },
  statBadge: {
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  statBadgeNum: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.primary,
  },
  statBadgeLabel: {
    fontSize: 9,
    color: COLORS.primary,
    fontWeight: "600",
  },
  clearFilterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  clearFilterText: { fontSize: 11, color: COLORS.textGray },
});
