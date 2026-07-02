import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { type SubmissionStatus, useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const statusBadgeStyle = (status: SubmissionStatus) => {
  if (status === "reviewed") {
    return { bg: "#DCFCE7", text: COLORS.success, label: "DITERIMA" };
  }
  if (status === "rejected") {
    return { bg: "#FEE2E2", text: COLORS.danger, label: "DITOLAK" };
  }
  return { bg: "#FEF3C7", text: COLORS.warning, label: "MENUNGGU" };
};

export default function AdminTugasScreen() {
  const { isHydrated, session, tasks, submissions } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isHydrated) {
      if (!session) {
        router.replace("/login");
      } else if (session.role !== "admin") {
        router.replace("/dosen/tugas");
      }
    }
  }, [isHydrated, router, session]);

  const activeTasks = useMemo(
    () =>
      [...tasks]
        .filter((item) => item.isActive)
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()),
    [tasks],
  );

  const pendingCount = useMemo(
    () => submissions.filter((item) => item.status === "submitted").length,
    [submissions],
  );

  const handleOpenDrive = async (url: string) => {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Gagal", "Link Google Drive tidak valid.");
      return;
    }
    await Linking.openURL(url);
  };

  if (!isHydrated || !session || session.role !== "admin") {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <AdminShell
      eyebrow="PANEL ADMIN"
      title="Monitoring Tugas Seluruh Dosen"
      subtitle="Admin utama hanya memantau daftar tugas dan status pengumpulan mahasiswa."
      metrics={[
        { label: "Total Tugas", value: `${activeTasks.length} item` },
        { label: "Menunggu Review", value: `${pendingCount} item` },
      ]}
    >
      <View style={styles.infoCard}>
        <Ionicons name="eye-outline" size={20} color={COLORS.primary} />
        <View style={{ flex: 1 }}>
          <ThemedText type="defaultSemiBold" style={styles.infoTitle}>
            Mode Monitoring
          </ThemedText>
          <ThemedText style={styles.infoText}>
            Admin tidak bisa menambah, mengubah, menghapus, atau mereview tugas dari halaman ini. Semua aksi akademik dilakukan oleh dosen.
          </ThemedText>
        </View>
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Daftar Tugas Aktif ({activeTasks.length})
        </ThemedText>
        {activeTasks.length === 0 ? (
          <ThemedText style={styles.emptyText}>Belum ada tugas aktif.</ThemedText>
        ) : (
          activeTasks.map((task) => (
            <View key={task.id} style={styles.assignmentCard}>
              <View style={styles.assignmentIcon}>
                <Ionicons name="document-text-outline" size={18} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.itemTitle}>{task.title}</ThemedText>
                <ThemedText style={styles.itemMeta}>{task.courseName}</ThemedText>
                <ThemedText style={styles.itemMeta}>
                  Deadline: {new Date(task.dueAt).toLocaleString("id-ID")}
                </ThemedText>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Global Submissions ({submissions.length})
        </ThemedText>
        {submissions.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Belum ada mahasiswa yang mengumpulkan tugas.
          </ThemedText>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.submissionList}>
              {submissions.map((item) => {
                const badge = statusBadgeStyle(item.status);
                return (
                  <View key={item.id} style={styles.submissionCard}>
                    <View style={styles.submissionHeader}>
                      <View style={{ flex: 1 }}>
                        <ThemedText style={styles.itemTitle}>{item.studentName}</ThemedText>
                        <ThemedText style={styles.itemMeta}>
                          {item.studentNim} • {item.taskTitle}
                        </ThemedText>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <ThemedText style={[styles.statusText, { color: badge.text }]}>
                          {badge.label}
                        </ThemedText>
                      </View>
                    </View>

                    <ThemedText style={styles.itemMeta}>
                      Dikirim: {new Date(item.submittedAt).toLocaleString("id-ID")}
                    </ThemedText>

                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() => void handleOpenDrive(item.driveLink)}
                    >
                      <Ionicons name="open-outline" size={14} color={COLORS.primary} />
                      <ThemedText style={styles.secondaryBtnText}>Buka Link Drive</ThemedText>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, justifyContent: "center", alignItems: "center" },
  infoCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    backgroundColor: "#F7FAFF",
    padding: 16,
    gap: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    ...CARD_SHADOW,
  },
  infoTitle: { color: COLORS.textDark, fontSize: 15 },
  infoText: { marginTop: 4, color: COLORS.textGray, lineHeight: 20, fontSize: 13 },
  listCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
    marginBottom: 16,
  },
  sectionTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: "700", marginBottom: 4 },
  assignmentCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F7FAFF",
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  assignmentIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  submissionList: { gap: 12 },
  submissionCard: {
    width: 300,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    backgroundColor: COLORS.surfaceAlt,
    gap: 10,
  },
  submissionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  itemTitle: { color: COLORS.textDark, fontWeight: "700" },
  itemMeta: { marginTop: 4, color: COLORS.textGray, fontSize: 12 },
  statusBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  statusText: { fontSize: 10, fontWeight: "800" },
  secondaryBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 9,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F7FAFF",
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 12 },
  emptyText: { color: COLORS.textGray, textAlign: "center", paddingVertical: 20 },
});
