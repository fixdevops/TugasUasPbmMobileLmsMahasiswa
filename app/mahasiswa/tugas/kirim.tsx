import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import {
  useLocalSearchParams,
  useRouter
} from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert, // ← FIX 1: IMPORT INI
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

const COLORS = {
  primary: "#0038D3",
  background: "#F8F9FA",
  white: "#FFFFFF",
  textMain: "#1A1A1A",
  textSecondary: "#7A7A7A",
  success: "#4CAF50",
  warning: "#F59E0B",
  danger: "#FF5252",
  border: "#E2E8F0",
};

export default function KirimTugasScreen() {
  const { isHydrated, session, submitTask } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams();
  const [driveLink, setDriveLink] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 🔥 FIX 2: Safe loading state
  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const taskTitleParam = Array.isArray(params.title) ? params.title[0] : params.title;
  const dueAtParam = Array.isArray(params.dueAt) ? params.dueAt[0] : params.dueAt;
  const taskTitle = taskTitleParam || "Tugas Kuliah";
  const dueAtDate = dueAtParam ? new Date(dueAtParam as string) : null;
  const hasDueAt = !!dueAtDate && !Number.isNaN(dueAtDate.getTime());
  const isOverdue = hasDueAt ? Date.now() > dueAtDate.getTime() : false;

  const normalizeDriveLink = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    return `https://${trimmed}`;
  };

  const handleSubmit = async () => {
    const normalizedLink = normalizeDriveLink(driveLink);
    const isGoogleDriveLink = /https?:\/\/(drive|docs)\.google\.com\/.+/i.test(
      normalizedLink,
    );

    if (!isGoogleDriveLink) {
      Alert.alert(
        "Link Tidak Valid",
        "Masukkan link Google Drive valid. Contoh: https://drive.google.com/file/d/xxxx",
      );
      return;
    }

    if (isOverdue) {
      Alert.alert(
        "Deadline Lewat",
        "Batas waktu tugas sudah lewat. Hubungi admin untuk perpanjangan waktu.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitTask({
        taskTitle: String(taskTitle),
        driveLink: normalizedLink,
        notes,
      });
      
      if (!result.ok) {
        Alert.alert("Gagal", result.message);
        return;
      }
      
      setDriveLink("");
      setNotes("");
      
      Alert.alert("Berhasil", result.message, [
        {
          text: "Tutup",
          style: "cancel",
        },
        {
          text: "Lihat Riwayat",
          onPress: () => {
            router.push("/mahasiswa/tasks");
          },
        },
      ]);
    } catch (error) {
      Alert.alert("Error", "Terjadi kesalahan. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header Custom */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.textMain} />
          </TouchableOpacity>
          <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
            Kirim Tugas
          </ThemedText>
        </View>

        <Animated.View
          entering={FadeInDown.duration(600)}
          style={styles.content}
        >
          {/* Info Tugas */}
          <View style={styles.infoCard}>
            <Ionicons name="document-text" size={40} color={COLORS.primary} />
            <View style={styles.infoTextContainer}>
              <ThemedText type="defaultSemiBold" style={styles.taskLabel}>
                {taskTitle}
              </ThemedText>
              <ThemedText style={styles.taskSub}>
                Pastikan akses link sudah 'Public/Anyone with link'
              </ThemedText>
              {hasDueAt && (
                <ThemedText
                  style={[
                    styles.deadlineText,
                    { color: isOverdue ? COLORS.danger : COLORS.warning },
                  ]}
                >
                  Deadline: {dueAtDate!.toLocaleString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </ThemedText>
              )}
            </View>
          </View>

          {/* Form Input */}
          <View style={styles.inputSection}>
            <ThemedText style={styles.inputLabel}>Link Google Drive</ThemedText>
            <View style={styles.inputWrapper}>
              <Ionicons
                name="logo-google"
                size={20}
                color="#EA4335"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.textInput}
                placeholder="Tempel link drive di sini..."
                placeholderTextColor={COLORS.textSecondary}
                value={driveLink}
                onChangeText={setDriveLink}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </View>
            <ThemedText style={styles.hintText}>
              Contoh: https://drive.google.com/file/d/xxxx...
            </ThemedText>
          </View>

          <View style={styles.inputSection}>
            <ThemedText style={styles.inputLabel}>Catatan (Opsional)</ThemedText>
            <View style={[styles.inputWrapper, styles.textAreaWrapper]}>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="Contoh: File berisi revisi terbaru..."
                placeholderTextColor={COLORS.textSecondary}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                maxLength={500}
              />
            </View>
          </View>

          {/* Tombol Kirim */}
          <TouchableOpacity
            style={[
              styles.submitButton, 
              (isSubmitting || !driveLink || isOverdue) && styles.submitButtonDisabled
            ]}
            onPress={handleSubmit}
            disabled={isSubmitting || !driveLink || isOverdue}
            activeOpacity={0.8}
          >
            <Ionicons 
              name={isSubmitting ? "hourglass" : "cloud-upload"} 
              size={20} 
              color={COLORS.white} 
            />
            <ThemedText style={styles.submitButtonText}>
              {isOverdue
                ? "Deadline Lewat"
                : isSubmitting
                  ? "Mengirim..."
                  : "Kirim Sekarang"}
            </ThemedText>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {     // ← FIX 4: Style untuk loading
    flex: 1, 
    justifyContent: "center", 
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingBottom: 40 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: COLORS.white,
  },
  backButton: { padding: 8, marginRight: 10 },
  headerTitle: { fontSize: 20 },

  content: { padding: 20 },

  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    padding: 20,
    borderRadius: 24,
    marginBottom: 25,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  infoTextContainer: { marginLeft: 15, flex: 1 },
  taskLabel: { fontSize: 16, color: COLORS.textMain },
  taskSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  deadlineText: { fontSize: 12, marginTop: 6, fontWeight: "600" },

  inputSection: { marginBottom: 30 },
  inputLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.textMain,
    marginBottom: 12,
    marginLeft: 5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 15,
  },
  inputIcon: { marginRight: 10, marginTop: 15 },
  textInput: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 15,
    color: COLORS.textMain,
  },
  textAreaWrapper: {
    paddingVertical: 10,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: "top",
    paddingTop: 10,
  },
  hintText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 8,
    marginLeft: 5,
  },

  submitButton: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 16,
    gap: 10,
    elevation: 4,
    shadowColor: "#0038D3",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  submitButtonText: { color: COLORS.white, fontSize: 16, fontWeight: "700" },
});
