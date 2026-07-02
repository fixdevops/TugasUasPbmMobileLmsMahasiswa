import { ThemedText } from "@/components/themed-text";
import { getAppVariant } from "@/constants/app-variant";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

const COLORS = {
  primary: "#0038D3",
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
};

export default function LoginIndex() {
  const router = useRouter();
  const { isHydrated, isSyncingData, isAuthenticated, session, pendingBiometricSession } =
    useAuth();
  const appVariant = getAppVariant();

  const hintText = useMemo(() => {
    if (pendingBiometricSession) {
      return `Sesi ${pendingBiometricSession.name} terdeteksi. Kamu bisa masuk dengan biometrik.`;
    }
    return "Pilih jenis akun untuk masuk.";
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

  const target =
    appVariant === "admin"
      ? "/login/admin"
      : appVariant === "dosen"
        ? "/login/dosen"
        : "/login/mahasiswa";

  router.replace(target);
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.logoWrap}>
          <Ionicons name="school" size={28} color={COLORS.white} />
        </View>
        <ThemedText type="defaultSemiBold" style={styles.title}>
          Login Aplikasi Kampus
        </ThemedText>
        <ThemedText style={styles.subtitle}>{hintText}</ThemedText>
        <View style={styles.spinnerWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </View>
    </View>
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
  logoWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    marginBottom: 14,
  },
  title: { fontSize: 22, color: COLORS.textDark },
  subtitle: { marginTop: 8, color: COLORS.textGray, lineHeight: 20 },
  spinnerWrap: { marginTop: 18 },
});
