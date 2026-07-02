import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { useProfileImage } from "@/context/profile-image-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from "react-native";

const COLORS = {
  primary: "#0038D3",
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#F1F5F9",
  danger: "#EF4444",
};

export default function ProfileScreen() {
  const router = useRouter();
  const {
    session,
    isBiometricEnabled,
    setBiometricEnabled,
    logout,
    tasks,
    submissions,
    leaveRequests,
    attendanceSessions,
    readMaterialIds,
    materials,
  } = useAuth();
  const { resolvedProfileImageUri } = useProfileImage();

  const accountSummary = useMemo(() => {
    const pendingTasks = submissions.filter(
      (item) =>
        item.studentNim === session?.nim && item.status === "submitted",
    ).length;
    const pendingLeave = leaveRequests.filter(
      (item) => item.studentNim === session?.nim && item.status === "pending",
    ).length;
    const activeAttendance = attendanceSessions.filter(
      (item) =>
        item.status === "active" &&
        item.className.trim().toUpperCase() ===
          session?.className?.trim().toUpperCase(),
    ).length;

    return [
      `Tugas aktif: ${tasks.length}`,
      `Review tugas menunggu: ${pendingTasks}`,
      `Pengajuan izin pending: ${pendingLeave}`,
      `Sesi absensi aktif: ${activeAttendance}`,
      `Materi selesai: ${readMaterialIds.length}/${materials.length}`,
    ].join("\n");
  }, [
    attendanceSessions,
    leaveRequests,
    materials.length,
    readMaterialIds.length,
    session?.className,
    session?.nim,
    submissions,
    tasks.length,
  ]);

  const toggleBiometric = async (value: boolean) => {
    const result = await setBiometricEnabled(value);
    if (!result.ok) {
      Alert.alert("Gagal", result.message);
      return;
    }
    Alert.alert("Info", result.message);
  };

  const openInfo = (title: string, message: string) => {
    router.push({ pathname: "/modal", params: { title, message } });
  };

  const handleLogout = () => {
    if (Platform.OS === "web" && typeof globalThis.confirm === "function") {
      const confirmed = globalThis.confirm(
        "Keluar Akun\n\nYakin ingin keluar dari akun ini?",
      );
      if (confirmed) {
        void logout();
      }
      return;
    }

    Alert.alert("Keluar Akun", "Yakin ingin keluar dari akun ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Keluar",
        style: "destructive",
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* --- SECTION 1: HEADER & AVATAR --- */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarWrapper}>
            <Image
              source={{
                uri: resolvedProfileImageUri,
              }}
              style={styles.avatar}
            />
            <TouchableOpacity
              style={styles.editBadge}
              onPress={() => router.push("/mahasiswa/profile/edit")}
            >
              <Ionicons name="camera" size={16} color={COLORS.white} />
            </TouchableOpacity>
          </View>
          <ThemedText type="defaultSemiBold" style={styles.userName}>
            {session?.name ?? "-"}
          </ThemedText>
          <ThemedText style={styles.userEmail}>
            NIM {session?.nim ?? "-"}
          </ThemedText>
        </View>

        {/* --- SECTION 2: PENGATURAN AKUN --- */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>Akun & Keamanan</ThemedText>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/mahasiswa/profile/edit")}
          >
            <View style={[styles.iconBox, { backgroundColor: "#EEF2FF" }]}>
              <Ionicons
                name="person-outline"
                size={20}
                color={COLORS.primary}
              />
            </View>
            <ThemedText style={styles.menuTitle}>Edit Foto Profil</ThemedText>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={COLORS.textGray}
            />
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={[styles.iconBox, { backgroundColor: "#F0FDF4" }]}>
              <Ionicons name="finger-print-outline" size={20} color="#16A34A" />
            </View>
            <View style={{ flex: 1, marginLeft: 15 }}>
              <ThemedText style={styles.menuTitle}>Login Biometrik</ThemedText>
              <ThemedText style={styles.menuSub}>
                FaceID atau Fingerprint
              </ThemedText>
            </View>
            <Switch
              value={isBiometricEnabled}
              onValueChange={toggleBiometric}
              trackColor={{ false: "#CBD5E1", true: COLORS.primary }}
            />
          </View>
        </View>

        {/* --- SECTION 3: PENGATURAN APLIKASI --- */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>Aplikasi</ThemedText>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/mahasiswa/settings")}
          >
            <View style={[styles.iconBox, { backgroundColor: "#EEF2FF" }]}>
              <Ionicons
                name="settings-outline"
                size={20}
                color={COLORS.primary}
              />
            </View>
            <ThemedText style={styles.menuTitle}>Pengaturan</ThemedText>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={COLORS.textGray}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => openInfo("Ringkasan Akun", accountSummary)}
          >
            <View style={[styles.iconBox, { backgroundColor: "#FFF7ED" }]}>
              <Ionicons
                name="notifications-outline"
                size={20}
                color="#C2410C"
              />
            </View>
            <ThemedText style={styles.menuTitle}>Ringkasan Aktivitas</ThemedText>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={COLORS.textGray}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/mahasiswa/privacy-policy")}
          >
            <View style={[styles.iconBox, { backgroundColor: "#F1F5F9" }]}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={COLORS.textGray}
              />
            </View>
            <ThemedText style={styles.menuTitle}>Kebijakan Privasi</ThemedText>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={COLORS.textGray}
            />
          </TouchableOpacity>
        </View>

        {/* --- SECTION 4: LOGOUT --- */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
          <ThemedText style={styles.logoutText}>Keluar Akun</ThemedText>
        </TouchableOpacity>

        <View style={{ height: 120 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  // Header
  profileHeader: {
    alignItems: "center",
    paddingTop: 80,
    paddingBottom: 30,
    backgroundColor: COLORS.white,
  },
  avatarWrapper: { position: "relative", marginBottom: 15 },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: COLORS.border,
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  userName: { fontSize: 20, color: COLORS.textDark },
  userEmail: { fontSize: 14, color: COLORS.textGray, marginTop: 4 },

  // Menu Section
  section: { marginTop: 25, paddingHorizontal: 20 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textGray,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 15,
    marginLeft: 5,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 20,
    marginBottom: 10,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  menuTitle: {
    flex: 1,
    marginLeft: 15,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textDark,
  },
  menuSub: { fontSize: 12, color: COLORS.textGray, marginTop: 2 },

  // Logout
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 40,
    paddingVertical: 15,
  },
  logoutText: { color: COLORS.danger, fontWeight: "700", fontSize: 16 },
});
