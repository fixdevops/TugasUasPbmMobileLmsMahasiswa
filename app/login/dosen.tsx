import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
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
};

export default function LoginDosenScreen() {
  const router = useRouter();
  const {
    isHydrated,
    isSyncingData,
    isAuthenticated,
    session,
    pendingBiometricSession,
    loginWithNameNim,
    unlockWithBiometric,
  } = useAuth();

  const [name, setName] = useState("");
  const [nidn, setNidn] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hintText = useMemo(() => {
    if (pendingBiometricSession) {
      return `Sesi ${pendingBiometricSession.name} terdeteksi. Kamu bisa masuk dengan biometrik.`;
    }
    return "Masukkan nama + NIDN/NIP dosen yang sudah didaftarkan admin.";
  }, [pendingBiometricSession]);

  if (!isHydrated || isSyncingData) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (isAuthenticated && session) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const handleLogin = async () => {
    setIsSubmitting(true);
    try {
      const result = await loginWithNameNim(name, nidn, { expectedRole: "lecturer" });
      if (!result.ok || !result.role) {
        Alert.alert("Login Gagal", result.message);
        return;
      }
      router.replace("/dosen");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBiometric = async () => {
    setIsSubmitting(true);
    try {
      const result = await unlockWithBiometric();
      if (!result.ok) {
        Alert.alert("Biometrik Gagal", result.message);
        return;
      }
      router.replace("/dosen");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.card}>
        <TouchableOpacity style={styles.backRow} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={18} color={COLORS.textGray} />
          <ThemedText style={styles.backText}>Pilih akun</ThemedText>
        </TouchableOpacity>

        <ThemedText type="defaultSemiBold" style={styles.title}>
          Login Dosen
        </ThemedText>
        <ThemedText style={styles.subtitle}>{hintText}</ThemedText>

        <View style={styles.fieldWrap}>
          <ThemedText style={styles.label}>Nama</ThemedText>
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholder="Nama lengkap"
            placeholderTextColor={COLORS.textGray}
          />
        </View>

        <View style={styles.fieldWrap}>
          <ThemedText style={styles.label}>NIDN / NIP</ThemedText>
          <TextInput
            value={nidn}
            onChangeText={setNidn}
            style={styles.input}
            placeholder="NIDN/NIP"
            placeholderTextColor={COLORS.textGray}
            autoCapitalize="none"
          />
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, isSubmitting && styles.disabledBtn]}
          disabled={isSubmitting}
          onPress={() => void handleLogin()}
        >
          {isSubmitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <ThemedText style={styles.primaryBtnText}>Masuk</ThemedText>
          )}
        </TouchableOpacity>

        {pendingBiometricSession ? (
          <TouchableOpacity
            style={[styles.secondaryBtn, isSubmitting && styles.disabledBtn]}
            disabled={isSubmitting}
            onPress={() => void handleBiometric()}
          >
            <Ionicons name="finger-print" size={18} color={COLORS.primary} />
            <ThemedText style={styles.secondaryBtnText}>Masuk dengan Biometrik</ThemedText>
          </TouchableOpacity>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    padding: 20,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  backRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  backText: { color: COLORS.textGray, fontSize: 12, fontWeight: "700" },
  title: { marginTop: 10, fontSize: 22, color: COLORS.textDark },
  subtitle: { marginTop: 8, color: COLORS.textGray, lineHeight: 20 },
  fieldWrap: { marginTop: 14 },
  label: { marginBottom: 6, color: COLORS.textDark, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: COLORS.textDark,
    backgroundColor: COLORS.white,
  },
  primaryBtn: {
    marginTop: 18,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
  },
  primaryBtnText: { color: COLORS.white, fontWeight: "700" },
  secondaryBtn: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    flexDirection: "row",
    gap: 8,
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700" },
  disabledBtn: { opacity: 0.6 },
});

