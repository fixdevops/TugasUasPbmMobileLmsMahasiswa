import AsyncStorage from "@react-native-async-storage/async-storage";
import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import React, { useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const SYSTEM_CONFIG_KEY = "@apppzaki/admin-system-config";

export default function AdminMaintenanceScreen() {
  const {
    session,
    isSupabaseEnabled,
    isSyncingData,
    refreshData,
    auditLogs,
    students,
    lecturers,
    tasks,
    submissions,
    attendanceSessions,
    attendanceRecords,
    leaveRequests,
    materials,
  } = useAuth();

  const healthSummary = useMemo(() => {
    const issues: string[] = [];
    if (!isSupabaseEnabled) issues.push("Backend berjalan dari cache lokal.");
    if (students.length === 0) issues.push("Belum ada data mahasiswa.");
    if (lecturers.length === 0) issues.push("Belum ada data dosen.");
    if (auditLogs.length === 0) issues.push("Log audit masih kosong.");
    return issues;
  }, [auditLogs.length, isSupabaseEnabled, lecturers.length, students.length]);

  const recentLogs = useMemo(() => auditLogs.slice(0, 8), [auditLogs]);

  useEffect(() => {
    const maybeAutoRefresh = async () => {
      try {
        const stored = await AsyncStorage.getItem(SYSTEM_CONFIG_KEY);
        if (!stored) return;
        const parsed = JSON.parse(stored) as {
          autoRefreshMaintenance?: boolean;
        };
        if (parsed.autoRefreshMaintenance && !isSyncingData) {
          await refreshData();
        }
      } catch (error) {
        console.error(error);
      }
    };

    void maybeAutoRefresh();
  }, [isSyncingData, refreshData]);

  const runQuickCheck = () => {
    const messages = [
      `Backend: ${isSupabaseEnabled ? "Online" : "Cache lokal"}`,
      `Pengguna: ${students.length + lecturers.length}`,
      `Materi: ${materials.length}`,
      `Tugas: ${tasks.length}`,
      `Presensi: ${attendanceSessions.length} sesi / ${attendanceRecords.length} record`,
      `Izin: ${leaveRequests.length}`,
      `Audit log: ${auditLogs.length}`,
    ];

    if (healthSummary.length > 0) {
      messages.push("", "Catatan:");
      messages.push(...healthSummary.map((item) => `- ${item}`));
    }

    Alert.alert("Cek Sistem", messages.join("\n"));
  };

  if (!session) return <Redirect href="/login" />;
  if (session.role !== "admin") return <Redirect href="/admin" />;

  return (
    <AdminShell
      eyebrow="PEMELIHARAAN"
      title="Pemeliharaan Sistem"
      subtitle="Pantau kesehatan sistem, jalankan sinkronisasi, dan lihat audit log terbaru dari panel admin."
      metrics={[
        { label: "Backend", value: isSupabaseEnabled ? "Online" : "Offline" },
        { label: "Audit", value: `${auditLogs.length} log` },
      ]}
    >
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <Ionicons
            name={isSupabaseEnabled ? "cloud-done-outline" : "cloud-offline-outline"}
            size={20}
            color={isSupabaseEnabled ? COLORS.success : COLORS.warning}
          />
          <ThemedText style={styles.cardTitle}>Status Backend</ThemedText>
          <ThemedText style={styles.cardValue}>
            {isSupabaseEnabled ? "Supabase online" : "Mode cache lokal"}
          </ThemedText>
        </View>

        <View style={styles.statCard}>
          {isSyncingData ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="sync-outline" size={20} color={COLORS.primary} />
          )}
          <ThemedText style={styles.cardTitle}>Sinkronisasi</ThemedText>
          <ThemedText style={styles.cardValue}>
            {isSyncingData ? "Sedang berjalan" : "Siap dijalankan"}
          </ThemedText>
        </View>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.primaryBtn, isSyncingData && styles.disabledBtn]}
          onPress={() => void refreshData()}
          disabled={isSyncingData}
        >
          <Ionicons name="refresh-outline" size={18} color={COLORS.cream} />
          <ThemedText style={styles.primaryBtnText}>
            {isSyncingData ? "Memproses..." : "Refresh Data"}
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={runQuickCheck}>
          <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
          <ThemedText style={styles.secondaryBtnText}>Cek Sistem</ThemedText>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Ringkasan Operasional
        </ThemedText>
        <View style={styles.summaryGrid}>
          {[
            ["Pengguna", `${students.length + lecturers.length}`],
            ["Materi", `${materials.length}`],
            ["Tugas", `${tasks.length}`],
            ["Pengumpulan", `${submissions.length}`],
            ["Sesi Presensi", `${attendanceSessions.length}`],
            ["Pengajuan Izin", `${leaveRequests.length}`],
          ].map(([label, value]) => (
            <View key={label} style={styles.summaryItem}>
              <ThemedText style={styles.summaryLabel}>{label}</ThemedText>
              <ThemedText style={styles.summaryValue}>{value}</ThemedText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Audit Log Terbaru
        </ThemedText>
        {recentLogs.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Belum ada audit log yang tersimpan.
          </ThemedText>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.logList}>
              {recentLogs.map((log) => (
                <View key={log.id} style={styles.logCard}>
                  <ThemedText style={styles.logAction}>{log.action}</ThemedText>
                  <ThemedText style={styles.logSummary}>{log.summary}</ThemedText>
                  <ThemedText style={styles.logMeta}>
                    {log.adminName} • {formatDateTime(log.createdAt)}
                  </ThemedText>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  cardTitle: { fontSize: 12, color: COLORS.textGray, fontWeight: "700" },
  cardValue: { fontSize: 16, color: COLORS.textDark, fontWeight: "700" },
  actionRow: { flexDirection: "row", gap: 12 },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
  },
  disabledBtn: { opacity: 0.7 },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700" },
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
  summaryLabel: { fontSize: 11, color: COLORS.textGray },
  summaryValue: { fontSize: 18, color: COLORS.textDark, fontWeight: "800", marginTop: 4 },
  emptyText: { color: COLORS.textGray, lineHeight: 20 },
  logList: { flexDirection: "row", gap: 12 },
  logCard: {
    width: 260,
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    gap: 6,
  },
  logAction: { color: COLORS.primary, fontWeight: "800", fontSize: 12 },
  logSummary: { color: COLORS.textDark, fontWeight: "600", lineHeight: 20 },
  logMeta: { color: COLORS.textGray, fontSize: 11 },
});
