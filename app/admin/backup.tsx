import AsyncStorage from "@react-native-async-storage/async-storage";
import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import { Redirect } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Platform, StyleSheet, TouchableOpacity, View } from "react-native";

const SYSTEM_CONFIG_KEY = "@apppzaki/admin-system-config";

const downloadTextFile = async (fileName: string, content: string) => {
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
    return;
  }

  const uri = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(uri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/json",
      dialogTitle: "Bagikan file backup",
      UTI: "public.json",
    });
    return;
  }

  Alert.alert("Selesai", `File backup tersimpan di:\n${uri}`);
};

export default function AdminBackupScreen() {
  const {
    session,
    students,
    lecturers,
    tasks,
    submissions,
    leaveRequests,
    attendanceSessions,
    attendanceRecords,
    materials,
    auditLogs,
  } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [includeAuditInBackup, setIncludeAuditInBackup] = useState(true);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const stored = await AsyncStorage.getItem(SYSTEM_CONFIG_KEY);
        if (!stored) return;
        const parsed = JSON.parse(stored) as {
          includeAuditInBackup?: boolean;
        };
        setIncludeAuditInBackup(parsed.includeAuditInBackup ?? true);
      } catch (error) {
        console.error(error);
      }
    };

    void loadConfig();
  }, []);

  const backupPayload = useMemo(
    () => ({
      exportedAt: new Date().toISOString(),
      source: "apppzaki-admin-backup",
      version: 1,
      summary: {
        students: students.length,
        lecturers: lecturers.length,
        tasks: tasks.length,
        submissions: submissions.length,
        leaveRequests: leaveRequests.length,
        attendanceSessions: attendanceSessions.length,
        attendanceRecords: attendanceRecords.length,
        materials: materials.length,
        auditLogs: includeAuditInBackup ? auditLogs.length : 0,
      },
      data: {
        students,
        lecturers,
        tasks,
        submissions,
        leaveRequests,
        attendanceSessions,
        attendanceRecords,
        materials,
        ...(includeAuditInBackup ? { auditLogs } : {}),
      },
    }),
    [
      attendanceRecords,
      attendanceSessions,
      auditLogs,
      includeAuditInBackup,
      lecturers,
      leaveRequests,
      materials,
      students,
      submissions,
      tasks,
    ],
  );

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const fileName = `backup-admin-${new Date().toISOString().slice(0, 10)}.json`;
      await downloadTextFile(fileName, JSON.stringify(backupPayload, null, 2));
      Alert.alert("Berhasil", "Backup data berhasil dibuat.");
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Backup data tidak berhasil dibuat.");
    } finally {
      setIsExporting(false);
    }
  };

  if (!session) return <Redirect href="/login" />;
  if (session.role !== "admin") return <Redirect href="/admin" />;

  return (
    <AdminShell
      eyebrow="BACKUP"
      title="Backup Data"
      subtitle="Buat snapshot JSON dari data utama aplikasi agar admin memiliki cadangan data terbaru."
      metrics={[
        { label: "Dataset", value: includeAuditInBackup ? "9 grup" : "8 grup" },
        { label: "Total Isi", value: `${Object.values(backupPayload.summary).reduce((sum, value) => sum + value, 0)}` },
      ]}
    >
      <View style={styles.card}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Isi Backup
        </ThemedText>
        <View style={styles.summaryGrid}>
          {Object.entries(backupPayload.summary).map(([key, value]) => (
            <View key={key} style={styles.summaryItem}>
              <ThemedText style={styles.summaryLabel}>{key}</ThemedText>
              <ThemedText style={styles.summaryValue}>{value}</ThemedText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <ThemedText style={styles.helperText}>
          Backup akan disimpan dalam format JSON dan berisi data pengguna, presensi,
          tugas, materi, izin, dan {includeAuditInBackup ? "audit log" : "tanpa audit log"} sesuai konfigurasi sistem saat ini.
        </ThemedText>
        <TouchableOpacity
          style={[styles.primaryBtn, isExporting && styles.disabledBtn]}
          onPress={() => void handleExport()}
          disabled={isExporting}
        >
          <Ionicons name="download-outline" size={18} color={COLORS.cream} />
          <ThemedText style={styles.primaryBtnText}>
            {isExporting ? "Membuat Backup..." : "Buat File Backup"}
          </ThemedText>
        </TouchableOpacity>
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  sectionTitle: { fontSize: 16, color: COLORS.textDark, fontWeight: "700" },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  summaryItem: {
    width: "47%",
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceAlt,
  },
  summaryLabel: { fontSize: 11, color: COLORS.textGray, textTransform: "capitalize" },
  summaryValue: { fontSize: 18, color: COLORS.textDark, fontWeight: "800", marginTop: 4 },
  helperText: { color: COLORS.textGray, lineHeight: 22 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.danger,
  },
  disabledBtn: { opacity: 0.7 },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
});
