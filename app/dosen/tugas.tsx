import { AdminShell } from "@/components/admin-panel/admin-shell";
import {
  CARD_SHADOW,
  COLORS
} from "@/components/admin-panel/admin-theme";
import { ThemedText } from "@/components/themed-text";
import {
  type SubmissionStatus,
  type TaskSubmission,
  useAuth,
} from "@/context/auth-context";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

const statusBadgeStyle = (status: SubmissionStatus) => {
  if (status === "reviewed") {
    return { bg: "#DCFCE7", text: COLORS.success, label: "DITERIMA" };
  }
  if (status === "rejected") {
    return { bg: "#FEE2E2", text: COLORS.danger, label: "DITOLAK" };
  }
  return { bg: "#FEF3C7", text: COLORS.warning, label: "MENUNGGU" };
};

// 🔹 Helper: Format sisa waktu deadline
const getRemainingTime = (dueAt: string) => {
  const diff = new Date(dueAt).getTime() - Date.now();
  if (diff <= 0) return { text: "⚠️ Telah lewat", color: COLORS.danger, isUrgent: true };
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  const isUrgent = diff < 24 * 60 * 60 * 1000;
  const color = isUrgent ? COLORS.danger : COLORS.primary;
  
  if (days > 0) return { text: `⏳ ${days}h ${hours}j lagi`, color, isUrgent };
  if (hours > 0) return { text: `⏳ ${hours}j ${minutes}m lagi`, color, isUrgent };
  return { text: `⏳ ${minutes}m lagi`, color, isUrgent: true };
};

export default function DosenTugasScreen() {
  const {
    isHydrated,
    session,
    tasks,
    submissions,
    addCourseTask,
    updateCourseTask,
    deleteCourseTask,
    reviewSubmission,
  } = useAuth();

  const router = useRouter();

  const [pengampuOptions, setPengampuOptions] = useState<Array<{ courseName: string; className: string }>>([]);
  const myCourses = useMemo(() => {
    const source = pengampuOptions.length > 0 ? pengampuOptions.map((p) => p.courseName) : (session?.teachingCourses || []);
    return Array.from(new Set(source));
  }, [pengampuOptions, session?.teachingCourses]);

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => 
      myCourses.some(mc => mc.trim().toLowerCase() === t.courseName.trim().toLowerCase())
    );
  }, [tasks, myCourses]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter(s => 
      filteredTasks.some(t => t.title.trim().toLowerCase() === s.taskTitle.trim().toLowerCase())
    );
  }, [submissions, filteredTasks]);

  // Form State
  const [taskTitle, setTaskTitle] = useState("");
  const [taskCourseName, setTaskCourseName] = useState("");
  const [taskClassName, setTaskClassName] = useState("4A");
  const [taskDate, setTaskDate] = useState(new Date());
  
  // State untuk modal datetime picker
  const [showDateTimeModal, setShowDateTimeModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<TaskSubmission | null>(null);
  const [reviewStatus, setReviewStatus] = useState<SubmissionStatus>("reviewed");
  const [scoreInput, setScoreInput] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  
  // ✅ State untuk tracking proses delete
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const classOptions = useMemo(() => {
    const items = pengampuOptions
      .filter((p) => p.courseName.trim().toLowerCase() === taskCourseName.trim().toLowerCase())
      .map((p) => p.className.toUpperCase());
    const unique = Array.from(new Set(items));
    return unique.length > 0 ? unique : ["4A", "4B", "4C"];
  }, [pengampuOptions, taskCourseName]);

  const pendingCount = useMemo(
    () => filteredSubmissions.filter((item) => item.status === "submitted").length,
    [filteredSubmissions],
  );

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
    if (!taskCourseName && myCourses.length > 0) {
      setTaskCourseName(myCourses[0]);
    }
    const now = new Date();
    setSelectedDate(now.toISOString().split('T')[0]);
    setSelectedTime(now.toTimeString().slice(0, 5));
  }, [myCourses]);

  useEffect(() => {
    if (!classOptions.includes(taskClassName.toUpperCase())) {
      setTaskClassName(classOptions[0] ?? "4A");
    }
  }, [classOptions, taskClassName]);

  useEffect(() => {
    if (selectedDate && selectedTime) {
      const [year, month, day] = selectedDate.split('-').map(Number);
      const [hours, minutes] = selectedTime.split(':').map(Number);
      const newDate = new Date(year, month - 1, day, hours, minutes);
      setTaskDate(newDate);
    }
  }, [selectedDate, selectedTime]);

  const handleOpenDrive = async (url: string) => {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Gagal", "Link Google Drive tidak valid.");
      return;
    }
    await Linking.openURL(url);
  };

  const resetTaskForm = () => {
    setTaskTitle("");
    setTaskCourseName(myCourses[0] || "");
    const now = new Date();
    setTaskDate(now);
    setTaskClassName("4A");
    setSelectedDate(now.toISOString().split('T')[0]);
    setSelectedTime(now.toTimeString().slice(0, 5));
    setEditingTaskId(null);
  };

  const handleEditTask = (task: (typeof filteredTasks)[number]) => {
    setTaskTitle(task.title);
    setTaskCourseName(task.courseName);
    setTaskClassName(task.courseName ? (classOptions[0] ?? "4A") : "4A");
    // Set the actual className from the task data (stored in filteredTasks)
    // We derive it from the task; also pre-select the correct class chip
    const dueDate = new Date(task.dueAt);
    setTaskDate(dueDate);
    setSelectedDate(dueDate.toISOString().split('T')[0]);
    setSelectedTime(dueDate.toTimeString().slice(0, 5));
    setEditingTaskId(task.id);
    setShowDateTimeModal(false);
  };

  const handleSaveTask = async () => {
    if (!taskTitle.trim() || !taskCourseName.trim() || !taskClassName.trim()) {
      Alert.alert("Isian Belum Lengkap", "Lengkapi judul, mata kuliah, dan kelas.");
      return;
    }

    // Hanya validasi tanggal masa lalu saat tambah tugas baru, bukan saat edit
    if (!editingTaskId && taskDate < new Date()) {
      Alert.alert("Tanggal Tidak Valid", "Batas waktu tidak boleh di masa lalu.");
      return;
    }

    if (editingTaskId) {
      const oldTask = tasks.find(t => t.id === editingTaskId);
      if (oldTask && new Date(oldTask.dueAt).getTime() !== taskDate.getTime()) {
        const confirm = await new Promise<boolean>((resolve) => {
          Alert.alert(
            "Ubah Deadline",
            "Perubahan deadline akan memengaruhi semua mahasiswa. Lanjutkan?",
            [
              { text: "Batal", style: "cancel", onPress: () => resolve(false) },
              { text: "Ya, Lanjutkan", onPress: () => resolve(true) }
            ]
          );
        });
        if (!confirm) return;
      }
    }

    const result = editingTaskId
      ? await updateCourseTask({
          taskId: editingTaskId,
          title: taskTitle.trim(),
          courseName: taskCourseName.trim(),
          className: taskClassName.trim().toUpperCase(),
          dueAt: taskDate.toISOString(),
        })
      : await addCourseTask({
          title: taskTitle.trim(),
          courseName: taskCourseName.trim(),
          className: taskClassName.trim().toUpperCase(),
          dueAt: taskDate.toISOString(),
        });

    if (!result.ok) {
      Alert.alert("Gagal", result.message);
      return;
    }

    Alert.alert("Berhasil", result.message);
    resetTaskForm();
  };

  // ✅ FUNCTION DELETE TASK - Bisa langsung dipakai
  const handleDeleteTask = (taskId: string, title: string) => {
    Alert.alert("Hapus Tugas", `Yakin ingin menghapus tugas "${title}"?`, [
      { text: "Batal", style: "cancel" },
      { 
        text: "Hapus", 
        style: "destructive", 
        onPress: async () => {
          try {
            setDeletingTaskId(taskId);
            const res = await deleteCourseTask(taskId);
            if (res.ok) {
              Alert.alert("Berhasil", res.message || "Tugas berhasil dihapus");
              if (editingTaskId === taskId) {
                resetTaskForm();
              }
            } else {
              Alert.alert("Gagal", res.message || "Terjadi kesalahan saat menghapus tugas.");
            }
          } catch (error: any) {
            console.error("Delete task error:", error);
            Alert.alert("Error", error?.message || "Terjadi kesalahan sistem. Silakan coba lagi.");
          } finally {
            setDeletingTaskId(null);
          }
        }
      }
    ]);
  };

  const openReviewForm = (submissionId: string) => {
    const target = submissions.find((item) => item.id === submissionId);
    if (!target) return;
    setSelectedSubmission(target);
    setReviewStatus(target.status === "rejected" ? "rejected" : "reviewed");
    setScoreInput(target.score !== null ? String(target.score) : "");
    setReviewNote(target.reviewNote ?? "");
  };

  const handleSaveReview = async () => {
    if (!selectedSubmission) return;
    const result = await reviewSubmission({
      submissionId: selectedSubmission.id,
      status: reviewStatus,
      score: scoreInput ? Number(scoreInput) : null,
      reviewNote,
    });
    if (result.ok) {
      Alert.alert("Berhasil", result.message);
      setSelectedSubmission(null);
    }
  };

  const generateDates = () => {
    const dates = [];
    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      dates.push(date);
    }
    return dates;
  };

  const generateTimes = () => {
    const times = [];
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 15) {
        const hour = h.toString().padStart(2, '0');
        const minute = m.toString().padStart(2, '0');
        times.push(`${hour}:${minute}`);
      }
    }
    return times;
  };

  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr) return "-";
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString("id-ID", { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatTimeDisplay = (timeStr: string) => {
    if (!timeStr) return "-";
    const [hours, minutes] = timeStr.split(':');
    return `${hours}:${minutes}`;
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
      title="Kelola Tugas Kuliah"
      subtitle="Atur penugasan mahasiswa untuk mata kuliah yang Anda ampu."
      metrics={[
        { label: "Mata Kuliah", value: `${myCourses.length} matkul` },
        { label: "Tugas Aktif", value: `${filteredTasks.length} item` },
        { label: "Pending Review", value: `${pendingCount} item` },
      ]}
    >
      {/* FORM INPUT TUGAS */}
      <View style={styles.formCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          {editingTaskId ? "Edit Tugas" : "Tambah Tugas Baru"}
        </ThemedText>
        
        <TextInput
          value={taskTitle}
          onChangeText={setTaskTitle}
          style={styles.input}
          placeholder="Judul tugas (Contoh: Tugas 1 - Dasar Pemrograman)"
          placeholderTextColor={COLORS.textGray}
        />
        
        <View style={styles.courseSelectRow}>
          <ThemedText style={styles.courseSelectLabel}>Mata Kuliah Diampu:</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8}}>
            {myCourses.map(course => (
              <TouchableOpacity 
                key={course}
                style={[styles.courseChip, taskCourseName === course && styles.courseChipActive]}
                onPress={() => setTaskCourseName(course)}
              >
                <ThemedText style={[styles.courseChipText, taskCourseName === course && styles.courseChipTextActive]}>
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
                style={[styles.courseChip, taskClassName === kelas && styles.courseChipActive]}
                onPress={() => setTaskClassName(kelas)}
              >
                <ThemedText style={[styles.courseChipText, taskClassName === kelas && styles.courseChipTextActive]}>
                  {kelas}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <TouchableOpacity 
          style={styles.dateTimeButton}
          onPress={() => setShowDateTimeModal(true)}
          activeOpacity={0.7}
        >
          <View style={styles.dateTimeLeft}>
            <Ionicons name="calendar-outline" size={20} color={COLORS.primary} />
            <View>
              <ThemedText style={styles.dateTimeLabel}>Batas Pengumpulan</ThemedText>
              <ThemedText style={styles.dateTimeValue}>
                {formatDateDisplay(selectedDate)} • {formatTimeDisplay(selectedTime)} WIB
              </ThemedText>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textGray} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSaveTask()}>
          <Ionicons name="save-outline" size={18} color={COLORS.cream} />
          <ThemedText style={styles.primaryBtnText}>
            {editingTaskId ? "Simpan Perubahan" : "Posting Tugas"}
          </ThemedText>
        </TouchableOpacity>

        {editingTaskId && (
          <TouchableOpacity style={styles.cancelBtn} onPress={resetTaskForm}>
            <ThemedText style={styles.cancelBtnText}>Batal Edit</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      {/* MODAL PILIH TANGGAL & WAKTU */}
      <Modal
        visible={showDateTimeModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDateTimeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <ThemedText type="defaultSemiBold" style={styles.modalTitle}>
                Pilih Batas Waktu
              </ThemedText>
              <TouchableOpacity onPress={() => setShowDateTimeModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.textDark} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <ThemedText style={styles.modalSectionTitle}>Tanggal</ThemedText>
              <View style={styles.dateGrid}>
                {generateDates().map((date, index) => {
                  const dateStr = date.toISOString().split('T')[0];
                  const isSelected = selectedDate === dateStr;
                  const dayName = date.toLocaleDateString("id-ID", { weekday: 'short' });
                  const dayNum = date.getDate();
                  const monthName = date.toLocaleDateString("id-ID", { month: 'short' });
                  
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[styles.dateCell, isSelected && styles.dateCellActive]}
                      onPress={() => setSelectedDate(dateStr)}
                    >
                      <ThemedText style={[styles.dateCellDay, isSelected && styles.dateCellDayActive]}>
                        {dayName}
                      </ThemedText>
                      <ThemedText style={[styles.dateCellNum, isSelected && styles.dateCellNumActive]}>
                        {dayNum} {monthName}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <ThemedText style={styles.modalSectionTitle}>Waktu</ThemedText>
              <View style={styles.timeGrid}>
                {generateTimes().map((time, index) => {
                  const isSelected = selectedTime === time;
                  const [hours, minutes] = time.split(':');
                  const displayTime = `${hours}:${minutes}`;
                  
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[styles.timeCell, isSelected && styles.timeCellActive]}
                      onPress={() => setSelectedTime(time)}
                    >
                      <ThemedText style={[styles.timeCellText, isSelected && styles.timeCellTextActive]}>
                        {displayTime}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity 
                style={styles.modalCancelButton}
                onPress={() => setShowDateTimeModal(false)}
              >
                <ThemedText style={styles.modalCancelText}>Batal</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.modalSaveButton}
                onPress={() => setShowDateTimeModal(false)}
              >
                <ThemedText style={styles.modalSaveText}>Simpan</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* DAFTAR MASTER TUGAS - Dengan Tombol Hapus */}
      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Daftar Tugas Anda</ThemedText>
        {filteredTasks.length === 0 ? (
          <ThemedText style={styles.emptyText}>Belum ada tugas yang Anda kirimkan.</ThemedText>
        ) : (
          [...filteredTasks].sort((a,b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()).map((task) => {
            const remaining = getRemainingTime(task.dueAt);
            const isUrgent = remaining.isUrgent;
            return (
              <View 
                key={task.id} 
                style={[
                  styles.assignmentCard,
                  isUrgent && { borderLeftColor: COLORS.danger, backgroundColor: "#FEF2F2" }
                ]}
              >
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.studentName}>{task.title}</ThemedText>
                  <ThemedText style={styles.studentInfo}>{task.courseName}</ThemedText>
                  <ThemedText style={[styles.reviewMeta, { color: remaining.color }]}>
                    📅 {new Date(task.dueAt).toLocaleString("id-ID")} • {remaining.text}
                  </ThemedText>
                </View>
                <View style={styles.assignmentActions}>
                  <TouchableOpacity 
                    style={styles.assignmentActionBtn} 
                    onPress={() => handleEditTask(task)}
                    disabled={deletingTaskId === task.id}
                    activeOpacity={0.75}
                    hitSlop={10}
                  >
                    <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                  </TouchableOpacity>
                  {/* 🔴 TOMBOL HAPUS TASK */}
                  <TouchableOpacity 
                    style={styles.assignmentDeleteBtn} 
                    onPress={() => void handleDeleteTask(task.id, task.title)}
                    disabled={deletingTaskId === task.id}
                    activeOpacity={0.75}
                    hitSlop={10}
                  >
                    {deletingTaskId === task.id ? (
                      <ActivityIndicator size="small" color={COLORS.danger} />
                    ) : (
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* LIST PENGUMPULAN */}
      <View style={styles.listCard}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Review Submission</ThemedText>
        {filteredSubmissions.length === 0 ? (
          <ThemedText style={styles.emptyText}>Belum ada pengumpulan mahasiswa untuk tugas Anda.</ThemedText>
        ) : (
          filteredSubmissions.map((item) => {
            const badge = statusBadgeStyle(item.status);
            return (
              <View key={item.id} style={styles.submissionCard}>
                <View style={styles.submissionHeader}>
                  <View style={{flex: 1}}>
                    <ThemedText style={styles.studentName}>{item.studentName}</ThemedText>
                    <ThemedText style={styles.studentInfo}>{item.studentNim} • {item.taskTitle}</ThemedText>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <ThemedText style={[styles.statusText, { color: badge.text }]}>{badge.label}</ThemedText>
                  </View>
                </View>
                
                <View style={{flexDirection: 'row', gap: 8, marginTop: 10}}>
                  <TouchableOpacity style={[styles.secondaryBtn, {flex: 1}]} onPress={() => void handleOpenDrive(item.driveLink)}>
                    <Ionicons name="open-outline" size={14} color={COLORS.primary} />
                    <ThemedText style={styles.secondaryBtnText}>Link Drive</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.secondaryBtn, {flex: 1}]} onPress={() => openReviewForm(item.id)}>
                    <Ionicons name="checkbox-outline" size={14} color={COLORS.primary} />
                    <ThemedText style={styles.secondaryBtnText}>Nilai & Review</ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* MODAL / FORM REVIEW */}
      {selectedSubmission && (
        <View style={styles.formCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Penilaian: {selectedSubmission.studentName}</ThemedText>
          <View style={styles.statusRow}>
            {(["reviewed", "rejected"] as SubmissionStatus[]).map((status) => (
              <TouchableOpacity
                key={status}
                style={[styles.statusPick, reviewStatus === status && styles.statusPickActive]}
                onPress={() => setReviewStatus(status)}
              >
                <ThemedText style={[styles.statusPickText, reviewStatus === status && styles.statusPickTextActive]}>
                  {status === "reviewed" ? "Terima" : "Tolak"}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={scoreInput}
            onChangeText={setScoreInput}
            style={styles.input}
            placeholder="Input Nilai (Contoh: 85)"
            keyboardType="numeric"
          />
          <TextInput
            value={reviewNote}
            onChangeText={setReviewNote}
            style={[styles.input, styles.textArea]}
            placeholder="Beri catatan koreksi untuk mahasiswa..."
            multiline
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSaveReview()}>
            <ThemedText style={styles.primaryBtnText}>Simpan Penilaian</ThemedText>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setSelectedSubmission(null)} style={{alignItems: 'center', marginTop: 5}}>
            <ThemedText style={{color: COLORS.danger, fontSize: 13, fontWeight: '600'}}>Batal</ThemedText>
          </TouchableOpacity>
        </View>
      )}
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
    gap: 12,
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
  sectionTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: "700", marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    color: COLORS.textDark,
    backgroundColor: COLORS.surfaceAlt,
  },
  dateTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    backgroundColor: COLORS.surfaceAlt,
  },
  dateTimeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  dateTimeLabel: {
    fontSize: 11,
    color: COLORS.textGray,
    fontWeight: '500',
  },
  dateTimeValue: {
    fontSize: 14,
    color: COLORS.textDark,
    fontWeight: '600',
    marginTop: 2,
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  primaryBtn: {
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  cancelBtn: { padding: 10, alignItems: 'center' },
  cancelBtnText: { color: COLORS.danger, fontWeight: '600' },
  secondaryBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F7FAFF",
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 12 },
  assignmentCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F7FAFF",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  assignmentActions: { flexDirection: "row", gap: 8 },
  assignmentActionBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#EAF2FF" },
  assignmentDeleteBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#FEF2F2" },
  studentName: { color: COLORS.textDark, fontWeight: "700", fontSize: 14 },
  studentInfo: { color: COLORS.textGray, fontSize: 12, marginTop: 2 },
  reviewMeta: { marginTop: 4, fontSize: 11, fontWeight: '600' },
  submissionCard: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: "#F7FAFF", borderRadius: 12, padding: 12, marginBottom: 8 },
  submissionHeader: { flexDirection: "row", justifyContent: 'space-between' },
  statusBadge: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  statusText: { fontSize: 10, fontWeight: "800" },
  statusRow: { flexDirection: "row", gap: 10, marginBottom: 5 },
  statusPick: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingVertical: 12, alignItems: "center", backgroundColor: COLORS.surface },
  statusPickActive: { borderColor: COLORS.primary, backgroundColor: "#EAF2FF" },
  statusPickText: { color: COLORS.textGray, fontWeight: "600" },
  statusPickTextActive: { color: COLORS.primary, fontWeight: "700" },
  emptyText: { color: COLORS.textGray, fontSize: 12, fontStyle: 'italic', textAlign: 'center', padding: 20 },
  courseSelectRow: { gap: 8, marginBottom: 4 },
  courseSelectLabel: { fontSize: 12, color: COLORS.textGray, fontWeight: '600' },
  courseChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border },
  courseChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  courseChipText: { fontSize: 13, color: COLORS.textDark, fontWeight: '500' },
  courseChipTextActive: { color: '#FFFFFF' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 18,
    color: COLORS.textDark,
  },
  modalBody: {
    padding: 20,
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textDark,
    marginBottom: 12,
    marginTop: 8,
  },
  dateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  dateCell: {
    width: '30%',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
  },
  dateCellActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateCellDay: {
    fontSize: 11,
    color: COLORS.textGray,
    fontWeight: '500',
  },
  dateCellDayActive: {
    color: COLORS.cream,
  },
  dateCellNum: {
    fontSize: 13,
    color: COLORS.textDark,
    fontWeight: '600',
    marginTop: 4,
  },
  dateCellNumActive: {
    color: COLORS.cream,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeCell: {
    width: '22%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeCellActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  timeCellText: {
    fontSize: 12,
    color: COLORS.textDark,
    fontWeight: '600',
  },
  timeCellTextActive: {
    color: COLORS.cream,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 10,
  },
  modalCancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modalCancelText: {
    color: COLORS.textDark,
    fontWeight: '600',
  },
  modalSaveButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  modalSaveText: {
    color: COLORS.cream,
    fontWeight: '700',
  },
});

