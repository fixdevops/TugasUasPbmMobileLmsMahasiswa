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

export default function LoginAdminScreen() {
  const router = useRouter();
  const {
    isHydrated,
    isSyncingData,
    isAuthenticated,
    session,
    pendingBiometricSession,
    loginWithEmailPassword,
    requestPasswordReset,
    unlockWithBiometric,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hintText = useMemo(() => {
    if (pendingBiometricSession) {
      return `Sesi ${pendingBiometricSession.name} terdeteksi. Kamu bisa masuk dengan biometrik.`;
    }
    return "Khusus admin. Masukkan email dan password admin.";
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
      const result = await loginWithEmailPassword(email, password);
      if (!result.ok || !result.role) {
        Alert.alert("Login Gagal", result.message);
        return;
      }
      router.replace("/admin");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    const result = await requestPasswordReset(email);
    Alert.alert(result.ok ? "Berhasil" : "Gagal", result.message);
  };

  const handleBiometric = async () => {
    setIsSubmitting(true);
    try {
      const result = await unlockWithBiometric();
      if (!result.ok) {
        Alert.alert("Biometrik Gagal", result.message);
        return;
      }
      router.replace("/admin");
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
          Login Admin
        </ThemedText>
        <ThemedText style={styles.subtitle}>{hintText}</ThemedText>

        <View style={styles.fieldWrap}>
          <ThemedText style={styles.label}>Email Admin</ThemedText>
          <TextInput
            value={email}
            onChangeText={setEmail}
            style={styles.input}
            placeholder="contoh@kampus.ac.id"
            placeholderTextColor={COLORS.textGray}
            autoCapitalize="none"
          />
        </View>

        <View style={styles.fieldWrap}>
          <ThemedText style={styles.label}>Password</ThemedText>
          <TextInput
            value={password}
            onChangeText={setPassword}
            style={styles.input}
            placeholder="Password akun kampus"
            placeholderTextColor={COLORS.textGray}
            secureTextEntry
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

        <TouchableOpacity style={styles.resetLink} onPress={() => void handleResetPassword()}>
          <ThemedText style={styles.resetLinkText}>Lupa password?</ThemedText>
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
  resetLink: { marginTop: 10, alignSelf: "center" },
  resetLinkText: { color: COLORS.primary, fontWeight: "700" },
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

