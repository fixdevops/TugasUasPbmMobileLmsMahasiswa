import { AdminShell } from "@/components/admin-panel/admin-shell";
import { CARD_SHADOW, COLORS } from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

export default function AdminMaterialsScreen() {
  const { isHydrated, session, materials } = useAuth();
  const router = useRouter();
  const [openedLecturer, setOpenedLecturer] = useState<string | null>(null);

  const handleOpenExternal = async (url: string | null, label: string) => {
    if (!url?.trim()) {
      Alert.alert("Info", `${label} belum tersedia untuk materi ini.`);
      return;
    }

    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Gagal", `${label} tidak valid.`);
      return;
    }

    await Linking.openURL(url);
  };

  useEffect(() => {
    if (isHydrated) {
      if (!session) {
        router.replace("/login");
      } else if (session.role !== "admin") {
        router.replace("/dosen/materials");
      }
    }
  }, [isHydrated, session, router]);

  const activeMaterials = useMemo(
    () =>
      [...materials]
        .filter((item) => item.isActive)
        .sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime(),
        ),
    [materials],
  );

  const lecturerCount = useMemo(() => {
    const names = new Set(
      activeMaterials
        .map((item) => item.createdByName?.trim())
        .filter(Boolean) as string[],
    );
    return names.size;
  }, [activeMaterials]);

  const materialsByLecturer = useMemo(() => {
    const grouped = new Map<
      string,
      {
        lecturerName: string;
        items: typeof activeMaterials;
      }
    >();

    activeMaterials.forEach((item) => {
      const lecturerName = item.createdByName?.trim() || "Dosen tidak diketahui";
      const current = grouped.get(lecturerName);
      if (current) {
        current.items.push(item);
        return;
      }
      grouped.set(lecturerName, {
        lecturerName,
        items: [item],
      });
    });

    return Array.from(grouped.values()).sort((a, b) =>
      a.lecturerName.localeCompare(b.lecturerName, "id"),
    );
  }, [activeMaterials]);

  useEffect(() => {
    if (!openedLecturer && materialsByLecturer.length > 0) {
      setOpenedLecturer(materialsByLecturer[0].lecturerName);
      return;
    }

    if (
      openedLecturer &&
      !materialsByLecturer.some((group) => group.lecturerName === openedLecturer)
    ) {
      setOpenedLecturer(materialsByLecturer[0]?.lecturerName ?? null);
    }
  }, [materialsByLecturer, openedLecturer]);

  if (!isHydrated || !session || session.role !== "admin") {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  return (
    <AdminShell
      eyebrow="PANEL ADMIN"
      title="Monitoring Materi Kuliah"
      subtitle="Admin hanya memantau materi yang dipublikasikan dosen dan jejak auditnya."
      metrics={[
        { label: "Materi Aktif", value: `${activeMaterials.length} item` },
        { label: "Dosen Aktif", value: `${lecturerCount} akun` },
      ]}
    >
      <View style={styles.infoCard}>
        <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
        <View style={{ flex: 1 }}>
          <ThemedText type="defaultSemiBold" style={styles.infoTitle}>
            Admin Read-Only
          </ThemedText>
          <ThemedText style={styles.infoText}>
            Pembuatan, edit, dan hapus materi dilakukan dari panel dosen. Admin fokus ke monitoring, backup, dan audit.
          </ThemedText>
        </View>
      </View>

      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          Database Materi ({activeMaterials.length})
        </ThemedText>

        {activeMaterials.length === 0 ? (
          <ThemedText style={styles.emptyText}>
            Belum ada materi aktif yang dipublikasikan dosen.
          </ThemedText>
        ) : (
          materialsByLecturer.map((group) => {
            const isOpen = openedLecturer === group.lecturerName;
            return (
              <View key={group.lecturerName} style={styles.groupCard}>
                <Pressable
                  style={({ pressed }) => [
                    styles.groupHeader,
                    pressed && styles.groupHeaderPressed,
                  ]}
                  onPress={() =>
                    setOpenedLecturer((current) =>
                      current === group.lecturerName ? null : group.lecturerName,
                    )
                  }
                >
                  <View style={styles.groupIconWrap}>
                    <Ionicons name="person-outline" size={18} color={COLORS.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.groupTitle}>
                      {group.lecturerName}
                    </ThemedText>
                    <ThemedText style={styles.groupMeta}>
                      {group.items.length} materi dipublikasikan
                    </ThemedText>
                  </View>
                  <Ionicons
                    name={isOpen ? "chevron-up-outline" : "chevron-down-outline"}
                    size={18}
                    color={COLORS.textGray}
                  />
                </Pressable>

                {isOpen ? (
                  <View style={styles.groupBody}>
                    {group.items.map((item) => (
                      <View key={item.id} style={styles.itemCard}>
                        <View style={styles.iconWrap}>
                          <Ionicons
                            name="layers-outline"
                            size={18}
                            color={COLORS.primary}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <ThemedText style={styles.itemTitle}>{item.title}</ThemedText>
                          <ThemedText style={styles.itemMeta}>
                            {item.courseName} • {item.meetingLabel ?? "Tanpa label"}
                          </ThemedText>
                          <ThemedText style={styles.itemMeta}>
                            Update:{" "}
                            {item.updatedAt
                              ? new Date(item.updatedAt).toLocaleString("id-ID")
                              : "-"}
                          </ThemedText>
                          <View style={styles.actionRow}>
                            <TouchableOpacity
                              style={styles.actionButton}
                              onPress={() => void handleOpenExternal(item.pdfUrl, "Backup PDF")}
                            >
                              <Ionicons
                                name="document-attach-outline"
                                size={14}
                                color={COLORS.primary}
                              />
                              <ThemedText style={styles.actionButtonText}>
                                Backup PDF
                              </ThemedText>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.actionButton}
                              onPress={() => void handleOpenExternal(item.driveUrl, "Link Drive")}
                            >
                              <Ionicons name="open-outline" size={14} color={COLORS.primary} />
                              <ThemedText style={styles.actionButtonText}>
                                Link Drive
                              </ThemedText>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  infoCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    backgroundColor: "#F7FAFF",
    padding: 16,
    gap: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    ...CARD_SHADOW,
  },
  infoTitle: { color: COLORS.textDark, fontSize: 15 },
  infoText: { marginTop: 4, color: COLORS.textGray, lineHeight: 20, fontSize: 13 },
  listCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
    marginBottom: 16,
  },
  sectionTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: "700" },
  groupCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    backgroundColor: "#F9FBFF",
    overflow: "hidden",
  },
  groupHeader: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  groupHeaderPressed: { opacity: 0.8 },
  groupIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  groupTitle: { color: COLORS.textDark, fontWeight: "700", fontSize: 14 },
  groupMeta: { marginTop: 4, color: COLORS.textGray, fontSize: 12 },
  groupBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
  },
  itemCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  itemTitle: { color: COLORS.textDark, fontWeight: "700" },
  itemMeta: { marginTop: 4, color: COLORS.textGray, fontSize: 12 },
  actionRow: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionButton: {
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 10,
    backgroundColor: "#F7FAFF",
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  actionButtonText: { color: COLORS.primary, fontSize: 12, fontWeight: "700" },
  emptyText: { color: COLORS.textGray, textAlign: "center", paddingVertical: 20 },
});
