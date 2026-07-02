import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Redirect } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
};

const sections = [
  {
    title: "Data yang Dikumpulkan",
    content:
      "Aplikasi mengumpulkan data profil mahasiswa, data kehadiran, dan data aktivitas pembelajaran untuk kebutuhan akademik.",
  },
  {
    title: "Penggunaan Data",
    content:
      "Data digunakan untuk proses presensi, rekap aktivitas, dan monitoring progress belajar oleh mahasiswa dan dosen.",
  },
  {
    title: "Penyimpanan dan Keamanan",
    content:
      "Data disimpan dalam sistem kampus dan dilindungi melalui kontrol akses akun, autentikasi, dan pembatasan hak akses.",
  },
  {
    title: "Berbagi Data",
    content:
      "Data tidak dibagikan ke pihak ketiga tanpa dasar hukum atau persetujuan pengguna, kecuali untuk kepentingan akademik resmi.",
  },
  {
    title: "Hak Pengguna",
    content:
      "Pengguna dapat meminta pembaruan data profil, mengajukan koreksi data, dan menghubungi admin untuk pertanyaan privasi.",
  },
  {
    title: "Kontak",
    content:
      "Untuk pertanyaan kebijakan privasi, hubungi admin akademik melalui email: akademik@kampus.ac.id.",
  },
];

export default function PrivacyPolicyScreen() {
  const { isHydrated, session } = useAuth();

  if (!isHydrated) return null;
  if (!session) return <Redirect href="/login" />;
  if (session.role !== "student") return <Redirect href="/admin" />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
          Kebijakan Privasi
        </ThemedText>
        <ThemedText style={styles.headerText}>
          Berlaku sejak 8 Maret 2026. Dengan menggunakan aplikasi ini, kamu
          menyetujui pengelolaan data sesuai ketentuan berikut.
        </ThemedText>
      </View>

      {sections.map((section) => (
        <View key={section.title} style={styles.sectionCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            {section.title}
          </ThemedText>
          <ThemedText style={styles.sectionText}>{section.content}</ThemedText>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 32 },
  headerCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
  },
  headerTitle: { fontSize: 22, color: COLORS.textDark, marginBottom: 8 },
  headerText: { color: COLORS.textGray, lineHeight: 21 },
  sectionCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
  },
  sectionTitle: { color: COLORS.textDark, fontSize: 16, marginBottom: 8 },
  sectionText: { color: COLORS.textGray, lineHeight: 21 },
});

