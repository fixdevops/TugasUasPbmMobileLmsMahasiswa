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
import React, { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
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

export default function DosenAbsensiScreen() {
  const {
    isHydrated,
    session,
    students,
    attendanceSessions,
    attendanceRecords,
    createAttendanceSession,
    closeAttendanceSession,
    deleteAttendanceSession,
  } = useAuth();

  const router = useRouter();
  const myCourses = useMemo(() => session?.teachingCourses || [], [session]);

  const now = new Date();
  const [courseName, setCourseName] = useState("");
  const [className, setClassName] = useState("TI 4B");
  const [sessionDate, setSessionDate] = useState(now.toLocaleDateString("sv-SE"));
  const [startTime, setStartTime] = useState(now.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", hour12: false }));
  const [endTime, setEndTime] = useState(new Date(now.getTime() + 90 * 60 * 1000).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", hour12: false }));
  
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  // Redirection is handled by _layout.tsx.
  if (!isHydrated || !session || session.role !== "lecturer") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  useEffect(() => {
    if (!courseName && myCourses.length > 0) {
      setCourseName(myCourses[0]);
    }
  }, [myCourses, courseName]);

  // Sesi aktif milik dosen ini
  const activeSessions = useMemo(
    () => attendanceSessions.filter((s) => s.status === "active" && s.createdBy === session?.id),
    [attendanceSessions, session]
  );

  // Histori milik dosen ini
  const historySessions = useMemo(() => {
    return attendanceSessions
      .filter((s) => s.status === "closed" && s.createdBy === session?.id)
      .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
  }, [attendanceSessions, session]);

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

  const handleCreateSession = async () => {
    if (!courseName || !className) {
      Alert.alert("Error", "Mata kuliah dan kelas harus diisi.");
      return;
    }
    const startsAt = new Date(`${sessionDate}T${startTime}:00`);
    const endsAt = new Date(`${sessionDate}T${endTime}:00`);

    setIsCreatingSession(true);
    try {
      const cleanCourse = courseName.trim();
      const cleanClass = className.trim().toUpperCase();
      const result = await createAttendanceSession({
        courseName: cleanCourse,
        className: cleanClass,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        notes: "",
      });

      if (!result.ok) {
        Alert.alert("Gagal", result.message);
        return;
      }

      const code = result.sessionCode ?? "";
      setShowForm(false);
      Alert.alert(
        "Sesi Dibuka",
        `Kode manual: ${code}\n\nBagikan kode manual ke mahasiswa sekarang?`,
        [
          {
            text: "Salin Kode",
            onPress: () => {
              void Clipboard.setStringAsync(code);
              Alert.alert("Tersalin", "Kode manual berhasil disalin.");
            },
          },
          {
            text: "Share",
            onPress: () => {
              void handleShareSession(cleanCourse, cleanClass, code);
            },
          },
          { text: "Nanti Saja", style: "cancel" },
        ],
      );
    } finally {
      setIsCreatingSession(false);
    }
  };

  const handleShareSession = async (course: string, kelas: string, code: string) => {
    const message =
      `ABSENSI KULIAH\n\n` +
      `Mata kuliah: ${course}\n` +
      `Kelas: ${kelas}\n` +
      `Kode manual: ${code}\n\n` +
      `Silakan buka menu Absensi di aplikasi lalu masukkan kode manual ini.`;
    if (Platform.OS === 'web') {
      await Clipboard.setStringAsync(message);
      Alert.alert("Tersalin", "Pesan telah disalin ke clipboard.");
    } else {
      await Share.share({ message });
    }
  };


  return (
    <AdminShell
      eyebrow="PANEL DOSEN"
      title="Sistem Presensi Digital"
      subtitle="Kelola kehadiran mahasiswa secara real-time melalui QR atau Kode unik."
      metrics={[
        { label: "Sesi Aktif", value: `${activeSessions.length}` },
        { label: "Riwayat", value: `${historySessions.length}` },
      ]}
    >
      <TouchableOpacity
        style={styles.toggleFormBtn}
        onPress={() => setShowForm(!showForm)}
      >
        <Ionicons name={showForm ? "close-circle-outline" : "add-circle-outline"} size={20} color={COLORS.cream} />
        <ThemedText style={styles.primaryBtnText}>{showForm ? "Batal Buka Sesi" : "Buka Sesi Presensi Baru"}</ThemedText>
      </TouchableOpacity>

      {showForm && (
        <View style={styles.formCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Detail Sesi Perkuliahan</ThemedText>
          
          <ThemedText style={styles.label}>Pilih Mata Kuliah:</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8, marginBottom: 10}}>
            {myCourses.map(c => (
              <TouchableOpacity key={c} style={[styles.chip, courseName === c && styles.chipActive]} onPress={() => setCourseName(c)}>
                <ThemedText style={[styles.chipText, courseName === c && styles.chipTextActive]}>{c}</ThemedText>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput value={className} onChangeText={setClassName} style={styles.input} placeholder="Kelas (Contoh: TI 4B)" placeholderTextColor={COLORS.textGray}/>
          
          <View style={styles.row}>
            <View style={{flex: 2}}>
                <ThemedText style={styles.label}>Tanggal:</ThemedText>
                <TextInput value={sessionDate} onChangeText={setSessionDate} style={styles.input} placeholder="YYYY-MM-DD" />
            </View>
            <View style={{flex: 1}}>
                <ThemedText style={styles.label}>Mulai:</ThemedText>
                <TextInput value={startTime} onChangeText={setStartTime} style={styles.input} placeholder="HH:MM" />
            </View>
            <View style={{flex: 1}}>
                <ThemedText style={styles.label}>Selesai:</ThemedText>
                <TextInput value={endTime} onChangeText={setEndTime} style={styles.input} placeholder="HH:MM" />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, isCreatingSession && styles.disabledBtn]}
            onPress={() => void handleCreateSession()}
            disabled={isCreatingSession}
          >
            <ThemedText style={styles.primaryBtnText}>
              {isCreatingSession ? "Membuat Sesi..." : "Generate Kode & QR"}
            </ThemedText>
          </TouchableOpacity>
        </View>
      )}

      {/* ACTIVE SESSIONS */}
      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Sesi Berjalan ({activeSessions.length})</ThemedText>
        {activeSessions.length === 0 && <ThemedText style={styles.emptyText}>Tidak ada sesi presensi yang aktif.</ThemedText>}
        {activeSessions.map(s => (
          <View key={s.id} style={[styles.sessionCard, selectedSessionId === s.id && styles.activeBorder]}>
            <View style={styles.rowBetween}>
              <View>
                <ThemedText style={styles.studentName}>{s.courseName}</ThemedText>
                <ThemedText style={styles.reviewMeta}>Kelas {s.className} • Kode: {s.code}</ThemedText>
              </View>
              <TouchableOpacity
                style={styles.iconActionBtn}
                onPress={() => void handleShareSession(s.courseName, s.className, s.code)}
              >
                <Ionicons name="share-social-outline" size={24} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.qrContainer} onPress={() => setSelectedSessionId(selectedSessionId === s.id ? null : s.id)}>
              <QRCode value={s.qrPayload ?? s.code} size={150} />
              <ThemedText style={styles.tapText}>Ketuk untuk lihat kehadiran</ThemedText>
            </TouchableOpacity>

            <View style={styles.manualCodeCard}>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.manualCodeLabel}>Kode Manual</ThemedText>
                <ThemedText selectable style={styles.manualCodeValue}>{s.code}</ThemedText>
              </View>
              <TouchableOpacity
                style={styles.copyCodeBtn}
                onPress={() => {
                  void Clipboard.setStringAsync(s.code);
                  Alert.alert("Tersalin", `Kode ${s.code} berhasil disalin.`);
                }}
              >
                <Ionicons name="copy-outline" size={16} color={COLORS.primary} />
                <ThemedText style={styles.copyCodeText}>Salin</ThemedText>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.closeBtn} onPress={() => void closeAttendanceSession(s.id)}>
              <ThemedText style={styles.closeBtnText}>Tutup Sesi & Simpan</ThemedText>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* REALTIME REKAP */}
      {selectedSession && (
          <View style={styles.listCard}>
              <View style={styles.rowBetween}>
                  <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Kehadiran Sesi: {selectedSession.className}</ThemedText>
                  <TouchableOpacity onPress={() => setSelectedSessionId(null)}><Ionicons name="close" size={20}/></TouchableOpacity>
              </View>
              {selectedRoster.map(({student, record}) => (
                  <View key={student.id} style={[styles.studentRow, !record && styles.alfaRow]}>
                      <ThemedText style={styles.studentName}>{student.name}</ThemedText>
                      <View style={[styles.badge, {backgroundColor: record ? recordBadge(record.status).bg : '#FEE2E2'}]}>
                          <ThemedText style={{fontSize: 10, fontWeight: '800', color: record ? recordBadge(record.status).text : COLORS.danger}}>
                            {record ? recordBadge(record.status).label : "ALFA"}
                          </ThemedText>
                      </View>
                  </View>
              ))}
          </View>
      )}

      {/* HISTORY DOSEN */}
      <View style={styles.listCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Riwayat Pertemuan Anda</ThemedText>
          {historySessions.length === 0 && <ThemedText style={styles.emptyText}>Belum ada riwayat pertemuan.</ThemedText>}
          {historySessions.map(s => (
              <TouchableOpacity key={s.id} style={styles.historyItem} onPress={() => setSelectedSessionId(s.id)}>
                  <View style={{flex: 1}}>
                    <ThemedText style={styles.historyTextMain}>{s.courseName} - {s.className}</ThemedText>
                    <ThemedText style={styles.historyTextSub}>{formatDateTime(s.startsAt)}</ThemedText>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textGray}/>
              </TouchableOpacity>
          ))}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  formCard: { backgroundColor: '#FFF', padding: 16, borderRadius: 20, gap: 10, ...CARD_SHADOW },
  listCard: { backgroundColor: '#FFF', padding: 16, borderRadius: 20, gap: 12, marginTop: 15, ...CARD_SHADOW },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textDark },
  label: { fontSize: 12, color: COLORS.textGray, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, backgroundColor: COLORS.surfaceAlt, color: COLORS.textDark },
  row: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toggleFormBtn: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 5 },
  primaryBtn: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 14, alignItems: 'center', marginTop: 10 },
  primaryBtnText: { color: '#FFF', fontWeight: '700' },
  sessionCard: { padding: 16, backgroundColor: '#F8FAFC', borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, gap: 12 },
  activeBorder: { borderColor: COLORS.primary, borderWidth: 2 },
  qrContainer: { alignItems: 'center', backgroundColor: '#FFF', padding: 20, borderRadius: 16, ...CARD_SHADOW },
  tapText: { fontSize: 10, color: COLORS.textGray, marginTop: 10, fontStyle: 'italic' },
  manualCodeCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  manualCodeLabel: { fontSize: 11, color: COLORS.textGray, fontWeight: '600' },
  manualCodeValue: { marginTop: 4, fontSize: 18, color: COLORS.primary, fontWeight: '800', letterSpacing: 1.1 },
  copyCodeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: '#EEF4FF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  copyCodeText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  iconActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF4FF',
  },
  closeBtn: { padding: 12, borderColor: COLORS.danger, borderWidth: 1, borderRadius: 12 },
  closeBtnText: { color: COLORS.danger, textAlign: 'center', fontWeight: '700', fontSize: 13 },
  disabledBtn: { opacity: 0.7 },
  studentName: { fontSize: 14, fontWeight: '700' },
  reviewMeta: { fontSize: 12, color: COLORS.textGray, marginTop: 2 },
  studentRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#F0FDF4', borderRadius: 12, marginBottom: 6 },
  alfaRow: { backgroundColor: '#FFF5F5' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  historyItem: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: COLORS.surfaceAlt, borderRadius: 14, marginBottom: 6 },
  historyTextMain: { fontSize: 13, fontWeight: '700' },
  historyTextSub: { fontSize: 11, color: COLORS.textGray },
  emptyText: { textAlign: 'center', color: COLORS.textGray, fontSize: 13, padding: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, color: COLORS.textDark },
  chipTextActive: { color: '#FFF' },
});
