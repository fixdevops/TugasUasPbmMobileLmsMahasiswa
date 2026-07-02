import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS, FONTS } from "@/components/admin-panel/admin-theme";

export default function AdminMahasiswaScreen() {
  const { isHydrated, session, students, addStudent, removeStudent } = useAuth();
  const [name, setName] = useState("");
  const [nim, setNim] = useState("");
  const [className, setClassName] = useState("");

  const classCount = useMemo(
    () =>
      new Set(
        students
          .map((item) => item.className.trim())
          .filter(Boolean),
      ).size,
    [students],
  );

  if (!isHydrated || !session || session.role !== "admin") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const confirmAction = (
    title: string,
    message: string,
    onConfirm: () => void | Promise<void>,
  ) => {
    if (Platform.OS === "web" && typeof globalThis.confirm === "function") {
      if (globalThis.confirm(`${title}\n\n${message}`)) {
        void onConfirm();
      }
      return;
    }

    Alert.alert(title, message, [
      { text: "Batal", style: "cancel" },
      {
        text: "Lanjut",
        style: "destructive",
        onPress: () => {
          void onConfirm();
        },
      },
    ]);
  };

  const handleAddStudent = async () => {
    const result = await addStudent({ name, nim, className });
    if (!result.ok) {
      Alert.alert("Gagal", result.message);
      return;
    }

    Alert.alert("Berhasil", result.message);
    setName("");
    setNim("");
    setClassName("");
  };

  const handleDeleteStudent = (id: string, label: string) => {
    confirmAction("Hapus Mahasiswa", `Hapus data ${label}?`, async () => {
      await removeStudent(id);
      Alert.alert("Berhasil", "Data mahasiswa berhasil dihapus.");
    });
  };

  return (
    <AdminShell
      eyebrow="MANAJEMEN PENGGUNA"
      title="Manajemen Pengguna Mahasiswa"
      subtitle="Kelola akun dan identitas mahasiswa sebagai bagian dari fungsi manajemen pengguna admin."
      metrics={[
        { label: "Akun Mahasiswa", value: `${students.length} akun` },
        { label: "Kelas Aktif", value: `${classCount} kelas` },
      ]}
    >
      <View style={styles.formCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Tambah Mahasiswa
        </ThemedText>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          placeholder="Nama lengkap"
          placeholderTextColor={COLORS.textGray}
        />
        <TextInput
          value={nim}
          onChangeText={setNim}
          style={styles.input}
          placeholder="NIM"
          placeholderTextColor={COLORS.textGray}
          keyboardType="numeric"
        />
        <TextInput
          value={className}
          onChangeText={setClassName}
          style={styles.input}
          placeholder="Kelas (contoh: TI 4B)"
          placeholderTextColor={COLORS.textGray}
        />
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => void handleAddStudent()}
        >
          <Ionicons name="person-add-outline" size={18} color={COLORS.cream} />
          <ThemedText style={styles.primaryBtnText}>
            Simpan Mahasiswa
          </ThemedText>
        </TouchableOpacity>
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Daftar Mahasiswa ({students.length})
        </ThemedText>
        {students.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Belum ada data mahasiswa yang tersimpan.
          </ThemedText>
        ) : null}
        {students.map((student) => (
          <View key={student.id} style={styles.studentRow}>
            <View style={{ flex: 1 }}>
              <ThemedText style={styles.studentName}>{student.name}</ThemedText>
              <ThemedText style={styles.studentInfo}>
                {student.nim} • {student.className}
              </ThemedText>
            </View>
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() =>
                handleDeleteStudent(
                  student.id,
                  `${student.name} (${student.nim})`,
                )
              }
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  formCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  listCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  sectionTitle: {
    color: COLORS.textDark,
    marginBottom: 6,
    fontSize: 16,
    fontFamily: FONTS.display,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: COLORS.textDark,
    backgroundColor: COLORS.surfaceAlt,
  },
  primaryBtn: {
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 10,
    backgroundColor: "#F7FAFF",
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
  },
  studentName: { color: COLORS.textDark, fontWeight: "600" },
  studentInfo: { color: COLORS.textGray, marginTop: 2, fontSize: 12 },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FEF2F2",
  },
  emptyText: { color: COLORS.textGray, fontSize: 13 },
});
