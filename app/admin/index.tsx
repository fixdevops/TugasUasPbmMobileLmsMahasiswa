import { AdminNavChips } from "@/components/admin-panel/admin-shell";
import {
  CARD_SHADOW,
  COLORS,
  HERO_SHADOW
} from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { type Href, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

export default function AdminScreen() {
  const router = useRouter();
  const {
    session,
    students,
    lecturers,
    submissions,
    attendanceSessions,
    logout,
    refreshData,
    isSyncingData,
    isSupabaseEnabled,
  } = useAuth();

  const heroAnim = useRef(new Animated.Value(0)).current;
  const statsAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(150, [
      Animated.timing(heroAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(statsAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();
  }, [heroAnim, statsAnim]);

  const entryStyle = (anim: Animated.Value) => ({
    opacity: anim,
    transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
  });

  const activeSessionsCount = useMemo(() => attendanceSessions.filter(s => s.status === "active").length, [attendanceSessions]);

  const statsSummary = useMemo(() => [
    {
      key: "users",
      label: "TOTAL PENGGUNA",
      value: students.length + lecturers.length,
      icon: "people-outline" as const,
      accent: COLORS.accent,
      meta: `${students.length} Mhs • ${lecturers.length} Dosen`,
    },
    {
      key: "monitoring",
      label: "MONITORING AKTIF",
      value: activeSessionsCount,
      icon: "shield-checkmark-outline" as const,
      accent: COLORS.primary,
      meta: "Sesi Presensi Berjalan",
    },
    {
      key: "reports",
      label: "DATA DATABASE",
      value: submissions.length,
      icon: "server-outline" as const,
      accent: COLORS.warning,
      meta: "Submissions Terpantau",
    },
  ], [students.length, lecturers.length, activeSessionsCount, submissions.length]);

  const adminMenus = [
    { title: "Manajemen Mahasiswa", sub: "Data akun & filter angkatan.", href: "/admin/mahasiswa" as Href, icon: "people-outline", color: COLORS.accent },
    { title: "Manajemen Dosen", sub: "Setup akun & matkul diampu.", href: "/admin/dosen" as Href, icon: "school-outline", color: COLORS.success },
    { title: "Monitoring Global", sub: "Cek log absen & izin masuk.", href: "/admin/reports" as Href, icon: "analytics-outline", color: COLORS.primary },
    { title: "Database Materi", sub: "Control semua modul belajar.", href: "/admin/materials" as Href, icon: "layers-outline", color: COLORS.warning },
    { title: "Audit Master Tugas", sub: "Overview penugasan global.", href: "/admin/tugas" as Href, icon: "book-outline", color: COLORS.primary },
  ];

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (confirm("Logout dari sesi Admin?")) void logout();
    } else {
      Alert.alert("Logout Admin", "Keluar dari sistem pengawasan?", [{ text: "Batal" }, { text: "Logout", style: 'destructive', onPress: () => void logout() }]);
    }
  };

  // Redirection is handled by _layout.tsx.
  if (!session || session.role !== "admin") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <LinearGradient colors={["#F8FAFC", "#EEF2F6"]} style={StyleSheet.absoluteFill} />
      
      <ScrollView contentContainerStyle={styles.content}>
        <AdminNavChips />

        <Animated.View style={[styles.hero, entryStyle(heroAnim)]}>
          <LinearGradient colors={["#0F172A", "#1E293B"]} style={styles.heroCard} start={{x:0, y:0}} end={{x:1, y:1}}>
            <View style={styles.heroRow}>
              <View style={{flex: 1}}>
                <ThemedText style={styles.heroEyebrow}>SYSTEM ADMINISTRATOR</ThemedText>
                <ThemedText style={styles.heroTitle}>Halo, {session.name.split(' ')[0]}</ThemedText>
                <ThemedText style={styles.heroSubtitle}>Overview seluruh aktivitas akademik di aplikasi.</ThemedText>
              </View>
              <View style={styles.onlineBadge}>
                <View style={[styles.dot, { backgroundColor: isSupabaseEnabled ? COLORS.success : COLORS.warning }]} />
                <ThemedText style={styles.onlineText}>{isSupabaseEnabled ? "Online" : "Offline"}</ThemedText>
              </View>
            </View>

            <TouchableOpacity style={styles.syncBtn} onPress={() => refreshData()} disabled={isSyncingData}>
              {isSyncingData ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="flash-outline" size={16} color="#FFF" />}
              <ThemedText style={styles.syncText}>{isSyncingData ? "Updating..." : "Force Sync Data"}</ThemedText>
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[styles.statsGrid, entryStyle(statsAnim)]}>
          {statsSummary.map((stat) => (
            <View key={stat.key} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: stat.accent + '10' }]}>
                <Ionicons name={stat.icon} size={18} color={stat.accent} />
              </View>
              <ThemedText style={styles.statValue}>{stat.value}</ThemedText>
              <ThemedText style={styles.statLabel}>{stat.label}</ThemedText>
              <ThemedText style={[styles.statMeta, { color: stat.accent }]}>{stat.meta}</ThemedText>
            </View>
          ))}
        </Animated.View>

        <View style={styles.menuSection}>
          <ThemedText style={styles.sectionTitle}>Administrator Controls</ThemedText>
          <View style={styles.menuList}>
            {adminMenus.map((menu, i) => (
              <TouchableOpacity key={i} style={styles.menuItem} onPress={() => router.push(menu.href)}>
                <View style={[styles.menuIcon, { backgroundColor: menu.color + '15' }]}>
                  <Ionicons name={menu.icon as any} size={22} color={menu.color} />
                </View>
                <View style={{flex: 1}}>
                  <ThemedText style={styles.menuTitleText}>{menu.title}</ThemedText>
                  <ThemedText style={styles.menuSubText}>{menu.sub}</ThemedText>
                </View>
                <Ionicons name="arrow-forward" size={18} color={COLORS.border} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="power-outline" size={20} color={COLORS.danger} />
          <ThemedText style={styles.logoutText}>Keluar Dashboard Admin</ThemedText>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 60, gap: 20 },
  hero: { borderRadius: 28, overflow: 'hidden', ...HERO_SHADOW },
  heroCard: { padding: 24, gap: 20 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between' },
  heroEyebrow: { color: 'rgba(255,255,255,0.5)', fontSize: 10, letterSpacing: 2, fontWeight: '700' },
  heroTitle: { color: '#FFF', fontSize: 26, fontWeight: '800', marginTop: 4 },
  heroSubtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 4 },
  onlineBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6, height: 28 },
  onlineText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  syncBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primary, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 14, gap: 10 },
  syncText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  statsGrid: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, backgroundColor: '#FFF', borderRadius: 24, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', ...CARD_SHADOW },
  statIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  statValue: { fontSize: 24, fontWeight: '800', color: '#1E293B' },
  statLabel: { fontSize: 10, color: '#64748B', fontWeight: '700', marginTop: 2 },
  statMeta: { fontSize: 10, fontWeight: '600', marginTop: 6 },
  menuSection: { gap: 14 },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: '#1E293B', marginLeft: 4 },
  menuList: { gap: 14 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: '#E2E8F0', gap: 16, ...CARD_SHADOW },
  menuIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  menuTitleText: { fontSize: 16, fontWeight: '700', color: '#1E293B' },
  menuSubText: { fontSize: 12, color: '#64748B', marginTop: 3 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF', borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: '#FEE2E2' },
  logoutText: { color: COLORS.danger, fontWeight: '700', fontSize: 15 },
});
