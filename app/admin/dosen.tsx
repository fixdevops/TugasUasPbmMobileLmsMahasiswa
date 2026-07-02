import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import React, { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function AdminDosenScreen() {
  const {
    isHydrated,
    session,
    lecturers,
    addLecturer,
    removeLecturer,
    attendanceSessions,
    attendanceRecords,
  } = useAuth();
  const [name, setName] = useState("");
  const [nim, setNim] = useState("");
  const [coursesInput, setCoursesInput] = useState("");

  const totalCourses = useMemo(
    () =>
      new Set(
        lecturers
          .flatMap((item) => item.teachingCourses)
          .map((item) => item.trim())
          .filter(Boolean),
      ).size,
    [lecturers],
  );

  // Hitung statistik absensi per dosen
  const lecturerStatsMap = useMemo(() => {
    const map: Record<
      string,
      { totalSessions: number; totalPresence: number; lastSession: string | null }
    > = {};
    for (const lec of lecturers) {
      const lecSessions = attendanceSessions.filter(
        (s) => s.createdBy === lec.id
      );
      const lecRecords = attendanceRecords.filter((r) =>
        lecSessions.some((s) => s.id === r.sessionId)
      );
      const lastSess = lecSessions
        .filter((s) => s.status === "closed")
        .sort(
          (a, b) =>
            new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()
        )[0];
      map[lec.id] = {
        totalSessions: lecSessions.filter((s) => s.status === "closed").length,
        totalPresence: lecRecords.length,
        lastSession: lastSess?.startsAt ?? null,
      };
    }
    return map;
  }, [lecturers, attendanceSessions, attendanceRecords]);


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
        text: "Lanjut",
        style: "destructive",
        onPress: () => {
          void onConfirm();
        },
      },
    ]);
  };

  const handleAddLecturer = async () => {
    const teachingCourses = coursesInput
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const result = await addLecturer({
      name,
      nim,
      teachingCourses,
    });
    if (!result.ok) {
      Alert.alert("Gagal", result.message);
      return;
    }

    Alert.alert("Berhasil", result.message);
    setName("");
    setNim("");
    setCoursesInput("");
  };

  const handleDeleteLecturer = (id: string, label: string) => {
    confirmAction("Hapus Dosen", `Hapus data ${label}?`, async () => {
      await removeLecturer(id);
      Alert.alert("Berhasil", "Data dosen berhasil dihapus.");
    });
  };

  return (
    <AdminShell
      eyebrow="MANAJEMEN PENGGUNA"
      title="Manajemen Pengguna Dosen"
      subtitle="Kelola akun dosen dan mata kuliah yang diampu sebagai bagian dari kontrol pengguna oleh admin."
      metrics={[
        { label: "Akun Dosen", value: `${lecturers.length} akun` },
        { label: "Mata Kuliah", value: `${totalCourses} matkul` },
      ]}
    >
      <View style={styles.formCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Tambah Dosen
        </ThemedText>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          placeholder="Nama dosen"
          placeholderTextColor={COLORS.textGray}
        />
        <TextInput
          value={nim}
          onChangeText={setNim}
          style={styles.input}
          placeholder="NIDN / NIP"
          placeholderTextColor={COLORS.textGray}
        />
        <TextInput
          value={coursesInput}
          onChangeText={setCoursesInput}
          style={styles.input}
          placeholder="Matkul dipisah koma (contoh: Mobile Programming, Basis Data)"
          placeholderTextColor={COLORS.textGray}
        />
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => void handleAddLecturer()}
        >
          <Ionicons name="school-outline" size={18} color={COLORS.cream} />
          <ThemedText style={styles.primaryBtnText}>Simpan Dosen</ThemedText>
        </TouchableOpacity>
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Daftar Dosen ({lecturers.length})
        </ThemedText>
        {lecturers.length === 0 ? (
          <ThemedText style={styles.emptyText}>Belum ada data dosen.</ThemedText>
        ) : null}
        {lecturers.map((lecturer) => {
          const stats = lecturerStatsMap[lecturer.id] ?? {
            totalSessions: 0,
            totalPresence: 0,
            lastSession: null,
          };
          return (
            <View key={lecturer.id} style={styles.itemRow}>
              <View style={styles.lecAvatarWrap}>
                <Ionicons name="school-outline" size={20} color={COLORS.success} />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.itemName}>{lecturer.name}</ThemedText>
                <ThemedText style={styles.itemInfo}>NIDN: {lecturer.nim}</ThemedText>
                <ThemedText style={styles.itemInfo}>
                  Matkul:{" "}
                  {lecturer.teachingCourses.length > 0
                    ? lecturer.teachingCourses.join(", ")
                    : "–"}
                </ThemedText>
                <View style={styles.lecStatsRow}>
                  <View style={styles.lecStatBadge}>
                    <ThemedText style={styles.lecStatNum}>{stats.totalSessions}</ThemedText>
                    <ThemedText style={styles.lecStatLabel}>Sesi</ThemedText>
                  </View>
                  <View style={[styles.lecStatBadge, { backgroundColor: "#DCFCE7" }]}>
                    <ThemedText style={[styles.lecStatNum, { color: COLORS.success }]}>
                      {stats.totalPresence}
                    </ThemedText>
                    <ThemedText style={[styles.lecStatLabel, { color: COLORS.success }]}>
                      Kehadiran
                    </ThemedText>
                  </View>
                  {stats.lastSession && (
                    <ThemedText style={styles.lastSessionText}>
                      Terakhir: {formatDateTime(stats.lastSession)}
                    </ThemedText>
                  )}
                </View>
              </View>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() =>
                  handleDeleteLecturer(lecturer.id, `${lecturer.name} (${lecturer.nim})`)
                }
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
    fontWeight: "600",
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
  primaryBtn: {
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  emptyText: { color: COLORS.textGray, fontSize: 13 },
  itemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
    backgroundColor: "#F7FAFF",
    borderLeftWidth: 3,
    borderLeftColor: COLORS.success,
  },
  lecAvatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  lecStatsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    flexWrap: "wrap",
    alignItems: "center",
  },
  lecStatBadge: {
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  lecStatNum: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.primary,
  },
  lecStatLabel: {
    fontSize: 10,
    color: COLORS.primary,
    fontWeight: "600",
  },
  lastSessionText: {
    fontSize: 10,
    color: COLORS.textGray,
    fontStyle: "italic",
  },
  itemName: { color: COLORS.textDark, fontWeight: "700", fontSize: 14 },
  itemInfo: { color: COLORS.textGray, marginTop: 2, fontSize: 12 },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FEF2F2",
    marginTop: 4,
  },
});
