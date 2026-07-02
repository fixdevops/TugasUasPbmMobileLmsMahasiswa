import { ThemedText } from "@/components/themed-text";
import { type LeaveRequestStatus, useAuth } from "@/context/auth-context";
import { hasSupabaseConfig, uploadFileToSupabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Button,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

// ===================== COLORS & CONSTANTS =====================
const COLORS_ATTENDANCE = {
  primary: "#0038D3",
  white: "#FFFFFF",
  background: "#F8FAFC",
  textMain: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
};

const COLORS_ACTIVITY = {
  primary: "#0038D3",
  background: "#F2F5FF",
  white: "#FFFFFF",
  textMain: "#1A1A1A",
  textGray: "#8E8E93",
  border: "#E2E8F0",
  accentBlue: "#2D60FF",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
};

const CATEGORIES = ["Sakit", "Izin Keluarga", "Lainnya"];

// ===================== HELPER FUNCTIONS =====================
const extractAttendanceCode = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const directMatch = trimmed.match(/ABS-[A-Z0-9-]+/i);
  if (directMatch?.[0]) return directMatch[0].toUpperCase();

  try {
    const parsed = JSON.parse(trimmed) as { code?: string; sessionCode?: string };
    const jsonCode = parsed.code ?? parsed.sessionCode ?? "";
    const jsonMatch = jsonCode.match(/ABS-[A-Z0-9-]+/i);
    if (jsonMatch?.[0]) return jsonMatch[0].toUpperCase();
  } catch {}

  try {
    const url = new URL(trimmed);
    const fromUrl =
      url.searchParams.get("code") ??
      url.searchParams.get("sessionCode") ??
      url.searchParams.get("attendance");
    const urlMatch = fromUrl?.match(/ABS-[A-Z0-9-]+/i);
    if (urlMatch?.[0]) return urlMatch[0].toUpperCase();
  } catch {}

  const decoded = decodeURIComponent(trimmed);
  const decodedMatch = decoded.match(/ABS-[A-Z0-9-]+/i);
  if (decodedMatch?.[0]) return decodedMatch[0].toUpperCase();

  return trimmed.toUpperCase();
};

const formatDate = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const getStatusBadge = (status: LeaveRequestStatus) => {
  if (status === "approved") {
    return { bg: "#DCFCE7", text: COLORS_ACTIVITY.success, label: "DISETUJUI" };
  }
  if (status === "rejected") {
    return { bg: "#FEE2E2", text: COLORS_ACTIVITY.danger, label: "DITOLAK" };
  }
  return { bg: "#FEF3C7", text: COLORS_ACTIVITY.warning, label: "MENUNGGU" };
};

// ===================== MAIN COMPONENT =====================
export default function AttendanceScreen() {
  const [activeTab, setActiveTab] = useState<"attendance" | "izin">("attendance");

  return (
    <View style={styles.container}>
      {/* Tab Navigation */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "attendance" && styles.tabButtonActive]}
          onPress={() => setActiveTab("attendance")}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color={activeTab === "attendance" ? COLORS_ATTENDANCE.white : COLORS_ATTENDANCE.primary}
          />
          <ThemedText
            style={[
              styles.tabText,
              activeTab === "attendance" && styles.tabTextActive,
            ]}
          >
            Absensi
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "izin" && styles.tabButtonActive]}
          onPress={() => setActiveTab("izin")}
        >
          <Ionicons
            name="document-text-outline"
            size={18}
            color={activeTab === "izin" ? COLORS_ATTENDANCE.white : COLORS_ATTENDANCE.primary}
          />
          <ThemedText
            style={[
              styles.tabText,
              activeTab === "izin" && styles.tabTextActive,
            ]}
          >
            Pengajuan Izin
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Content Area */}
      <View style={styles.contentContainer}>
        {activeTab === "attendance" ? (
          <AttendanceContent />
        ) : (
          <ActivityContent />
        )}
      </View>
    </View>
  );
}

// ===================== ATTENDANCE CONTENT (Sub-Component) =====================
function AttendanceContent() {
  const { isHydrated, session, attendanceSessions, attendanceRecords, submitAttendance } =
    useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [codeInput, setCodeInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "error";
    message: string;
  } | null>(null);

  const activeSessions = useMemo(() => {
    return attendanceSessions.filter((item) => item.status === "active");
  }, [attendanceSessions]);

  const myAttendanceHistory = useMemo(
    () =>
      attendanceRecords.filter(
        (item) => item.studentId === session?.id || item.studentNim === session?.nim,
      ),
    [attendanceRecords, session?.id, session?.nim],
  );

  if (!isHydrated) return null;
  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={COLORS_ATTENDANCE.primary} size="large" />
      </View>
    );
  }

  const handleAttendance = async (rawCode: string, method: "qr" | "manual") => {
    const cleanCode = extractAttendanceCode(rawCode);
    if (!cleanCode) {
      setFeedback({
        tone: "error",
        message: "Kode absensi belum terbaca. Scan ulang atau isi kode manual.",
      });
      Alert.alert("Kode Kosong", "Masukkan atau scan kode absensi terlebih dulu.");
      return;
    }

    setCodeInput(cleanCode);
    setIsSubmitting(true);
    try {
      const result = await submitAttendance({
        sessionCode: cleanCode,
        method,
      });

      if (!result.ok) {
        setFeedback({ tone: "error", message: result.message });
        Alert.alert("Absensi Gagal", result.message);
        return;
      }

      setCodeInput("");
      setHasScanned(true);
      setFeedback({ tone: "success", message: result.message });
      Alert.alert("Absensi Berhasil", result.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (isSubmitting || hasScanned) return;
    void handleAttendance(data, "qr");
  };

  const handlePasteFromClipboard = async () => {
    const clipboardText = await Clipboard.getStringAsync();
    const cleanCode = extractAttendanceCode(clipboardText);

    if (!cleanCode) {
      setFeedback({
        tone: "error",
        message: "Clipboard belum berisi kode absensi yang valid.",
      });
      Alert.alert("Clipboard Kosong", "Belum ada kode absensi yang bisa ditempel.");
      return;
    }

    setCodeInput(cleanCode);
    setHasScanned(false);
    setFeedback({
      tone: "info",
      message: `Kode ${cleanCode} berhasil diambil dari clipboard.`,
    });
  };

  const statusBadge = (status: "present" | "late") => {
    if (status === "late") {
      return { bg: "#FEF3C7", text: COLORS_ATTENDANCE.warning, label: "Terlambat" };
    }
    return { bg: "#DCFCE7", text: COLORS_ATTENDANCE.success, label: "Hadir" };
  };

  return (
    <ScrollView
      style={attendanceStyles.container}
      contentContainerStyle={[attendanceStyles.content, { paddingBottom: 100 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled={true}
    >
      <View style={attendanceStyles.heroCard}>
        <ThemedText type="defaultSemiBold" style={attendanceStyles.heroTitle}>
          Absensi Kuliah
        </ThemedText>
        <ThemedText style={attendanceStyles.heroSub}>
          Scan QR atau masukkan kode absensi dari dosen manapun untuk mencatat kehadiran Anda.
        </ThemedText>
        <View style={attendanceStyles.heroMetaRow}>
          <View style={attendanceStyles.metaChip}>
            <ThemedText style={attendanceStyles.metaLabel}>Kelas</ThemedText>
            <ThemedText style={attendanceStyles.metaValue}>{session.className ?? "-"}</ThemedText>
          </View>
          <View style={attendanceStyles.metaChip}>
            <ThemedText style={attendanceStyles.metaLabel}>Sesi Tersedia</ThemedText>
            <ThemedText style={attendanceStyles.metaValue}>{activeSessions.length}</ThemedText>
          </View>
        </View>
      </View>

      {feedback ? (
        <View
          style={[
            attendanceStyles.feedbackCard,
            feedback.tone === "success"
              ? attendanceStyles.feedbackSuccess
              : feedback.tone === "error"
                ? attendanceStyles.feedbackError
                : attendanceStyles.feedbackInfo,
          ]}
        >
          <Ionicons
            name={
              feedback.tone === "success"
                ? "checkmark-circle-outline"
                : feedback.tone === "error"
                  ? "alert-circle-outline"
                  : "information-circle-outline"
            }
            size={18}
            color={
              feedback.tone === "success"
                ? COLORS_ATTENDANCE.success
                : feedback.tone === "error"
                  ? COLORS_ATTENDANCE.danger
                  : COLORS_ATTENDANCE.primary
            }
          />
          <ThemedText style={attendanceStyles.feedbackText}>{feedback.message}</ThemedText>
        </View>
      ) : null}

      <View style={attendanceStyles.card}>
        <ThemedText type="defaultSemiBold" style={attendanceStyles.sectionTitle}>
          Sesi Absensi Aktif (Semua Dosen)
        </ThemedText>
        {activeSessions.length === 0 ? (
          <ThemedText style={attendanceStyles.emptyText}>
            Belum ada sesi absensi aktif dari dosen manapun saat ini.
          </ThemedText>
        ) : null}

        {activeSessions.map((item) => (
          <View key={item.id} style={attendanceStyles.sessionCard}>
            <View style={{ flex: 1 }}>
              <ThemedText style={attendanceStyles.sessionTitle}>{item.courseName}</ThemedText>
              <ThemedText style={attendanceStyles.sessionMeta}>
                Kelas: {item.className}  •  Dosen: {item.createdByName}
              </ThemedText>
              <ThemedText style={attendanceStyles.sessionMeta}>
                {new Date(item.startsAt).toLocaleString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </ThemedText>
              <ThemedText style={attendanceStyles.sessionCode}>{item.code}</ThemedText>
            </View>
            <TouchableOpacity
              style={attendanceStyles.quickUseBtn}
              onPress={() => {
                setCodeInput(item.code);
                setHasScanned(false);
                setFeedback({
                  tone: "info",
                  message: `Kode ${item.code} siap dikirim untuk sesi ${item.courseName}.`,
                });
              }}
            >
              <Ionicons name="copy-outline" size={16} color={COLORS_ATTENDANCE.primary} />
              <ThemedText style={attendanceStyles.quickUseText}>Pakai</ThemedText>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <View style={attendanceStyles.card}>
        <ThemedText type="defaultSemiBold" style={attendanceStyles.sectionTitle}>
          Scan QR
        </ThemedText>

        {Platform.OS === "web" ? (
          <View style={attendanceStyles.webInfoBox}>
            <ThemedText style={attendanceStyles.permissionText}>
              Scan QR di browser kadang kurang stabil. Jika kamera gagal membaca, gunakan tombol
              `Pakai` atau masukkan kode manual di bawah.
            </ThemedText>
          </View>
        ) : null}

        {!permission ? <View style={attendanceStyles.cameraPlaceholder} /> : null}
        {permission && !permission.granted ? (
          <View style={attendanceStyles.permissionBox}>
            <ThemedText style={attendanceStyles.permissionText}>
              Izin kamera dibutuhkan agar QR absensi bisa discan otomatis.
            </ThemedText>
            <Button onPress={requestPermission} title="Berikan Izin Kamera" />
          </View>
        ) : null}

        {permission?.granted ? (
          <View style={attendanceStyles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFillObject}
              facing="back"
              onBarcodeScanned={hasScanned ? undefined : handleBarCodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            />
            <View style={attendanceStyles.scanFrame} pointerEvents="none" />
          </View>
        ) : null}

        {permission?.granted ? (
          <TouchableOpacity
            style={attendanceStyles.secondaryBtn}
            onPress={() => setHasScanned(false)}
          >
            <Ionicons name="refresh-outline" size={16} color={COLORS_ATTENDANCE.primary} />
            <ThemedText style={attendanceStyles.secondaryBtnText}>Scan Ulang</ThemedText>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={attendanceStyles.card}>
        <ThemedText type="defaultSemiBold" style={attendanceStyles.sectionTitle}>
          Input Kode Manual
        </ThemedText>
        <TextInput
          value={codeInput}
          onChangeText={(value) => {
            setCodeInput(value);
            if (feedback?.tone === "error") {
              setFeedback(null);
            }
          }}
          style={attendanceStyles.input}
          placeholder="Contoh: ABS-260331-ABCD"
          placeholderTextColor={COLORS_ATTENDANCE.textGray}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={attendanceStyles.secondaryBtn}
          onPress={() => void handlePasteFromClipboard()}
        >
          <Ionicons name="clipboard-outline" size={16} color={COLORS_ATTENDANCE.primary} />
          <ThemedText style={attendanceStyles.secondaryBtnText}>Tempel dari Clipboard</ThemedText>
        </TouchableOpacity>
        {codeInput.trim() ? (
          <View style={attendanceStyles.codePreviewRow}>
            <Ionicons name="qr-code-outline" size={16} color={COLORS_ATTENDANCE.primary} />
            <ThemedText style={attendanceStyles.codePreviewText}>
              Kode terbaca: {extractAttendanceCode(codeInput)}
            </ThemedText>
          </View>
        ) : null}
        <TouchableOpacity
          style={[attendanceStyles.primaryBtn, isSubmitting && attendanceStyles.btnDisabled]}
          onPress={() => void handleAttendance(codeInput, "manual")}
          disabled={isSubmitting}
        >
          <Ionicons name="checkmark-done-outline" size={18} color={COLORS_ATTENDANCE.white} />
          <ThemedText style={attendanceStyles.primaryBtnText}>
            {isSubmitting ? "Memproses..." : "Kirim Absensi"}
          </ThemedText>
        </TouchableOpacity>
      </View>

      <View style={attendanceStyles.card}>
        <ThemedText type="defaultSemiBold" style={attendanceStyles.sectionTitle}>
          Riwayat Absensi Saya
        </ThemedText>
        {myAttendanceHistory.length === 0 ? (
          <ThemedText style={attendanceStyles.emptyText}>
            Belum ada absensi yang tercatat.
          </ThemedText>
        ) : null}

        {myAttendanceHistory.slice(0, 10).map((item) => {
          const badge = statusBadge(item.status);
          const sesi = attendanceSessions.find((s) => s.id === item.sessionId);
          return (
            <View key={item.id} style={attendanceStyles.historyItem}>
              <View style={{ flex: 1 }}>
                <ThemedText style={attendanceStyles.sessionTitle}>
                  {sesi?.courseName ?? item.sessionCode}
                </ThemedText>
                <ThemedText style={attendanceStyles.sessionMeta}>
                  {sesi ? `Dosen: ${sesi.createdByName}` : item.sessionCode}
                </ThemedText>
                <ThemedText style={attendanceStyles.sessionMeta}>
                  {new Date(item.scannedAt).toLocaleString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </ThemedText>
              </View>
              <View style={[attendanceStyles.historyBadge, { backgroundColor: badge.bg }]}>
                <ThemedText style={[attendanceStyles.historyBadgeText, { color: badge.text }]}>
                  {badge.label}
                </ThemedText>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

// ===================== ACTIVITY CONTENT (Sub-Component) =====================
function ActivityContent() {
  const { isHydrated, session, lecturers, leaveRequests, submitLeaveRequest } =
    useAuth();
  const [reason, setReason] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
  const [selectedLecturerId, setSelectedLecturerId] = useState("");
  const [isLecturerDropdownOpen, setIsLecturerDropdownOpen] = useState(false);
  const [attachmentUri, setAttachmentUri] = useState<string | null>(null);
  const [attachmentFileName, setAttachmentFileName] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedLecturer = useMemo(
    () => lecturers.find((item) => item.id === selectedLecturerId) ?? null,
    [lecturers, selectedLecturerId],
  );
  const selectedCourseName = selectedLecturer?.teachingCourses?.[0] ?? "";
  const myLeaveRequests = useMemo(
    () =>
      leaveRequests.filter((item) => item.studentNim === session?.nim),
    [leaveRequests, session?.nim],
  );

  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={COLORS_ACTIVITY.primary} size="large" />
      </View>
    );
  }

  const selectedCourseLabel = selectedLecturer?.teachingCourses?.[0]
    ? `${selectedLecturer.teachingCourses[0]} (${session.className ?? "TI 4B"})`
    : `Pilih dosen pengampu (${session.className ?? "TI 4B"})`;

  const resetForm = () => {
    setReason("");
    setSelectedCategory(CATEGORIES[0]);
    setSelectedLecturerId("");
    setIsLecturerDropdownOpen(false);
    setAttachmentUri(null);
    setAttachmentFileName(null);
  };

  const handleUpload = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Izin Dibutuhkan",
        "Aktifkan izin galeri agar bisa upload foto bukti.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    setAttachmentUri(result.assets[0].uri);
    setAttachmentFileName(result.assets[0].fileName ?? result.assets[0].uri.split("/").pop() ?? "lampiran.jpg");
    Alert.alert("Berhasil", "Lampiran bukti sudah dipilih.");
  };

  const handleSubmit = async () => {
    if (!reason.trim() || reason.trim().length < 5) {
      Alert.alert(
        "Isian Belum Lengkap",
        "Tuliskan alasan yang lebih jelas sebelum mengirim.",
      );
      return;
    }
    if (!selectedLecturer || !selectedCourseName) {
      Alert.alert("Pilih Dosen", "Pilih dulu dosen tujuan izin.");
      return;
    }

    setIsSubmitting(true);
    try {
      let attachmentUrl = attachmentUri;

      if (attachmentUri && attachmentFileName && hasSupabaseConfig) {
        try {
          const uploaded = await uploadFileToSupabase({
            bucket: "lampiran-izin",
            fileUri: attachmentUri,
            fileName: attachmentFileName,
            pathPrefix: session.nim,
          });
          attachmentUrl = uploaded.publicUrl;
        } catch (error) {
          console.warn(error);
        }
      }

      const result = await submitLeaveRequest({
        leaveTiming: "sedang_izin",
        targetLecturerId: selectedLecturer.id,
        targetLecturerName: selectedLecturer.name,
        courseName: selectedCourseName,
        category: selectedCategory,
        reason,
        attachmentUrl,
      });

      if (!result.ok) {
        Alert.alert("Gagal", result.message);
        return;
      }

      resetForm();
      Alert.alert("Berhasil", result.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (
      !reason.trim() &&
      !attachmentUri &&
      selectedCategory === CATEGORIES[0] &&
      !selectedLecturerId
    ) {
      return;
    }

    Alert.alert("Batalkan Pengajuan?", "Semua isian akan dihapus.", [
      { text: "Tidak", style: "cancel" },
      {
        text: "Ya, Batalkan",
        style: "destructive",
        onPress: resetForm,
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={activityStyles.container}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={activityStyles.scrollContent}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={true}
      >
        <Animated.View entering={FadeInUp.duration(600)} style={activityStyles.header}>
          <ThemedText type="defaultSemiBold" style={activityStyles.headerTitle}>
            Pengajuan Izin
          </ThemedText>
          <ThemedText style={activityStyles.headerSub}>
            Isi formulir di bawah untuk izin tidak hadir kuliah.
          </ThemedText>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(200)}
          style={[activityStyles.infoCard, activityStyles.shadow]}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setIsLecturerDropdownOpen((value) => !value)}
          >
            <View style={activityStyles.infoRow}>
              <View style={activityStyles.iconBg}>
                <Ionicons name="book-outline" size={20} color={COLORS_ACTIVITY.primary} />
              </View>
              <View style={activityStyles.infoContent}>
                <ThemedText style={activityStyles.infoLabel}>Mata Kuliah</ThemedText>
                <ThemedText type="defaultSemiBold" style={activityStyles.infoValue}>
                  {selectedCourseLabel}
                </ThemedText>
                <ThemedText style={activityStyles.infoHelper}>
                  {selectedLecturer
                    ? `Dosen: ${selectedLecturer.name}`
                    : "Pilih dosen dan matkul tujuan izin"}
                </ThemedText>
              </View>
              <Ionicons
                name={isLecturerDropdownOpen ? "chevron-up" : "chevron-down"}
                size={20}
                color={COLORS_ACTIVITY.textGray}
              />
            </View>
          </TouchableOpacity>

          {isLecturerDropdownOpen ? (
            <View style={activityStyles.dropdownList}>
              {lecturers.map((item) => {
                const isActive = selectedLecturerId === item.id;
                const courseLabel = item.teachingCourses?.[0]
                  ? `${item.teachingCourses[0]} (${session.className ?? "TI 4B"})`
                  : `Mata kuliah belum diatur (${session.className ?? "TI 4B"})`;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      activityStyles.dropdownItem,
                      isActive && activityStyles.dropdownItemActive,
                    ]}
                    onPress={() => {
                      setSelectedLecturerId(item.id);
                      setIsLecturerDropdownOpen(false);
                    }}
                  >
                    <View style={activityStyles.dropdownItemContent}>
                      <ThemedText
                        type="defaultSemiBold"
                        style={[
                          activityStyles.dropdownItemTitle,
                          isActive && activityStyles.dropdownItemTitleActive,
                        ]}
                      >
                        {item.name}
                      </ThemedText>
                      <ThemedText
                        style={[
                          activityStyles.dropdownItemSub,
                          isActive && activityStyles.dropdownItemSubActive,
                        ]}
                      >
                        {courseLabel}
                      </ThemedText>
                    </View>
                    {isActive ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={COLORS_ACTIVITY.primary}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(400)}
          style={activityStyles.formSection}
        >
          <ThemedText style={activityStyles.label}>Pilih Jenis Izin</ThemedText>
          <View style={activityStyles.categoryContainer}>
            {CATEGORIES.map((item) => {
              const isActive = selectedCategory === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={isActive ? activityStyles.pillActive : activityStyles.pillInactive}
                  onPress={() => setSelectedCategory(item)}
                >
                  <ThemedText
                    style={
                      isActive ? activityStyles.pillTextActive : activityStyles.pillTextInactive
                    }
                  >
                    {item}
                  </ThemedText>
                </TouchableOpacity>
              );
            })}
          </View>

          <ThemedText style={activityStyles.label}>Alasan Detail</ThemedText>
          <View style={[activityStyles.inputContainer, activityStyles.shadow]}>
            <TextInput
              placeholder="Tuliskan alasan kamu secara singkat dan jelas..."
              placeholderTextColor={COLORS_ACTIVITY.textGray}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              style={activityStyles.textInput}
              value={reason}
              onChangeText={setReason}
            />
          </View>

          <ThemedText style={activityStyles.label}>Unggah Bukti (Opsional)</ThemedText>
          <TouchableOpacity style={activityStyles.uploadBox} onPress={() => void handleUpload()}>
            <Ionicons
              name="cloud-upload-outline"
              size={28}
              color={COLORS_ACTIVITY.primary}
            />
            <ThemedText style={activityStyles.uploadText}>
              {attachmentUri
                ? "Ketuk untuk ganti foto bukti"
                : "Ketuk untuk upload foto/surat dokter"}
            </ThemedText>
          </TouchableOpacity>

          {attachmentUri ? (
            <View style={[activityStyles.attachmentCard, activityStyles.shadow]}>
              <Image source={{ uri: attachmentUri }} style={activityStyles.attachmentPreview} />
              <View style={activityStyles.attachmentContent}>
                <ThemedText type="defaultSemiBold" style={activityStyles.attachmentTitle}>
                  Lampiran terpilih
                </ThemedText>
                <ThemedText style={activityStyles.attachmentSub}>
                  Bukti akan dikirim bersama pengajuan izin.
                </ThemedText>
              </View>
              <TouchableOpacity
                style={activityStyles.removeAttachmentBtn}
                onPress={() => {
                  setAttachmentUri(null);
                  setAttachmentFileName(null);
                }}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS_ACTIVITY.danger} />
              </TouchableOpacity>
            </View>
          ) : null}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(600)}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => void handleSubmit()}
            disabled={isSubmitting}
          >
            <LinearGradient
              colors={[COLORS_ACTIVITY.accentBlue, COLORS_ACTIVITY.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[activityStyles.submitBtn, isSubmitting && activityStyles.submitBtnDisabled]}
            >
              <ThemedText style={activityStyles.submitBtnText}>
                {isSubmitting ? "Mengirim..." : "Kirim Pengajuan"}
              </ThemedText>
              <Ionicons name="paper-plane" size={18} color={COLORS_ACTIVITY.white} />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={activityStyles.cancelBtn} onPress={handleCancel}>
            <ThemedText style={activityStyles.cancelText}>Batalkan</ThemedText>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(700)}
          style={[activityStyles.historyCard, activityStyles.shadow]}
        >
          <View style={activityStyles.historyHeader}>
            <ThemedText type="defaultSemiBold" style={activityStyles.historyTitle}>
              Riwayat Pengajuan
            </ThemedText>
            <ThemedText style={activityStyles.historyCount}>
              {myLeaveRequests.length} item
            </ThemedText>
          </View>

          {myLeaveRequests.length === 0 ? (
            <ThemedText style={activityStyles.emptyText}>
              Belum ada pengajuan izin yang tersimpan.
            </ThemedText>
          ) : null}

          {myLeaveRequests.map((item) => {
            const badge = getStatusBadge(item.status);
            return (
              <View key={item.id} style={activityStyles.historyItem}>
                <View style={activityStyles.historyItemHeader}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="defaultSemiBold" style={activityStyles.historyItemTitle}>
                      {item.category}
                    </ThemedText>
                    <ThemedText style={activityStyles.historyItemMeta}>
                      {item.leaveTiming === "mau_izin" ? "Mau Izin" : "Sedang Izin"}{" "}
                      • {item.targetLecturerName ?? "Dosen belum dipilih"}
                    </ThemedText>
                    <ThemedText style={activityStyles.historyItemDate}>
                      {formatDate(item.submittedAt)}
                    </ThemedText>
                  </View>
                  <View style={[activityStyles.statusBadge, { backgroundColor: badge.bg }]}>
                    <ThemedText style={[activityStyles.statusText, { color: badge.text }]}>
                      {badge.label}
                    </ThemedText>
                  </View>
                </View>

                <ThemedText style={activityStyles.historyReason}>{item.reason}</ThemedText>

                {item.attachmentUrl ? (
                  <View style={activityStyles.attachmentMeta}>
                    <Ionicons
                      name="image-outline"
                      size={15}
                      color={COLORS_ACTIVITY.primary}
                    />
                    <ThemedText style={activityStyles.attachmentMetaText}>
                      Lampiran bukti tersedia
                    </ThemedText>
                  </View>
                ) : null}

                {item.adminNote ? (
                  <View style={activityStyles.adminNoteBox}>
                    <ThemedText type="defaultSemiBold" style={activityStyles.adminNoteTitle}>
                      Catatan admin
                    </ThemedText>
                    <ThemedText style={activityStyles.adminNoteText}>
                      {item.adminNote}
                    </ThemedText>
                  </View>
                ) : null}
              </View>
            );
          })}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ===================== STYLES =====================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS_ATTENDANCE.background },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS_ATTENDANCE.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS_ATTENDANCE.border,
    gap: 8,
  },
  tabButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "transparent",
  },
  tabButtonActive: {
    backgroundColor: COLORS_ATTENDANCE.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS_ATTENDANCE.primary,
  },
  tabTextActive: {
    color: COLORS_ATTENDANCE.white,
  },
  contentContainer: {
    flex: 1,
  },
});

// Attendance Styles (prefix with attendanceStyles to avoid conflict)
const attendanceStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS_ATTENDANCE.background },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  heroCard: {
    backgroundColor: COLORS_ATTENDANCE.white,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
  },
  heroTitle: { fontSize: 22, color: COLORS_ATTENDANCE.textMain },
  heroSub: { marginTop: 8, color: COLORS_ATTENDANCE.textGray, lineHeight: 20 },
  heroMetaRow: { flexDirection: "row", gap: 12, marginTop: 16 },
  metaChip: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#EFF6FF",
  },
  metaLabel: {
    color: COLORS_ATTENDANCE.textGray,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  metaValue: {
    color: COLORS_ATTENDANCE.primary,
    fontWeight: "700",
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS_ATTENDANCE.white,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
    gap: 12,
  },
  feedbackCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  feedbackInfo: {
    borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
  },
  feedbackSuccess: {
    borderColor: "#BBF7D0",
    backgroundColor: "#F0FDF4",
  },
  feedbackError: {
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  feedbackText: {
    flex: 1,
    color: COLORS_ATTENDANCE.textMain,
    lineHeight: 20,
  },
  sectionTitle: { fontSize: 16, color: COLORS_ATTENDANCE.textMain },
  emptyText: { color: COLORS_ATTENDANCE.textGray, lineHeight: 20 },
  sessionCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
    backgroundColor: "#F8FAFF",
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  sessionTitle: { color: COLORS_ATTENDANCE.textMain, fontWeight: "700" },
  sessionMeta: { marginTop: 4, color: COLORS_ATTENDANCE.textGray, fontSize: 12 },
  sessionCode: {
    marginTop: 6,
    color: COLORS_ATTENDANCE.primary,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  quickUseBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS_ATTENDANCE.white,
  },
  quickUseText: { color: COLORS_ATTENDANCE.primary, fontWeight: "700", fontSize: 12 },
  permissionBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
    padding: 16,
    backgroundColor: "#F8FAFF",
    gap: 12,
  },
  webInfoBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
    padding: 14,
    backgroundColor: "#F8FAFF",
  },
  permissionText: { color: COLORS_ATTENDANCE.textGray, lineHeight: 20 },
  cameraPlaceholder: {
    height: 220,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
  },
  cameraWrap: {
    height: 240,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  scanFrame: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 200,
    height: 200,
    marginLeft: -100,
    marginTop: -100,
    borderWidth: 3,
    borderColor: COLORS_ATTENDANCE.white,
    borderRadius: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS_ATTENDANCE.textMain,
    backgroundColor: "#F8FAFF",
  },
  codePreviewRow: {
    marginTop: -2,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  codePreviewText: {
    color: COLORS_ATTENDANCE.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  primaryBtn: {
    borderRadius: 14,
    backgroundColor: COLORS_ATTENDANCE.primary,
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: { color: COLORS_ATTENDANCE.white, fontWeight: "700" },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.primary,
    backgroundColor: COLORS_ATTENDANCE.white,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  secondaryBtnText: { color: COLORS_ATTENDANCE.primary, fontWeight: "700" },
  btnDisabled: { opacity: 0.7 },
  historyItem: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS_ATTENDANCE.border,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8FAFF",
  },
  historyBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  historyBadgeText: { fontSize: 10, fontWeight: "800" },
});

// Activity Styles (prefix with activityStyles to avoid conflict)
const activityStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS_ACTIVITY.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 150 },
  header: { marginBottom: 30 },
  headerTitle: { fontSize: 26, color: COLORS_ACTIVITY.textMain },
  headerSub: { fontSize: 14, color: COLORS_ACTIVITY.textGray, marginTop: 4 },
  infoCard: {
    backgroundColor: COLORS_ACTIVITY.white,
    borderRadius: 24,
    padding: 20,
    marginBottom: 25,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 15 },
  infoContent: { flex: 1 },
  iconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F0F4FF",
    justifyContent: "center",
    alignItems: "center",
  },
  infoLabel: { fontSize: 12, color: COLORS_ACTIVITY.textGray },
  infoValue: { fontSize: 15, color: COLORS_ACTIVITY.textMain },
  infoHelper: { marginTop: 4, fontSize: 12, color: COLORS_ACTIVITY.textGray },
  dropdownList: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS_ACTIVITY.border,
    paddingTop: 12,
    gap: 10,
  },
  dropdownItem: {
    borderWidth: 1,
    borderColor: COLORS_ACTIVITY.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#FBFCFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  dropdownItemActive: {
    borderColor: COLORS_ACTIVITY.primary,
    backgroundColor: "#F0F4FF",
  },
  dropdownItemContent: { flex: 1 },
  dropdownItemTitle: { fontSize: 14, color: COLORS_ACTIVITY.textMain },
  dropdownItemTitleActive: { color: COLORS_ACTIVITY.primary },
  dropdownItemSub: { marginTop: 4, fontSize: 12, color: COLORS_ACTIVITY.textGray },
  dropdownItemSubActive: { color: COLORS_ACTIVITY.primary },
  formSection: { marginBottom: 30 },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS_ACTIVITY.textMain,
    marginBottom: 12,
    marginLeft: 4,
  },
  categoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 25,
  },
  pillActive: {
    backgroundColor: COLORS_ACTIVITY.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 15,
    elevation: 4,
  },
  pillInactive: {
    backgroundColor: COLORS_ACTIVITY.white,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS_ACTIVITY.border,
  },
  pillTextActive: { color: COLORS_ACTIVITY.white, fontSize: 13, fontWeight: "700" },
  pillTextInactive: { color: COLORS_ACTIVITY.textGray, fontSize: 13 },
  inputContainer: {
    backgroundColor: COLORS_ACTIVITY.white,
    borderRadius: 20,
    padding: 15,
    marginBottom: 25,
  },
  textInput: {
    minHeight: 120,
    fontSize: 15,
    color: COLORS_ACTIVITY.textMain,
    lineHeight: 22,
  },
  uploadBox: {
    borderStyle: "dashed",
    borderWidth: 2,
    borderColor: COLORS_ACTIVITY.primary,
    borderRadius: 20,
    padding: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 56, 211, 0.02)",
  },
  uploadText: {
    marginTop: 10,
    fontSize: 12,
    color: COLORS_ACTIVITY.primary,
    fontWeight: "600",
    textAlign: "center",
  },
  attachmentCard: {
    marginTop: 14,
    backgroundColor: COLORS_ACTIVITY.white,
    borderRadius: 20,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  attachmentPreview: {
    width: 68,
    height: 68,
    borderRadius: 14,
    backgroundColor: "#DCE3F5",
  },
  attachmentContent: { flex: 1 },
  attachmentTitle: { color: COLORS_ACTIVITY.textMain, fontSize: 14 },
  attachmentSub: { color: COLORS_ACTIVITY.textGray, fontSize: 12, marginTop: 4 },
  removeAttachmentBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    alignItems: "center",
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 18,
    borderRadius: 20,
    elevation: 8,
    shadowColor: COLORS_ACTIVITY.primary,
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  submitBtnDisabled: { opacity: 0.7 },
  submitBtnText: { color: COLORS_ACTIVITY.white, fontSize: 16, fontWeight: "700" },
  cancelBtn: { alignItems: "center", marginTop: 15, padding: 10 },
  cancelText: { color: COLORS_ACTIVITY.textGray, fontSize: 14 },
  historyCard: {
    marginTop: 26,
    backgroundColor: COLORS_ACTIVITY.white,
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyTitle: { color: COLORS_ACTIVITY.textMain, fontSize: 16 },
  historyCount: { color: COLORS_ACTIVITY.textGray, fontSize: 12 },
  emptyText: { color: COLORS_ACTIVITY.textGray, fontSize: 13, lineHeight: 20 },
  historyItem: {
    borderWidth: 1,
    borderColor: COLORS_ACTIVITY.border,
    borderRadius: 18,
    padding: 14,
    backgroundColor: "#FBFCFF",
  },
  historyItemHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  historyItemTitle: { color: COLORS_ACTIVITY.textMain, fontSize: 14 },
  historyItemMeta: { marginTop: 4, color: COLORS_ACTIVITY.primary, fontSize: 12 },
  historyItemDate: { marginTop: 4, color: COLORS_ACTIVITY.textGray, fontSize: 12 },
  historyReason: {
    marginTop: 10,
    color: COLORS_ACTIVITY.textMain,
    fontSize: 13,
    lineHeight: 20,
  },
  attachmentMeta: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  attachmentMetaText: { color: COLORS_ACTIVITY.primary, fontSize: 12, fontWeight: "600" },
  adminNoteBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: COLORS_ACTIVITY.border,
  },
  adminNoteTitle: { color: COLORS_ACTIVITY.textMain, fontSize: 12 },
  adminNoteText: {
    marginTop: 6,
    color: COLORS_ACTIVITY.textGray,
    fontSize: 12,
    lineHeight: 18,
  },
  statusBadge: {
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: { fontSize: 10, fontWeight: "800" },
  shadow: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
});
