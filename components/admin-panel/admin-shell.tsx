import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { type Href, usePathname, useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";

import { CARD_SHADOW, COLORS, FONTS, HERO_SHADOW } from "@/components/admin-panel/admin-theme";

type AdminMetric = {
  label: string;
  value: string;
};

type AdminShellProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  metrics?: AdminMetric[];
  children: React.ReactNode;
};

const NAV_ITEMS_ADMIN = [
  { href: "/admin" as Href, label: "Admin", icon: "grid-outline" as const },
  {
    href: "/admin/mahasiswa" as Href,
    label: "Pengguna Mhs",
    icon: "people-outline" as const,
  },
  {
    href: "/admin/dosen" as Href,
    label: "Pengguna Dsn",
    icon: "school-outline" as const,
  },
  {
    href: "/admin/absensi" as Href,
    label: "Monitoring",
    icon: "shield-checkmark-outline" as const,
  },
  {
    href: "/admin/reports" as Href,
    label: "Pelaporan",
    icon: "stats-chart-outline" as const,
  },
];
const NAV_ITEMS_LECTURER = [
  { href: "/dosen" as Href, label: "Beranda", icon: "grid-outline" as const },
  { href: "/dosen/materials" as Href, label: "Materi", icon: "layers-outline" as const },
  { href: "/dosen/tugas" as Href, label: "Tugas", icon: "book-outline" as const },
  { href: "/dosen/absensi" as Href, label: "Presensi", icon: "scan-outline" as const },
  { href: "/dosen/izin" as Href, label: "Izin", icon: "calendar-outline" as const },
  {
    href: "/dosen/reports" as Href,
    label: "Rekap",
    icon: "stats-chart-outline" as const,
  },
];

export function AdminNavChips() {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useAuth();
  const navItems = session?.role === "lecturer" ? NAV_ITEMS_LECTURER : NAV_ITEMS_ADMIN;

  const handleNavigate = (href: Href) => {
    const target = href.toString();
    if (pathname === target) return;
    router.replace(href);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.navRow}
    >
      {navItems.map((item) => {
        const href = item.href.toString();
        const isActive = pathname === href;
        return (
          <TouchableOpacity
            key={item.label}
            style={[styles.navChip, isActive && styles.navChipActive]}
            onPress={() => handleNavigate(item.href)}
            activeOpacity={0.85}
          >
            <Ionicons
              name={item.icon}
              size={15}
              color={isActive ? COLORS.cream : COLORS.textGray}
            />
            <ThemedText
              style={[
                styles.navChipText,
                isActive && styles.navChipTextActive,
              ]}
            >
              {item.label}
            </ThemedText>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function AdminShell({
  eyebrow,
  title,
  subtitle,
  metrics = [],
  children,
}: AdminShellProps) {
  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={[COLORS.backgroundTop, COLORS.background]}
        style={styles.backgroundGradient}
      />
      <View pointerEvents="none" style={styles.orbTop} />
      <View pointerEvents="none" style={styles.orbBottom} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AdminNavChips />

        <LinearGradient
          colors={[COLORS.primaryDark, "#1A3A3D", COLORS.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <ThemedText style={styles.heroEyebrow}>{eyebrow}</ThemedText>
          <ThemedText style={styles.heroTitle}>{title}</ThemedText>
          <ThemedText style={styles.heroSubtitle}>{subtitle}</ThemedText>

          {metrics.length > 0 ? (
            <View style={styles.metricsRow}>
              {metrics.map((metric) => (
                <View key={metric.label} style={styles.metricCard}>
                  <ThemedText style={styles.metricLabel}>{metric.label}</ThemedText>
                  <ThemedText style={styles.metricValue}>{metric.value}</ThemedText>
                </View>
              ))}
            </View>
          ) : null}
        </LinearGradient>

        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  backgroundGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  orbTop: {
    position: "absolute",
    top: -140,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: COLORS.warningSoft,
    opacity: 0.52,
  },
  orbBottom: {
    position: "absolute",
    bottom: -170,
    left: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: COLORS.accentSoft,
    opacity: 0.52,
  },
  container: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  navRow: {
    gap: 10,
    paddingRight: 12,
  },
  navChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(255,252,246,0.9)",
    ...CARD_SHADOW,
  },
  navChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  navChipText: {
    color: COLORS.textGray,
    fontWeight: "700",
    fontSize: 12,
  },
  navChipTextActive: {
    color: COLORS.cream,
  },
  heroCard: {
    borderRadius: 26,
    padding: 20,
    gap: 10,
    ...HERO_SHADOW,
  },
  heroEyebrow: {
    color: "#D8EAE7",
    fontSize: 11,
    letterSpacing: 2,
    fontFamily: FONTS.mono,
  },
  heroTitle: {
    color: COLORS.cream,
    fontSize: 24,
    fontFamily: FONTS.displayBold,
    fontWeight: "700",
  },
  heroSubtitle: {
    color: "#D9E8E1",
    lineHeight: 20,
    fontSize: 13,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
    flexWrap: "wrap",
  },
  metricCard: {
    minWidth: 110,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "rgba(255,253,249,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,253,249,0.09)",
  },
  metricLabel: {
    color: "#D8EAE7",
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  metricValue: {
    color: COLORS.cream,
    marginTop: 4,
    fontWeight: "700",
    fontSize: 15,
  },
});
