import { ThemedText } from "@/components/themed-text";
import { useAppPreferences } from "@/context/app-preferences-context";
import { useAuth } from "@/context/auth-context";
import { ensureNotificationPermission } from "@/lib/notifications";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import React from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from "react-native";

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
  primary: "#0038D3",
};

export default function SettingsScreen() {
  const { isHydrated, session, requestPasswordReset } = useAuth();
  const {
    themePreference,
    language,
    notificationsEnabled,
    setThemePreference,
    setLanguage,
    setNotificationsEnabled,
  } = useAppPreferences();

  if (!isHydrated) return null;
  if (!session) return <Redirect href="/login" />;

  const toggleNotifications = async (value: boolean) => {
    if (value) {
      const granted = await ensureNotificationPermission();
      if (!granted) {
        Alert.alert("Gagal", "Izin notifikasi belum diberikan.");
        return;
      }
    }
    await setNotificationsEnabled(value);
  };

  const handleResetPassword = async () => {
    if (!session.email) {
      Alert.alert(
        "Tidak Tersedia",
        "Akun ini belum menggunakan email kampus. Gunakan reset password dari halaman login akun kampus.",
      );
      return;
    }
    const result = await requestPasswordReset(session.email);
    Alert.alert(result.ok ? "Berhasil" : "Gagal", result.message);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <ThemedText type="defaultSemiBold" style={styles.title}>
          Pengaturan Aplikasi
        </ThemedText>
        <ThemedText style={styles.subtitle}>
          Atur tema, bahasa, notifikasi, dan akses akun kampus.
        </ThemedText>
      </View>

      <View style={styles.card}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Tema
        </ThemedText>
        <View style={styles.row}>
          {(["system", "light", "dark"] as const).map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.chip, themePreference === item && styles.chipActive]}
              onPress={() => void setThemePreference(item)}
            >
              <ThemedText
                style={[styles.chipText, themePreference === item && styles.chipTextActive]}
              >
                {item === "system" ? "System" : item === "light" ? "Light" : "Dark"}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Bahasa
        </ThemedText>
        <View style={styles.row}>
          {(["id", ] as const).map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.chip, language === item && styles.chipActive]}
              onPress={() => void setLanguage(item)}
            >
              <ThemedText
                style={[styles.chipText, language === item && styles.chipTextActive]}
              >
                {item === "id" ? "Indonesia" : "English"}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
              Notifikasi Device
            </ThemedText>
            <ThemedText style={styles.subtitle}>
              Reminder tugas dan absensi akan dijadwalkan otomatis.
            </ThemedText>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={(value) => void toggleNotifications(value)}
            trackColor={{ false: "#CBD5E1", true: COLORS.primary }}
          />
        </View>
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => void handleResetPassword()}>
          <Ionicons name="key-outline" size={18} color={COLORS.primary} />
          <ThemedText style={styles.actionText}>Reset Password Akun</ThemedText>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, gap: 14, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  title: { fontSize: 22, color: COLORS.textDark },
  subtitle: { marginTop: 8, color: COLORS.textGray, lineHeight: 20 },
  sectionTitle: { color: COLORS.textDark, fontSize: 16 },
  row: { flexDirection: "row", gap: 10, marginTop: 12, flexWrap: "wrap" },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.white,
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: "#EFF6FF" },
  chipText: { color: COLORS.textGray, fontWeight: "600" },
  chipTextActive: { color: COLORS.primary },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
  },
  actionText: { color: COLORS.primary, fontWeight: "700" },
});
