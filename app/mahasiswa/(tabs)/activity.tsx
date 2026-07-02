import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

const COLORS = {
  primary: "#0038D3",
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
  success: "#16A34A",
  warning: "#D97706",
};

export default function StudentModulesScreen() {
  const router = useRouter();
  const {
    isHydrated,
    isSyncingData,
    session,
    materials,
    readMaterialIds,
    refreshData,
  } = useAuth();
  const [selectedLecturer, setSelectedLecturer] = useState("Semua Dosen");
  const [isLecturerDropdownOpen, setIsLecturerDropdownOpen] = useState(false);

  const handleReload = async () => {
    try {
      await refreshData();
    } catch {
      Alert.alert("Gagal", "Data terbaru belum bisa dimuat. Coba lagi sebentar.");
    }
  };

  const activeMaterials = useMemo(
    () =>
      [...materials]
        .filter((item) => item.isActive)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [materials],
  );

  const lecturerOptions = useMemo(() => {
    const names = new Set<string>();

    activeMaterials.forEach((item) => {
      const name = item.createdByName?.trim();
      if (name) {
        names.add(name);
      }
    });

    return ["Semua Dosen", ...Array.from(names).sort((a, b) => a.localeCompare(b, "id"))];
  }, [activeMaterials]);

  const filteredMaterials = useMemo(() => {
    if (selectedLecturer === "Semua Dosen") {
      return activeMaterials;
    }

    return activeMaterials.filter(
      (item) => (item.createdByName?.trim() || "Tidak diketahui") === selectedLecturer,
    );
  }, [activeMaterials, selectedLecturer]);

  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
          Modul Kuliah
        </ThemedText>
        <ThemedText style={styles.headerSub}>
          Buka materi, tandai selesai, dan lanjutkan belajar dari Drive.
        </ThemedText>

        <TouchableOpacity
          activeOpacity={0.88}
          style={[styles.reloadButton, isSyncingData && styles.reloadButtonDisabled]}
          onPress={() => void handleReload()}
          disabled={isSyncingData}
        >
          {isSyncingData ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
          )}
          <ThemedText type="defaultSemiBold" style={styles.reloadButtonText}>
            {isSyncingData ? "Memuat update..." : "Reload Materi"}
          </ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.filterTrigger}
          onPress={() => setIsLecturerDropdownOpen((value) => !value)}
        >
          <View style={styles.filterTriggerText}>
            <ThemedText style={styles.filterLabel}>Dosen Pengampu</ThemedText>
            <ThemedText type="defaultSemiBold" style={styles.filterValue}>
              {selectedLecturer}
            </ThemedText>
          </View>
          <Ionicons
            name={isLecturerDropdownOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={COLORS.textGray}
          />
        </TouchableOpacity>

        {isLecturerDropdownOpen ? (
          <View style={styles.dropdownList}>
            {lecturerOptions.map((lecturerName) => {
              const isActive = selectedLecturer === lecturerName;
              return (
                <TouchableOpacity
                  key={lecturerName}
                  style={[
                    styles.dropdownItem,
                    isActive && styles.dropdownItemActive,
                  ]}
                  onPress={() => {
                    setSelectedLecturer(lecturerName);
                    setIsLecturerDropdownOpen(false);
                  }}
                >
                  <ThemedText
                    style={[
                      styles.dropdownItemText,
                      isActive && styles.dropdownItemTextActive,
                    ]}
                  >
                    {lecturerName}
                  </ThemedText>
                  {isActive ? (
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {activeMaterials.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="library-outline" size={56} color={COLORS.textGray} />
            <ThemedText type="defaultSemiBold" style={styles.emptyTitle}>
              Belum ada modul
            </ThemedText>
            <ThemedText style={styles.emptyText}>
              Materi dari dosen akan muncul di sini saat sudah tersedia.
            </ThemedText>
          </View>
        ) : filteredMaterials.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="person-outline" size={56} color={COLORS.textGray} />
            <ThemedText type="defaultSemiBold" style={styles.emptyTitle}>
              Modul belum tersedia
            </ThemedText>
            <ThemedText style={styles.emptyText}>
              Belum ada modul dari {selectedLecturer.toLowerCase()}.
            </ThemedText>
          </View>
        ) : (
          filteredMaterials.map((item, index) => {
            const isCompleted = readMaterialIds.includes(item.id);

            return (
              <Animated.View
                key={item.id}
                entering={FadeInDown.delay(index * 80)}
                style={styles.cardWrap}
              >
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.card}
                  onPress={() =>
                    router.push({
                      pathname: "/mahasiswa/materials/[id]",
                      params: { id: item.id },
                    })
                  }
                >
                  <View style={styles.iconBox}>
                    <Ionicons
                      name={isCompleted ? "checkmark-done-outline" : "book-outline"}
                      size={22}
                      color={isCompleted ? COLORS.success : COLORS.primary}
                    />
                  </View>

                  <View style={styles.content}>
                    <View style={styles.cardHeader}>
                      <ThemedText type="defaultSemiBold" style={styles.title}>
                        {item.title}
                      </ThemedText>
                      <View
                        style={[
                          styles.statusChip,
                          { backgroundColor: isCompleted ? "#DCFCE7" : "#EFF6FF" },
                        ]}
                      >
                        <ThemedText
                          style={[
                            styles.statusText,
                            { color: isCompleted ? COLORS.success : COLORS.primary },
                          ]}
                        >
                          {isCompleted ? "Selesai" : "Baca"}
                        </ThemedText>
                      </View>
                    </View>

                    <ThemedText style={styles.courseName}>{item.courseName}</ThemedText>
                    <ThemedText style={styles.lecturerName}>
                      {item.createdByName?.trim() || "Dosen tidak diketahui"}
                    </ThemedText>
                    <ThemedText style={styles.summary} numberOfLines={2}>
                      {item.summary}
                    </ThemedText>

                    <View style={styles.metaRow}>
                      <View style={styles.metaItem}>
                        <Ionicons name="time-outline" size={14} color={COLORS.textGray} />
                        <ThemedText style={styles.metaText}>
                          {item.readingMinutes} menit
                        </ThemedText>
                      </View>
                      <View style={styles.metaItem}>
                        <Ionicons name="calendar-outline" size={14} color={COLORS.textGray} />
                        <ThemedText style={styles.metaText}>{item.date}</ThemedText>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })
        )}

        <View style={{ height: 96 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 18,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 22, color: COLORS.textDark },
  headerSub: { marginTop: 4, fontSize: 13, color: COLORS.textGray, lineHeight: 20 },
  reloadButton: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#EFF6FF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  reloadButtonDisabled: { opacity: 0.75 },
  reloadButtonText: { color: COLORS.primary, fontSize: 13 },
  filterTrigger: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#F8FAFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  filterTriggerText: { flex: 1 },
  filterLabel: { fontSize: 11, color: COLORS.textGray, marginBottom: 3 },
  filterValue: { fontSize: 14, color: COLORS.textDark },
  dropdownList: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  dropdownItemActive: { backgroundColor: "#EFF6FF" },
  dropdownItemText: { flex: 1, color: COLORS.textDark, fontSize: 13 },
  dropdownItemTextActive: { color: COLORS.primary, fontWeight: "700" },
  scrollContent: { padding: 20 },
  cardWrap: { marginBottom: 14 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    flexDirection: "row",
    gap: 14,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 2,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4F7FF",
  },
  content: { flex: 1 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  title: { flex: 1, fontSize: 15, color: COLORS.textDark },
  statusChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: { fontSize: 11, fontWeight: "700" },
  courseName: {
    marginTop: 4,
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },
  lecturerName: {
    marginTop: 4,
    color: COLORS.textGray,
    fontSize: 12,
  },
  summary: {
    marginTop: 8,
    color: COLORS.textGray,
    fontSize: 13,
    lineHeight: 20,
  },
  metaRow: {
    marginTop: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 12, color: COLORS.textGray },
  emptyState: {
    marginTop: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 18,
    color: COLORS.textDark,
  },
  emptyText: {
    marginTop: 8,
    textAlign: "center",
    color: COLORS.textGray,
    lineHeight: 21,
  },
});
