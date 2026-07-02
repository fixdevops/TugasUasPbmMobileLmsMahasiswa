import { ThemedText } from "@/components/themed-text";
import { type SubmissionStatus, useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

const COLORS = {
  primary: "#0038D3",
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
};

const normalizeTitle = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

export default function StudentTaskHistoryScreen() {
  const {
    isHydrated,
    isSyncingData,
    session,
    submissions,
    tasks,
    lecturers,
    refreshData,
  } = useAuth();
  const [selectedLecturer, setSelectedLecturer] = useState("Semua Dosen");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleReload = async () => {
    try {
      await refreshData();
    } catch {
      Alert.alert("Gagal", "Riwayat terbaru belum bisa dimuat. Coba lagi sebentar.");
    }
  };

  const studentHistory = useMemo(() => {
    if (!session) return [];

    return submissions
      .filter(
        (item) =>
          item.studentId === session.id || item.studentNim === session.nim,
      )
      .sort((a, b) => {
        const dateA = new Date(a.updatedAt || a.submittedAt).getTime();
        const dateB = new Date(b.updatedAt || b.submittedAt).getTime();
        return dateB - dateA;
      });
  }, [session, submissions]);

  const taskByTitle = useMemo(() => {
    const map = new Map<string, (typeof tasks)[number]>();
    tasks.forEach((item) => {
      map.set(normalizeTitle(item.title), item);
    });
    return map;
  }, [tasks]);

  const lecturerByCourse = useMemo(() => {
    const map = new Map<string, string>();
    lecturers.forEach((lecturer) => {
      lecturer.teachingCourses.forEach((courseName) => {
        const key = courseName.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, lecturer.name);
        }
      });
    });
    return map;
  }, [lecturers]);

  const enrichedHistory = useMemo(() => {
    return studentHistory.map((item) => {
      const relatedTask = taskByTitle.get(normalizeTitle(item.taskTitle));
      const courseName = relatedTask?.courseName ?? "-";
      const lecturerName =
        lecturerByCourse.get(courseName.trim().toLowerCase()) || "Dosen tidak diketahui";

      return {
        ...item,
        courseName,
        lecturerName,
      };
    });
  }, [lecturerByCourse, studentHistory, taskByTitle]);

  const lecturerOptions = useMemo(() => {
    const names = new Set<string>();
    enrichedHistory.forEach((item) => {
      names.add(item.lecturerName);
    });
    return ["Semua Dosen", ...Array.from(names).sort((a, b) => a.localeCompare(b, "id"))];
  }, [enrichedHistory]);

  const filteredHistory = useMemo(() => {
    if (selectedLecturer === "Semua Dosen") {
      return enrichedHistory;
    }

    return enrichedHistory.filter((item) => item.lecturerName === selectedLecturer);
  }, [enrichedHistory, selectedLecturer]);

  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const statusStyle = (status: SubmissionStatus) => {
    if (status === "reviewed") {
      return { bg: "#DCFCE7", text: COLORS.success, label: "DITERIMA" };
    }
    if (status === "rejected") {
      return { bg: "#FEE2E2", text: COLORS.danger, label: "DITOLAK" };
    }
    return { bg: "#FEF3C7", text: COLORS.warning, label: "MENUNGGU" };
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
          History Tugas
        </ThemedText>
        <ThemedText style={styles.headerSub}>
          Lihat tugas yang sudah kamu kerjakan, nilai, dan feedback dari dosen.
        </ThemedText>

        <TouchableOpacity
          activeOpacity={0.88}
          style={[styles.reloadButton, isSyncingData && styles.reloadButtonDisabled]}
          onPress={() => void handleReload()}
          disabled={isSyncingData}
        >
          {isSyncingData ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
          )}
          <ThemedText type="defaultSemiBold" style={styles.reloadButtonText}>
            {isSyncingData ? "Memuat update..." : "Reload Histori"}
          </ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.filterTrigger}
          onPress={() => setIsDropdownOpen((value) => !value)}
        >
          <View style={styles.filterTextWrap}>
            <ThemedText style={styles.filterLabel}>Filter Dosen</ThemedText>
            <ThemedText type="defaultSemiBold" style={styles.filterValue}>
              {selectedLecturer}
            </ThemedText>
          </View>
          <Ionicons
            name={isDropdownOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={COLORS.textGray}
          />
        </TouchableOpacity>

        {isDropdownOpen ? (
          <View style={styles.dropdownList}>
            {lecturerOptions.map((lecturerName) => {
              const isActive = lecturerName === selectedLecturer;
              return (
                <TouchableOpacity
                  key={lecturerName}
                  style={[
                    styles.dropdownItem,
                    isActive && styles.dropdownItemActive,
                  ]}
                  onPress={() => {
                    setSelectedLecturer(lecturerName);
                    setIsDropdownOpen(false);
                  }}
                >
                  <ThemedText
                    style={[
                      styles.dropdownItemText,
                      isActive && styles.dropdownItemTextActive,
                    ]}
                  >
                    {lecturerName}
                  </ThemedText>
                  {isActive ? (
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {enrichedHistory.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="clipboard-outline" size={56} color={COLORS.textGray} />
            <ThemedText type="defaultSemiBold" style={styles.emptyTitle}>
              Belum ada histori tugas
            </ThemedText>
            <ThemedText style={styles.emptyText}>
              Tugas yang sudah kamu kirim akan muncul di halaman ini.
            </ThemedText>
          </View>
        ) : filteredHistory.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="person-outline" size={56} color={COLORS.textGray} />
            <ThemedText type="defaultSemiBold" style={styles.emptyTitle}>
              Tidak ada data
            </ThemedText>
            <ThemedText style={styles.emptyText}>
              Belum ada histori tugas dari {selectedLecturer.toLowerCase()}.
            </ThemedText>
          </View>
        ) : (
          filteredHistory.map((item, index) => {
            const badge = statusStyle(item.status);

            return (
              <Animated.View
                key={item.id}
                entering={FadeInDown.delay(index * 70)}
                style={styles.cardWrap}
              >
                <View style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <ThemedText type="defaultSemiBold" style={styles.taskTitle}>
                        {item.taskTitle}
                      </ThemedText>
                      <ThemedText style={styles.courseName}>{item.courseName}</ThemedText>
                      <ThemedText style={styles.lecturerName}>
                        Dosen: {item.lecturerName}
                      </ThemedText>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                      <ThemedText style={[styles.statusText, { color: badge.text }]}>
                        {badge.label}
                      </ThemedText>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons name="calendar-outline" size={14} color={COLORS.textGray} />
                      <ThemedText style={styles.metaText}>
                        {new Date(item.submittedAt).toLocaleString("id-ID")}
                      </ThemedText>
                    </View>
                    <View style={styles.metaItem}>
                      <Ionicons name="link-outline" size={14} color={COLORS.textGray} />
                      <ThemedText numberOfLines={1} style={styles.linkText}>
                        {item.driveLink}
                      </ThemedText>
                    </View>
                  </View>

                  <View style={styles.scoreRow}>
                    <View style={styles.scoreCard}>
                      <ThemedText style={styles.scoreLabel}>Nilai</ThemedText>
                      <ThemedText type="defaultSemiBold" style={styles.scoreValue}>
                        {item.score !== null ? item.score : "-"}
                      </ThemedText>
                    </View>
                    <View style={styles.scoreCard}>
                      <ThemedText style={styles.scoreLabel}>Status Review</ThemedText>
                      <ThemedText type="defaultSemiBold" style={styles.scoreValue}>
                        {item.status === "reviewed"
                          ? "Sudah"
                          : item.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu"}
                      </ThemedText>
                    </View>
                  </View>

                  {item.reviewNote ? (
                    <View style={styles.feedbackBox}>
                      <ThemedText type="defaultSemiBold" style={styles.feedbackTitle}>
                        Feedback Dosen
                      </ThemedText>
                      <ThemedText style={styles.feedbackText}>
                        {item.reviewNote}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              </Animated.View>
            );
          })
        )}

        <View style={{ height: 96 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 18,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 22, color: COLORS.textDark },
  headerSub: { marginTop: 4, fontSize: 13, color: COLORS.textGray, lineHeight: 20 },
  reloadButton: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  reloadButtonDisabled: { opacity: 0.75 },
  reloadButtonText: { color: COLORS.primary, fontSize: 13 },
  filterTrigger: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: "#F8FAFF",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  filterTextWrap: { flex: 1 },
  filterLabel: { fontSize: 11, color: COLORS.textGray, marginBottom: 3 },
  filterValue: { fontSize: 14, color: COLORS.textDark },
  dropdownList: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  dropdownItemActive: { backgroundColor: "#EFF6FF" },
  dropdownItemText: { flex: 1, color: COLORS.textDark, fontSize: 13 },
  dropdownItemTextActive: { color: COLORS.primary, fontWeight: "700" },
  scrollContent: { padding: 20 },
  cardWrap: { marginBottom: 14 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  taskTitle: { fontSize: 16, color: COLORS.textDark },
  courseName: { marginTop: 4, color: COLORS.primary, fontSize: 12, fontWeight: "600" },
  lecturerName: { marginTop: 4, color: COLORS.textGray, fontSize: 12 },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: { fontSize: 10, fontWeight: "800" },
  metaRow: { marginTop: 12, gap: 8 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { color: COLORS.textGray, fontSize: 12 },
  linkText: { flex: 1, color: COLORS.primary, fontSize: 12 },
  scoreRow: { marginTop: 14, flexDirection: "row", gap: 10 },
  scoreCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F8FAFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  scoreLabel: { color: COLORS.textGray, fontSize: 11 },
  scoreValue: { marginTop: 4, color: COLORS.textDark, fontSize: 15 },
  feedbackBox: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F8FAFF",
    padding: 12,
  },
  feedbackTitle: { color: COLORS.textDark, fontSize: 12 },
  feedbackText: { marginTop: 6, color: COLORS.textGray, fontSize: 12, lineHeight: 18 },
  emptyState: {
    marginTop: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  emptyTitle: { marginTop: 12, fontSize: 18, color: COLORS.textDark },
  emptyText: {
    marginTop: 8,
    textAlign: "center",
    color: COLORS.textGray,
    lineHeight: 21,
  },
});
