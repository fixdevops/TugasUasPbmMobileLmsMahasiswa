import { AdminShell } from "@/components/admin-panel/admin-shell";
import {
  CARD_SHADOW,
  COLORS
} from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import { type CourseMaterial, useAuth } from "@/context/auth-context";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const emptyForm = {
  title: "",
  courseName: "",
  className: "4A",
  summary: "",
  topics: "",
  readingMinutes: "30",
  driveUrl: "",
};

export default function DosenMaterialsScreen() {
  const {
    isHydrated,
    session,
    materials,
    addCourseMaterial,
    updateCourseMaterial,
    deleteCourseMaterial,
  } = useAuth();
  
  const router = useRouter();
  const [pengampuOptions, setPengampuOptions] = useState<Array<{ courseName: string; className: string }>>([]);
  const myCourses = useMemo(() => {
    const source = pengampuOptions.length > 0 ? pengampuOptions.map((p) => p.courseName) : (session?.teachingCourses || []);
    return Array.from(new Set(source));
  }, [pengampuOptions, session?.teachingCourses]);

  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<CourseMaterial | null>(null);
  const classOptions = useMemo(() => {
    const items = pengampuOptions
      .filter((p) => p.courseName.trim().toLowerCase() === form.courseName.trim().toLowerCase())
      .map((p) => p.className.toUpperCase());
    const unique = Array.from(new Set(items));
    return unique.length > 0 ? unique : ["4A", "4B", "4C"];
  }, [form.courseName, pengampuOptions]);

  // Filter materials for this lecturer
  const myMaterials = useMemo(() => {
    return materials.filter(
      (m) =>
        m.isActive &&
        myCourses.some(
          (mc) => mc.trim().toLowerCase() === m.courseName.trim().toLowerCase(),
        ),
    );
  }, [materials, myCourses]);

  const setField = (key: keyof typeof emptyForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const resetForm = () => {
    setForm({ ...emptyForm, courseName: myCourses[0] || "" });
    setEditing(null);
  };

  useEffect(() => {
    if (isHydrated) {
      if (!session) {
        router.replace("/login");
      } else if (session.role !== "lecturer") {
        router.replace("/admin/materials");
      }
    }
  }, [isHydrated, session, router]);

  useEffect(() => {
    const loadPengampu = async () => {
      if (!supabase || !session?.id) return;
      const { data: semester } = await supabase
        .from("semester_akademik")
        .select("id")
        .eq("aktif", true)
        .order("dibuat_pada", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!semester?.id) return;
      const { data } = await supabase
        .from("pengampu_kelas")
        .select("kelas:kelas_id(kode),mata_kuliah:mata_kuliah_id(nama)")
        .eq("semester_id", semester.id)
        .eq("dosen_profil_id", session.id);
      const mapped = (data ?? [])
        .map((row: any) => ({
          courseName: String(row?.mata_kuliah?.nama ?? "").trim(),
          className: String(row?.kelas?.kode ?? "").trim().toUpperCase(),
        }))
        .filter((x) => x.courseName && x.className);
      setPengampuOptions(mapped);
    };
    void loadPengampu();
  }, [session?.id]);

  useEffect(() => {
    if (!form.courseName && myCourses.length > 0) {
      setForm(prev => ({ ...prev, courseName: myCourses[0] }));
    }
  }, [myCourses]);

  useEffect(() => {
    if (!classOptions.includes(form.className.toUpperCase())) {
      setForm((prev) => ({ ...prev, className: classOptions[0] ?? "4A" }));
    }
  }, [classOptions, form.className]);

  const handleEdit = (item: CourseMaterial) => {
    setEditing(item);
    setForm({
      title: item.title,
      courseName: item.courseName,
      className: "4A",
      summary: item.summary,
      topics: item.topics.join(", "),
      readingMinutes: String(item.readingMinutes),
      driveUrl: item.driveUrl ?? "",
    });
  };

  const handleSave = async () => {
    if (!form.title || !form.courseName) {
      Alert.alert("Lengkapi Form", "Judul dan Mata Kuliah harus diisi.");
      return;
    }

    const payload = {
      title: form.title,
      courseName: form.courseName,
      className: form.className.trim().toUpperCase(),
      meetingLabel: "",
      date: new Date().toLocaleString("id-ID"),
      summary: form.summary,
      topics: form.topics.split(",").map(t => t.trim()).filter(t => t !== ""),
      assignment: "", // Tetap dikirim kosong agar kompatibel dengan schema
      readingMinutes: Number(form.readingMinutes || "0"),
      driveUrl: form.driveUrl,
    };

    const result = editing
      ? await updateCourseMaterial({ materialId: editing.id, ...payload })
      : await addCourseMaterial(payload);

    if (!result.ok) {
      Alert.alert("Gagal", result.message);
      return;
    }

    Alert.alert("Berhasil", result.message);
    resetForm();
  };

  const handleDelete = (materialId: string, title: string) => {
    if (Platform.OS === "web") {
      const confirmed = globalThis.confirm?.(`Hapus materi "${title}"?`) ?? false;
      if (!confirmed) return;
      void (async () => {
        const result = await deleteCourseMaterial(materialId);
        Alert.alert(result.ok ? "Berhasil" : "Gagal", result.message);
      })();
      return;
    }

    Alert.alert("Hapus Materi", `Hapus materi "${title}"?`, [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: async () => {
          const result = await deleteCourseMaterial(materialId);
          if (result.ok) Alert.alert("Berhasil", result.message);
        }
      }
    ]);
  };

  if (!isHydrated || !session || session.role !== "lecturer") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  return (
    <AdminShell
      eyebrow="PANEL DOSEN"
      title="Kelola Materi Kuliah"
      subtitle="Publikasikan materi belajar untuk mahasiswa di kelas Anda."
      metrics={[
        { label: "Materi Saya", value: `${myMaterials.length} item` },
        { label: "Status", value: editing ? "Mode Edit" : "Siap Posting" },
      ]}
    >
        <View style={styles.formCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            {editing ? "Edit Materi Kuliah" : "Posting Materi Baru"}
          </ThemedText>
          
          <TextInput value={form.title} onChangeText={(v) => setField("title", v)} style={styles.input} placeholder="Judul Materi" placeholderTextColor={COLORS.textGray} />
          
          <View style={styles.courseSelectRow}>
            <ThemedText style={styles.courseSelectLabel}>Pilih Mata Kuliah:</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8}}>
              {myCourses.map(course => (
                <TouchableOpacity 
                  key={course}
                  style={[styles.courseChip, form.courseName === course && styles.courseChipActive]}
                  onPress={() => setField("courseName", course)}
                >
                  <ThemedText style={[styles.courseChipText, form.courseName === course && styles.courseChipTextActive]}>
                    {course}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.courseSelectRow}>
            <ThemedText style={styles.courseSelectLabel}>Pilih Kelas:</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8}}>
              {classOptions.map((kelas) => (
                <TouchableOpacity
                  key={kelas}
                  style={[styles.courseChip, form.className === kelas && styles.courseChipActive]}
                  onPress={() => setField("className", kelas)}
                >
                  <ThemedText style={[styles.courseChipText, form.className === kelas && styles.courseChipTextActive]}>
                    {kelas}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <TextInput value={form.summary} onChangeText={(v) => setField("summary", v)} style={[styles.input, styles.textArea]} placeholder="Ringkasan isi materi..." placeholderTextColor={COLORS.textGray} multiline numberOfLines={3} textAlignVertical="top" />
          <TextInput value={form.topics} onChangeText={(v) => setField("topics", v)} style={[styles.input, styles.textArea]} placeholder="Daftar Topik (Pisahkan dengan koma)" placeholderTextColor={COLORS.textGray} multiline numberOfLines={2} textAlignVertical="top" />
          <TextInput value={form.readingMinutes} onChangeText={(v) => setField("readingMinutes", v)} style={styles.input} placeholder="Estimasi Waktu Baca (Menit)" placeholderTextColor={COLORS.textGray} keyboardType="numeric" />
          <TextInput value={form.driveUrl} onChangeText={(v) => setField("driveUrl", v)} style={styles.input} placeholder="Link Google Drive (Link PDF/Video)" placeholderTextColor={COLORS.textGray} />

          <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSave()}>
            <Ionicons name="cloud-upload-outline" size={18} color={COLORS.cream} />
            <ThemedText style={styles.primaryBtnText}>
              {editing ? "Update Materi" : "Publish Materi"}
            </ThemedText>
          </TouchableOpacity>

          {editing ? (
            <TouchableOpacity style={styles.secondaryBtn} onPress={resetForm}>
              <ThemedText style={styles.secondaryBtnText}>Batal Perubahan</ThemedText>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.listCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            Daftar Materi Anda ({myMaterials.length})
          </ThemedText>

          {myMaterials.length === 0 ? (
            <ThemedText style={styles.emptyText}>Anda belum memposting materi apapun.</ThemedText>
          ) : (
            myMaterials.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.itemTitle}>{item.title}</ThemedText>
                  <ThemedText style={styles.itemMeta}>
                    {item.courseName}
                  </ThemedText>
                  <ThemedText style={styles.itemMeta}>
                    {item.readingMinutes} min read
                  </ThemedText>
                </View>
                <View style={styles.actionRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.iconBtn,
                      pressed && styles.actionBtnPressed,
                    ]}
                    onPress={() => handleEdit(item)}
                    hitSlop={8}
                  >
                    <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.deleteBtn,
                      pressed && styles.actionBtnPressed,
                    ]}
                    onPress={() => void handleDelete(item.id, item.title)}
                    hitSlop={8}
                  >
                    <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                  </Pressable>
                </View>
              </View>
            ))
          )}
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
    marginBottom: 16
  },
  listCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
    marginBottom: 16
  },
  sectionTitle: {
    color: COLORS.textDark,
    marginBottom: 6,
    fontSize: 16,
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
  textArea: { minHeight: 80 },
  primaryBtn: {
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  secondaryBtn: {
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: "#F7FAFF",
    paddingVertical: 11,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "600" },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary
  },
  itemTitle: { color: COLORS.textDark, fontWeight: "700" },
  itemMeta: { marginTop: 4, color: COLORS.textGray, fontSize: 12 },
  actionRow: { flexDirection: "row", gap: 6 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF2FF",
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FEF2F2",
  },
  actionBtnPressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  emptyText: { color: COLORS.textGray, fontSize: 13, textAlign: 'center', padding: 20 },
  courseSelectRow: { gap: 8, marginBottom: 4 },
  courseSelectLabel: { fontSize: 12, color: COLORS.textGray, fontWeight: '600' },
  courseChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border },
  courseChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  courseChipText: { fontSize: 13, color: COLORS.textDark, fontWeight: '500' },
  courseChipTextActive: { color: '#FFFFFF' },
});
