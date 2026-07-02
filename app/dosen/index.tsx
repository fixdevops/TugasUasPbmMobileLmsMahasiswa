import { AdminNavChips } from "@/components/admin-panel/admin-shell";
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  HERO_SHADOW,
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

export default function DosenScreen() {
  const router = useRouter();
  const {
    session,
    submissions,
    tasks,
    attendanceSessions,
    attendanceRecords,
    logout,
    refreshData,
    isSyncingData,
    isSupabaseEnabled,
  } = useAuth();

  const heroAnim = useRef(new Animated.Value(0)).current;
  const statsAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(140, [
      Animated.timing(heroAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(statsAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  const entryStyle = (anim: Animated.Value) => ({
    opacity: anim,
    transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [15, 0] }) }],
  });

  // Lecturer specific course filtering
  const myCourses = useMemo(() => session?.teachingCourses || [], [session]);

  const myTasks = useMemo(() => {
    return tasks.filter(t => 
      myCourses.some(mc => mc.trim().toLowerCase() === t.courseName.trim().toLowerCase())
    );
  }, [tasks, myCourses]);

  const mySubmissions = useMemo(() => {
    return submissions.filter(s => 
      myTasks.some(t => t.title.trim().toLowerCase() === s.taskTitle.trim().toLowerCase())
    );
  }, [submissions, myTasks]);

  const pendingReviewCount = useMemo(() => mySubmissions.filter(s => s.status === "submitted").length, [mySubmissions]);
  const activeAttendanceCount = useMemo(() => attendanceSessions.filter(s => s.status === "active").length, [attendanceSessions]);

  const stats = useMemo(() => [
    { label: "Mata Kuliah", value: myCourses.length, icon: "school-outline" as const, color: COLORS.primary, meta: "Diampu" },
    { label: "Tugas", value: myTasks.length, icon: "book-outline" as const, color: COLORS.warning, meta: `${pendingReviewCount} Baru` },
    { label: "Absensi", value: attendanceRecords.length, icon: "finger-print-outline" as const, color: COLORS.success, meta: activeAttendanceCount > 0 ? "Sesi Aktif" : "Selesai" },
  ], [myCourses, myTasks, pendingReviewCount, attendanceRecords, activeAttendanceCount]);

  const menuItems = [
    { title: "Manajemen Materi", sub: "Upload modul & rujukan kuliah.", href: "/dosen/materials" as Href, icon: "layers-outline" as const, color: COLORS.warning },
    { title: "Manajemen Tugas", sub: "Buat tugas & review nilai.", href: "/dosen/tugas" as Href, icon: "book-outline" as const, color: COLORS.primary },
    { title: "Sistem Presensi", sub: "Kelola barcode & kehadiran.", href: "/dosen/absensi" as Href, icon: "finger-print-outline" as const, color: COLORS.success },
    { title: "Persetujuan Izin", sub: "Approve pengajuan izin mhs.", href: "/dosen/izin" as Href, icon: "calendar-outline" as const, color: COLORS.danger },
    { title: "Laporan & Rekap", sub: "Export data ke CSV/Excel.", href: "/dosen/reports" as Href, icon: "stats-chart-outline" as const, color: COLORS.accent },
  ];

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (confirm("Logout dari akun Dosen?")) void logout();
    } else {
      Alert.alert("Logout", "Sesi akan berakhir.", [{ text: "Batal" }, { text: "Logout", style: 'destructive', onPress: () => void logout() }]);
    }
  };

  return (
    <View style={styles.screen}>
      <LinearGradient colors={[COLORS.backgroundTop, COLORS.background]} style={StyleSheet.absoluteFill} />
      
      <ScrollView contentContainerStyle={styles.content}>
        <AdminNavChips />

        <Animated.View style={[styles.hero, entryStyle(heroAnim)]}>
          <LinearGradient colors={[COLORS.primaryDark, COLORS.primary]} style={styles.heroCard} start={{x:0, y:0}} end={{x:1, y:1}}>
            <View style={styles.heroHeader}>
              <View>
                <ThemedText style={styles.heroEyebrow}>DOSEN PORTAL</ThemedText>
                <ThemedText style={styles.heroTitle}>Halo, {session?.name ?? "Dosen"}</ThemedText>
                <ThemedText style={styles.heroSubtitle}>Kelola perkuliahan Anda dengan efisien hari ini.</ThemedText>
              </View>
              <View style={[styles.statusTag, { backgroundColor: isSupabaseEnabled ? COLORS.success + '25' : COLORS.warning + '25' }]}>
                <ThemedText style={[styles.statusText, { color: isSupabaseEnabled ? "#60E0A0" : "#FBBF24" }]}>
                  {isSupabaseEnabled ? "Online" : "Offline"}
                </ThemedText>
              </View>
            </View>

            <TouchableOpacity style={styles.syncBtn} onPress={() => refreshData()} disabled={isSyncingData}>
              {isSyncingData ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="sync" size={16} color="#FFF" />}
              <ThemedText style={styles.syncText}>{isSyncingData ? "Sinkronisasi..." : "Refresh Data"}</ThemedText>
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[styles.statsGrid, entryStyle(statsAnim)]}>
          {stats.map((s, i) => (
            <View key={i} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: s.color + '15' }]}>
                <Ionicons name={s.icon} size={18} color={s.color} />
              </View>
              <ThemedText style={styles.statValue}>{s.value}</ThemedText>
              <ThemedText style={styles.statLabel}>{s.label}</ThemedText>
              <ThemedText style={[styles.statMeta, { color: s.color }]}>{s.meta}</ThemedText>
            </View>
          ))}
        </Animated.View>

        <View style={styles.menuSection}>
          <ThemedText style={styles.sectionTitle}>Menu Utama Dosen</ThemedText>
          <View style={styles.menuList}>
            {menuItems.map((item, i) => (
              <TouchableOpacity key={i} style={[styles.menuItem, { borderLeftColor: item.color }]} onPress={() => router.push(item.href)}>
                <View style={[styles.menuIconWrap, { backgroundColor: item.color + '10' }]}>
                  <Ionicons name={item.icon} size={22} color={item.color} />
                </View>
                <View style={{flex: 1}}>
                  <ThemedText style={styles.menuTitleText}>{item.title}</ThemedText>
                  <ThemedText style={styles.menuSubText}>{item.sub}</ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={16} color={COLORS.textGray} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
          <ThemedText style={styles.logoutText}>Keluar Sesi Dosen</ThemedText>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 60, gap: 20 },
  hero: { borderRadius: 24, overflow: 'hidden', ...HERO_SHADOW },
  heroCard: { padding: 22, gap: 20 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroEyebrow: { color: 'rgba(255,255,255,0.6)', fontSize: 10, letterSpacing: 2 },
  heroTitle: { color: '#FFF', fontSize: 24, fontWeight: '800', marginTop: 4 },
  heroSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 },
  statusTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700' },
  syncBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, gap: 8 },
  syncText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  statsGrid: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW },
  statIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statValue: { fontSize: 22, fontWeight: '800', color: COLORS.textDark },
  statLabel: { fontSize: 12, color: COLORS.textGray, marginTop: 2 },
  statMeta: { fontSize: 10, fontWeight: '700', marginTop: 4 },
  menuSection: { gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textDark, marginLeft: 4 },
  menuList: { gap: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: COLORS.border, borderLeftWidth: 5, gap: 14, ...CARD_SHADOW },
  menuIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  menuTitleText: { fontSize: 15, fontWeight: '700', color: COLORS.textDark },
  menuSubText: { fontSize: 12, color: COLORS.textGray, marginTop: 2 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: '#FFEEEE' },
  logoutText: { color: COLORS.danger, fontWeight: '700', fontSize: 15 },
});
