import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { useProfileImage } from "@/context/profile-image-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  Layout,
} from "react-native-reanimated";

// --- Types & Interfaces ---
interface ScheduleItem {
  id: string;
  subject: string;
  room: string;
  dueAt: string;
  status: "Terkirim" | "Belum Dikerjakan" | "Lewat Deadline";
}

const normalizeTitle = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

const COLORS = {
  primary: "#0038D3",
  background: "#F8F9FA",
  white: "#FFFFFF",
  textMain: "#1A1A1A",
  textSecondary: "#7A7A7A",
  success: "#4CAF50",
  warning: "#FF9800",
  danger: "#FF5252",
  accent: "#EEF2FF",
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return "Selamat Pagi,";
  if (hour >= 11 && hour < 15) return "Selamat Siang,";
  if (hour >= 15 && hour < 18) return "Selamat Sore,";
  return "Selamat Malam,";
};

export default function HomeScreen() {
  const router = useRouter();
  const {
    isSyncingData,
    session,
    submissions,
    tasks,
    leaveRequests,
    attendanceSessions,
    attendanceRecords,
    readMaterialIds,
    materials,
    refreshData,
  } =
    useAuth();
  const { resolvedProfileImageUri } = useProfileImage();

  const handleReload = async () => {
    try {
      await refreshData();
    } catch {
      Alert.alert("Gagal", "Update terbaru belum bisa dimuat. Coba lagi sebentar.");
    }
  };

  const studentSubmissions = useMemo(
    () =>
      session
        ? submissions
            .filter(
              (item) =>
                item.studentId === session.id || item.studentNim === session.nim,
            )
            .sort((a, b) => {
              const dateA = new Date(a.updatedAt || a.submittedAt).getTime();
              const dateB = new Date(b.updatedAt || b.submittedAt).getTime();
              return dateB - dateA;
            })
        : [],
    [session, submissions],
  );

  const latestSubmissionByTitle = useMemo(() => {
    const map = new Map<string, (typeof studentSubmissions)[number]>();
    studentSubmissions.forEach((item) => {
      const key = normalizeTitle(item.taskTitle);
      if (!map.has(key)) {
        map.set(key, item);
      }
    });
    return map;
  }, [studentSubmissions]);

  const studentLeaveRequests = useMemo(
    () =>
      session
        ? leaveRequests.filter((item) => item.studentNim === session.nim)
        : [],
    [leaveRequests, session],
  );

  const studentAttendanceRecords = useMemo(
    () =>
      session
        ? attendanceRecords.filter(
            (item) =>
              item.studentId === session.id || item.studentNim === session.nim,
          )
        : [],
    [attendanceRecords, session],
  );

  const attendanceRate = useMemo(() => {
    if (!session?.className) return "0%";

    const classSessions = attendanceSessions.filter(
      (item) =>
        item.className.trim().toUpperCase() ===
          session.className?.trim().toUpperCase() &&
        new Date(item.startsAt).getTime() <= Date.now(),
    );

    if (classSessions.length === 0) return "0%";

    const attendedSessionIds = new Set(
      studentAttendanceRecords.map((item) => item.sessionId),
    );
    const percentage = Math.round(
      (attendedSessionIds.size / classSessions.length) * 100,
    );
    return `${percentage}%`;
  }, [attendanceSessions, session?.className, studentAttendanceRecords]);

  const schedules = useMemo<ScheduleItem[]>(
    () =>
      tasks
        .slice()
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
        .map((task) => {
          const submission = latestSubmissionByTitle.get(normalizeTitle(task.title));
          if (submission?.status === "reviewed" || submission?.status === "rejected") {
            return null;
          }

          const isOverdue =
            Date.now() > new Date(task.dueAt).getTime() &&
            submission?.status !== "submitted";
          const status: ScheduleItem["status"] =
            submission?.status === "submitted"
              ? "Terkirim"
              : isOverdue
                ? "Lewat Deadline"
                : "Belum Dikerjakan";

          return {
            id: task.id,
            subject: task.title,
            room: task.courseName,
            dueAt: task.dueAt,
            status,
          };
        })
        .filter((item): item is ScheduleItem => item !== null),
    [latestSubmissionByTitle, tasks],
  );

  const studentNotifications = useMemo(() => {
    const pendingTasks = schedules.filter(
      (item) => item.status === "Belum Dikerjakan",
    ).length;
    const overdueTasks = schedules.filter(
      (item) => item.status === "Lewat Deadline",
    ).length;
    const pendingLeave = studentLeaveRequests.filter(
      (item) => item.status === "pending",
    ).length;
    const activeAttendance = attendanceSessions.filter(
      (item) =>
        item.status === "active" &&
        item.className.trim().toUpperCase() ===
          session?.className?.trim().toUpperCase(),
    ).length;

    const items = [
      activeAttendance > 0
        ? `${activeAttendance} sesi absensi sedang aktif untuk kelas kamu.`
        : null,
      pendingTasks > 0 ? `${pendingTasks} tugas masih menunggu dikirim.` : null,
      overdueTasks > 0 ? `${overdueTasks} tugas sudah melewati deadline.` : null,
      pendingLeave > 0 ? `${pendingLeave} pengajuan izin masih diproses admin.` : null,
      readMaterialIds.length < materials.length
        ? `${materials.length - readMaterialIds.length} materi belum kamu tandai selesai.`
        : "Semua materi sudah kamu tandai selesai.",
    ].filter(Boolean);

    return items.length > 0
      ? items.join("\n\n")
      : "Semua aktivitas kamu saat ini sudah aman dan tidak ada notifikasi penting.";
  }, [
    attendanceSessions,
    materials.length,
    readMaterialIds.length,
    schedules,
    session?.className,
    studentLeaveRequests,
  ]);

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Terkirim":
        return { bg: "#E8F5E9", text: COLORS.success };
      case "Belum Dikerjakan":
        return { bg: "#FFEBEE", text: COLORS.danger };
      case "Lewat Deadline":
        return { bg: "#FFF4E5", text: COLORS.warning };
      default:
        return { bg: COLORS.accent, text: COLORS.primary };
    }
  };

  const openInfo = (title: string, message: string) => {
    router.push({ pathname: "/modal", params: { title, message } });
  };

  // --- Sub-Components ---
  const StatCard = ({ icon, value, label, delay }: any) => (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={styles.statCard}
    >
      <View style={styles.statIcon}>
        <Ionicons name={icon} size={20} color={COLORS.primary} />
      </View>
      <ThemedText type="defaultSemiBold" style={styles.statNumber}>
        {value}
      </ThemedText>
      <ThemedText style={styles.statLabel}>{label}</ThemedText>
    </Animated.View>
  );

  const SectionHeader = ({ title, link }: { title: string; link: any }) => (
    <View style={styles.sectionHeader}>
      <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
        {title}
      </ThemedText>
      <TouchableOpacity onPress={() => router.push(link)}>
        <ThemedText style={styles.seeAll}>Lihat Semua ›</ThemedText>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Section */}
      <Animated.View entering={FadeIn.duration(800)} style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatarContainer}>
            <Image
              source={{ uri: resolvedProfileImageUri }}
              style={styles.avatar}
            />
            <View style={styles.statusIndicator} />
          </View>
          <View style={styles.headerText}>
            <ThemedText style={styles.greetingText}>{getGreeting()}</ThemedText>
            <ThemedText type="defaultSemiBold" style={styles.nameText}>
              {session?.name ?? "-"}
            </ThemedText>
            <ThemedText style={styles.studentId}>
              {session?.nim ?? "-"} • {session?.className ?? "-"}
            </ThemedText>
          </View>
        </View>

        <TouchableOpacity
          style={styles.notificationButton}
          onPress={() => openInfo("Notifikasi", studentNotifications)}
        >
          <Ionicons
            name="notifications-outline"
            size={22}
            color={COLORS.primary}
          />
          <View style={styles.notificationDot} />
        </TouchableOpacity>
      </Animated.View>

      <TouchableOpacity
        activeOpacity={0.9}
        style={[styles.reloadBanner, isSyncingData && styles.reloadBannerDisabled]}
        onPress={() => void handleReload()}
        disabled={isSyncingData}
      >
        <View style={styles.reloadBannerIcon}>
          {isSyncingData ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Ionicons name="refresh-outline" size={20} color={COLORS.white} />
          )}
        </View>
        <View style={styles.reloadBannerTextWrap}>
          <ThemedText type="defaultSemiBold" style={styles.reloadBannerTitle}>
            {isSyncingData ? "Memperbarui data mahasiswa..." : "Reload Data Terbaru"}
          </ThemedText>
          <ThemedText style={styles.reloadBannerSub}>
            Tarik update terbaru dari dosen dan admin tanpa login ulang.
          </ThemedText>
        </View>
      </TouchableOpacity>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <StatCard
          delay={100}
          icon="checkmark-circle"
          value={attendanceRate}
          label="Hadir"
        />
        <StatCard
          delay={200}
          icon="document-text"
          value={String(studentLeaveRequests.length)}
          label="Izin"
        />
        <StatCard
          delay={300}
          icon="calendar"
          value={`${readMaterialIds.length}/${materials.length}`}
          label="Materi"
        />
      </View>

      {/* Main Action - Absen */}
      <Animated.View entering={FadeInDown.delay(400).duration(600)}>
        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.absenCard}
          onPress={() => router.push("/mahasiswa/attendance")}
        >
          <View style={styles.absenContent}>
            <View style={styles.absenIconContainer}>
              <Ionicons name="qr-code-outline" size={26} color={COLORS.white} />
            </View>
            <View>
              <ThemedText type="defaultSemiBold" style={styles.absenTitle}>
                Absen Sekarang
              </ThemedText>
              <ThemedText style={styles.absenSubtitle}>
                {new Date().toLocaleDateString("id-ID", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </ThemedText>
            </View>
          </View>
          <View style={styles.whiteCircle}>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
          </View>
        </TouchableOpacity>
      </Animated.View>

      {/* Tugas & Nilai Section */}
      <Animated.View entering={FadeInDown.delay(500)}>
        <SectionHeader title="Tugas & Nilai" link="/mahasiswa/tasks" />
      </Animated.View>

      {schedules.length === 0 ? (
        <View style={styles.emptyTaskCard}>
          <ThemedText style={styles.emptyTaskText}>
            Semua tugas di beranda sudah direview admin. Cek hasil lengkap di
            halaman Histori.
          </ThemedText>
        </View>
      ) : null}

      {schedules.map((item, index) => {
        const statusStyle = getStatusStyle(item.status);
        const isBelumDikerjakan = item.status === "Belum Dikerjakan";
        const dueDate = new Date(item.dueAt);
        const dueDateLabel = dueDate.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const dueTimeLabel = dueDate.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        });

        return (
          <Animated.View
            key={item.id}
            entering={FadeInRight.delay(600 + index * 100).duration(500)}
            layout={Layout.springify()}
            style={styles.scheduleItem}
          >
            <View style={styles.scheduleTime}>
              <ThemedText type="defaultSemiBold" style={styles.timeText}>
                {dueTimeLabel}
              </ThemedText>
              <View style={styles.timeDivider} />
              <ThemedText style={styles.timeRange}>{dueDateLabel}</ThemedText>
            </View>

            <View style={styles.scheduleContent}>
              <ThemedText type="defaultSemiBold" style={styles.subjectText}>
                {item.subject}
              </ThemedText>
              <ThemedText style={styles.roomText}>
                {item.room}
              </ThemedText>

              {/* Logika Tombol Kirim vs Badge Status */}
              {isBelumDikerjakan ? (
                <TouchableOpacity
                  style={styles.btnKirim}
                  onPress={() =>
                    router.push({
                      pathname: "/mahasiswa/tugas/kirim",
                      params: { title: item.subject, dueAt: item.dueAt },
                    })
                  }
                >
                  <Ionicons
                    name="cloud-upload-outline"
                    size={14}
                    color={COLORS.white}
                  />
                  <ThemedText style={styles.btnKirimText}>
                    Kirim Tugas
                  </ThemedText>
                </TouchableOpacity>
              ) : (
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: statusStyle.bg },
                  ]}
                >
                  <View
                    style={[styles.dot, { backgroundColor: statusStyle.text }]}
                  />
                  <ThemedText
                    style={[styles.statusText, { color: statusStyle.text }]}
                  >
                    {item.status}
                  </ThemedText>
                </View>
              )}
            </View>
          </Animated.View>
        );
      })}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// --- Sub-Components ---


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
    marginTop: 10,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  avatarContainer: { position: "relative", marginRight: 15 },
  avatar: { width: 56, height: 56, borderRadius: 18, backgroundColor: "#ddd" },
  statusIndicator: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.success,
    borderWidth: 2.5,
    borderColor: COLORS.white,
  },
  headerText: { flex: 1 },
  greetingText: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 2 },
  nameText: { fontSize: 18, color: COLORS.textMain, lineHeight: 22 },
  studentId: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "500",
    marginTop: 2,
  },
  notificationButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  notificationDot: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.danger,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  reloadBanner: {
    marginBottom: 18,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    elevation: 5,
  },
  reloadBannerDisabled: { opacity: 0.8 },
  reloadBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  reloadBannerTextWrap: { flex: 1 },
  reloadBannerTitle: { color: COLORS.white, fontSize: 15 },
  reloadBannerSub: {
    marginTop: 2,
    color: "rgba(255,255,255,0.82)",
    fontSize: 12,
    lineHeight: 18,
  },
  statsRow: { flexDirection: "row", gap: 12, marginBottom: 24 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingVertical: 20,
    paddingHorizontal: 10,
    borderRadius: 20,
    alignItems: "center",
    elevation: 4,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  statNumber: { fontSize: 20, color: COLORS.textMain },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  absenCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 8,
    marginBottom: 30,
  },
  absenContent: { flexDirection: "row", alignItems: "center", gap: 15 },
  absenIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  absenTitle: { color: COLORS.white, fontSize: 18 },
  absenSubtitle: { color: "rgba(255,255,255,0.7)", fontSize: 12, marginTop: 2 },
  whiteCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  sectionTitle: { fontSize: 19, color: COLORS.textMain },
  seeAll: { color: COLORS.primary, fontSize: 14, fontWeight: "700" },
  scheduleItem: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 16,
    flexDirection: "row",
    marginBottom: 14,
    elevation: 3,
  },
  scheduleTime: {
    paddingRight: 18,
    borderRightWidth: 1,
    borderRightColor: "#F0F0F0",
    justifyContent: "center",
    alignItems: "center",
    minWidth: 75,
  },
  timeText: { fontSize: 16, color: COLORS.primary },
  timeDivider: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#DDD",
    marginVertical: 4,
  },
  timeRange: { fontSize: 12, color: COLORS.textSecondary },
  scheduleContent: { flex: 1, paddingLeft: 18 },
  subjectText: { fontSize: 16, color: COLORS.textMain, marginBottom: 4 },
  roomText: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 10 },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  // Gaya baru untuk tombol Kirim
  btnKirim: {
    backgroundColor: COLORS.danger,
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    elevation: 2,
  },
  btnKirimText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  emptyTaskCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  emptyTaskText: {
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});
