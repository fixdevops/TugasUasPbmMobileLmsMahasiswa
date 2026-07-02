import { ThemedText } from "@/components/themed-text";
import { useAuth, type CourseMaterial } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const COLORS = {
  primary: "#0038D3",
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
  success: "#16A34A",
};

export default function MaterialDetailScreen() {
  const { isHydrated, session, readMaterialIds, markMaterialAsRead, materials } =
    useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const materialId = Array.isArray(params.id) ? params.id[0] : params.id;
  const material = materialId
    ? materials.find((item) => item.id === materialId && item.isActive)
    : undefined;
  const isCompleted = !!materialId && readMaterialIds.includes(materialId);

  const openDrive = async (url?: string) => {
    if (!url) {
      Alert.alert("Info", "Link Google Drive belum tersedia untuk materi ini.");
      return;
    }

    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Gagal", "Link tidak valid.");
      return;
    }

    await Linking.openURL(url);
  };

  const markAsRead = async (item: CourseMaterial) => {
    const result = await markMaterialAsRead(item.id);
    Alert.alert(result.ok ? "Berhasil" : "Gagal", result.message, [{ text: "OK" }]);
  };

  if (!isHydrated) return null;
  if (!session) return <Redirect href="/login" />;
  if (session.role !== "student") return <Redirect href="/admin" />;

  if (!material) {
    return (
      <View style={styles.centered}>
        <Ionicons
          name="document-text-outline"
          size={48}
          color={COLORS.textGray}
        />
        <ThemedText type="defaultSemiBold" style={styles.notFoundTitle}>
          Materi tidak ditemukan
        </ThemedText>
        <ThemedText style={styles.notFoundText}>
          ID materi tidak valid atau data belum tersedia.
        </ThemedText>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
          <ThemedText style={styles.primaryBtnText}>Kembali</ThemedText>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <ThemedText type="defaultSemiBold" style={styles.heroTitle}>
          {material.title}
        </ThemedText>
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
          <ThemedText style={styles.metaText}>{material.date}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={14} color={COLORS.primary} />
          <ThemedText style={styles.metaText}>
            Estimasi baca {material.readingMinutes} menit
          </ThemedText>
        </View>
        <View style={[styles.statusChip, isCompleted && styles.statusChipDone]}>
          <Ionicons
            name={isCompleted ? "checkmark-circle" : "time-outline"}
            size={14}
            color={isCompleted ? COLORS.success : COLORS.primary}
          />
          <ThemedText
            style={[
              styles.statusChipText,
              { color: isCompleted ? COLORS.success : COLORS.primary },
            ]}
          >
            {isCompleted ? "Sudah Dipelajari" : "Belum Ditandai Selesai"}
          </ThemedText>
        </View>
      </View>

      <View style={styles.sectionCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Ringkasan
        </ThemedText>
        <ThemedText style={styles.bodyText}>{material.summary}</ThemedText>
      </View>

      <View style={styles.sectionCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Poin Materi
        </ThemedText>
        {material.topics.map((topic) => (
          <View key={topic} style={styles.topicRow}>
            <Ionicons
              name="checkmark-circle-outline"
              size={16}
              color={COLORS.success}
            />
            <ThemedText style={styles.topicText}>{topic}</ThemedText>
          </View>
        ))}
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.primaryAction]}
          onPress={() => void markAsRead(material)}
        >
          <Ionicons name="checkmark-done" size={18} color={COLORS.white} />
          <ThemedText style={styles.primaryBtnText}>
            {isCompleted ? "Sudah Selesai" : "Tandai Selesai"}
          </ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.secondaryAction]}
          onPress={() => void openDrive(material.driveUrl ?? undefined)}
        >
          <Ionicons name="logo-google" size={18} color={COLORS.primary} />
          <ThemedText style={styles.secondaryBtnText}>Buka Drive</ThemedText>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: COLORS.background,
  },
  notFoundTitle: { marginTop: 12, color: COLORS.textDark, fontSize: 18 },
  notFoundText: {
    marginTop: 6,
    color: COLORS.textGray,
    textAlign: "center",
    maxWidth: 260,
  },
  heroCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  heroTitle: { fontSize: 20, color: COLORS.textDark, marginBottom: 10 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  metaText: { color: COLORS.textGray, fontSize: 13 },
  statusChip: {
    marginTop: 14,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#EFF6FF",
  },
  statusChipDone: {
    backgroundColor: "#DCFCE7",
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sectionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 16, color: COLORS.textDark, marginBottom: 10 },
  bodyText: { color: COLORS.textGray, lineHeight: 21 },
  topicRow: { flexDirection: "row", gap: 10, marginBottom: 10, paddingRight: 10 },
  topicText: { color: COLORS.textDark, flex: 1, lineHeight: 20 },
  actionRow: { gap: 10, marginTop: 8 },
  actionBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryAction: { backgroundColor: COLORS.primary },
  secondaryAction: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  primaryBtnText: { color: COLORS.white, fontWeight: "700" },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700" },
});

