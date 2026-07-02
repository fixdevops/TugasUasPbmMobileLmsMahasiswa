import AsyncStorage from "@react-native-async-storage/async-storage";
import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, StyleSheet, Switch, TouchableOpacity, View } from "react-native";

type AdminSystemConfig = {
  confirmAdminActions: boolean;
  includeAuditInBackup: boolean;
  compactDashboardCards: boolean;
  autoRefreshMaintenance: boolean;
};

const STORAGE_KEY = "@apppzaki/admin-system-config";
const DEFAULT_CONFIG: AdminSystemConfig = {
  confirmAdminActions: true,
  includeAuditInBackup: true,
  compactDashboardCards: false,
  autoRefreshMaintenance: true,
};

export default function AdminConfigScreen() {
  const { session, isSupabaseEnabled } = useAuth();
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          setConfig({ ...DEFAULT_CONFIG, ...JSON.parse(stored) });
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoaded(true);
      }
    };

    void load();
  }, []);

  const updateConfig = async (
    key: keyof AdminSystemConfig,
    value: boolean,
  ) => {
    const next = { ...config, [key]: value };
    setConfig(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const resetDefaults = async () => {
    setConfig(DEFAULT_CONFIG);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CONFIG));
    Alert.alert("Berhasil", "Konfigurasi sistem dikembalikan ke default.");
  };

  if (!session) return <Redirect href="/login" />;
  if (session.role !== "admin") return <Redirect href="/admin" />;

  return (
    <AdminShell
      eyebrow="KONFIGURASI"
      title="Konfigurasi Sistem"
      subtitle="Atur preferensi operasional admin yang tersimpan secara lokal pada perangkat ini."
      metrics={[
        { label: "Backend", value: isSupabaseEnabled ? "Supabase" : "Cache" },
        { label: "Status", value: isLoaded ? "Termuat" : "Memuat" },
      ]}
    >
      <View style={styles.card}>
        {[
          {
            key: "confirmAdminActions" as const,
            title: "Konfirmasi aksi admin",
            subtitle: "Tampilkan konfirmasi sebelum aksi administratif penting.",
          },
          {
            key: "includeAuditInBackup" as const,
            title: "Sertakan audit log",
            subtitle: "Masukkan audit log terbaru ke dalam file backup admin.",
          },
          {
            key: "compactDashboardCards" as const,
            title: "Kartu dashboard ringkas",
            subtitle: "Simpan preferensi tampilan dashboard admin yang lebih padat.",
          },
          {
            key: "autoRefreshMaintenance" as const,
            title: "Refresh otomatis pemeliharaan",
            subtitle: "Simpan preferensi refresh otomatis saat membuka layar pemeliharaan.",
          },
        ].map((item) => (
          <View key={item.key} style={styles.row}>
            <View style={styles.rowText}>
              <ThemedText style={styles.rowTitle}>{item.title}</ThemedText>
              <ThemedText style={styles.rowSubtitle}>{item.subtitle}</ThemedText>
            </View>
            <Switch
              value={config[item.key]}
              onValueChange={(value) => void updateConfig(item.key, value)}
              trackColor={{ false: "#D7DDE4", true: COLORS.accentSoft }}
              thumbColor={config[item.key] ? COLORS.accent : "#F5F5F5"}
            />
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.resetBtn} onPress={() => void resetDefaults()}>
          <Ionicons name="refresh-circle-outline" size={18} color={COLORS.primary} />
          <ThemedText style={styles.resetText}>Reset ke Konfigurasi Default</ThemedText>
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 6,
  },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { color: COLORS.textDark, fontWeight: "700", fontSize: 14 },
  rowSubtitle: { color: COLORS.textGray, lineHeight: 20, fontSize: 12 },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceAlt,
  },
  resetText: { color: COLORS.primary, fontWeight: "700" },
});
