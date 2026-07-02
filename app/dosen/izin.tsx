import { ThemedText } from "@/components/themed-text";
import {
  type LeaveRequest,
  type LeaveRequestStatus,
  useAuth,
} from "@/context/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AdminShell } from "@/components/admin-panel/admin-shell";
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  HERO_SHADOW,
} from "@/components/admin-panel/admin-theme";

const leaveStatusBadgeStyle = (status: LeaveRequestStatus) => {
  if (status === "approved") {
    return { bg: "#DCFCE7", text: COLORS.success, label: "DISETUJUI" };
  }
  if (status === "rejected") {
    return { bg: "#FEE2E2", text: COLORS.danger, label: "DITOLAK" };
  }
  return { bg: "#FEF3C7", text: COLORS.warning, label: "MENUNGGU" };
};

const leaveTimingLabel = (value: LeaveRequest["leaveTiming"]) =>
  value === "mau_izin" ? "Mau Izin" : "Sedang Izin";

export default function DosenIzinScreen() {
  const { isHydrated, session, leaveRequests, reviewLeaveRequest } = useAuth();
  const router = useRouter();

  const [selectedLeaveRequest, setSelectedLeaveRequest] =
    useState<LeaveRequest | null>(null);
  const [leaveReviewStatus, setLeaveReviewStatus] =
    useState<LeaveRequestStatus>("approved");
  const [leaveAdminNote, setLeaveAdminNote] = useState("");

  // Only show requests targeted to this lecturer
  const myLeaveRequests = useMemo(() => {
    if (!session) return [];
    return leaveRequests.filter(req => req.targetLecturerId === session.id);
  }, [leaveRequests, session]);

  const pendingLeaveCount = useMemo(
    () => myLeaveRequests.filter((item) => item.status === "pending").length,
    [myLeaveRequests],
  );

  useEffect(() => {
    if (isHydrated) {
      if (!session) {
        router.replace("/login");
      } else if (session.role === "admin") {
        router.replace("/admin/izin");
      } else if (session.role === "student") {
        router.replace("/mahasiswa");
      }
    }
  }, [isHydrated, session, router]);

  const handleOpenAttachment = async (url: string) => {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Gagal", "Link lampiran tidak valid.");
      return;
    }
    await Linking.openURL(url);
  };

  const openLeaveReviewForm = (requestId: string) => {
    const target = myLeaveRequests.find((item) => item.id === requestId);
    if (!target) return;

    setSelectedLeaveRequest(target);
    setLeaveReviewStatus(target.status === "rejected" ? "rejected" : "approved");
    setLeaveAdminNote(target.adminNote ?? "");
  };

  const resetLeaveReviewForm = () => {
    setSelectedLeaveRequest(null);
    setLeaveReviewStatus("approved");
    setLeaveAdminNote("");
  };

  const handleSaveLeaveReview = async () => {
    if (!selectedLeaveRequest) return;

    const result = await reviewLeaveRequest({
      requestId: selectedLeaveRequest.id,
      status: leaveReviewStatus,
      adminNote: leaveAdminNote,
    });

    if (!result.ok) {
      Alert.alert("Gagal", result.message);
      return;
    }

    Alert.alert("Berhasil", result.message);
    resetLeaveReviewForm();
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
      title="Kelola Izin Mahasiswa"
      subtitle="Review pengajuan izin mahasiswa yang ditujukan kepada Anda."
      metrics={[
        { label: "Target Saya", value: `${myLeaveRequests.length} izin` },
        { label: "Pending", value: `${pendingLeaveCount} review` },
      ]}
    >
        <View style={styles.listCard}>
          <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
            Daftar Izin ({myLeaveRequests.length})
          </ThemedText>

          {myLeaveRequests.length === 0 ? (
            <ThemedText style={styles.emptyText}>
              Belum ada pengajuan izin yang ditujukan kepada Anda.
            </ThemedText>
          ) : null}

          {myLeaveRequests.map((item) => {
            const badge = leaveStatusBadgeStyle(item.status);
            return (
              <View key={item.id} style={styles.submissionCard}>
                <View style={styles.submissionHeader}>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.studentName}>
                      {item.studentName}
                    </ThemedText>
                    <ThemedText style={styles.studentInfo}>
                      {item.studentNim}
                    </ThemedText>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <ThemedText style={[styles.statusText, { color: badge.text }]}>
                      {badge.label}
                    </ThemedText>
                  </View>
                </View>

                <ThemedText style={styles.taskTitle}>{item.category}</ThemedText>
                <ThemedText style={styles.reviewMeta}>
                  Masa: {leaveTimingLabel(item.leaveTiming)}
                </ThemedText>
                <ThemedText style={styles.bodyText}>{item.reason}</ThemedText>
                
                {item.adminNote ? (
                  <View style={styles.noteBox}>
                    <ThemedText style={styles.reviewMeta}>
                      Catatan Anda: {item.adminNote}
                    </ThemedText>
                  </View>
                ) : null}

                <View style={{flexDirection: 'row', gap: 8, marginTop: 12}}>
                  {item.attachmentUrl ? (
                    <TouchableOpacity
                      style={[styles.secondaryBtn, {flex: 1}]}
                      onPress={() => void handleOpenAttachment(item.attachmentUrl!)}
                    >
                      <Ionicons name="image-outline" size={14} color={COLORS.primary} />
                      <ThemedText style={styles.secondaryBtnText}>Lampiran</ThemedText>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    style={[styles.secondaryBtn, {flex: 1}]}
                    onPress={() => openLeaveReviewForm(item.id)}
                  >
                    <Ionicons name="checkbox-outline" size={14} color={COLORS.primary} />
                    <ThemedText style={styles.secondaryBtnText}>Review</ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>

        {selectedLeaveRequest ? (
          <View style={styles.formCard}>
            <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
              Review Izin: {selectedLeaveRequest.studentName}
            </ThemedText>
            
            <View style={styles.statusRow}>
              {(["approved", "rejected"] as LeaveRequestStatus[]).map((status) => (
                <TouchableOpacity
                  key={status}
                  style={[
                    styles.statusPick,
                    leaveReviewStatus === status && styles.statusPickActive,
                  ]}
                  onPress={() => setLeaveReviewStatus(status)}
                >
                  <ThemedText
                    style={[
                      styles.statusPickText,
                      leaveReviewStatus === status && styles.statusPickTextActive,
                    ]}
                  >
                    {status === "approved" ? "Setujui" : "Tolak"}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              value={leaveAdminNote}
              onChangeText={setLeaveAdminNote}
              style={[styles.input, styles.textArea]}
              placeholder="Tulis alasan atau catatan untuk mahasiswa..."
              placeholderTextColor={COLORS.textGray}
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSaveLeaveReview()}>
              <Ionicons name="save-outline" size={18} color={COLORS.cream} />
              <ThemedText style={styles.primaryBtnText}>
                Konfirmasi Status Izin
              </ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={resetLeaveReviewForm} style={{alignItems: 'center', marginTop: 5}}>
              <ThemedText style={{color: COLORS.danger, fontSize: 13}}>Batal</ThemedText>
            </TouchableOpacity>
          </View>
        ) : null}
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
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.cream, fontWeight: "700" },
  secondaryBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 8,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    backgroundColor: "#F7FAFF",
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 12 },
  studentName: { color: COLORS.textDark, fontWeight: "600" },
  studentInfo: { color: COLORS.textGray, marginTop: 2, fontSize: 12 },
  submissionCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F7FAFF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10
  },
  submissionHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  taskTitle: { marginTop: 8, color: COLORS.textDark, fontWeight: "600" },
  bodyText: { marginTop: 6, color: COLORS.textDark, fontSize: 13, lineHeight: 20 },
  reviewMeta: { color: COLORS.textGray, fontSize: 12 },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  statusText: { fontSize: 10, fontWeight: "800" },
  emptyText: { color: COLORS.textGray, fontSize: 13, textAlign: 'center', padding: 20 },
  statusRow: { flexDirection: "row", gap: 10 },
  statusPick: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: COLORS.surface,
  },
  statusPickActive: {
    borderColor: COLORS.primary,
    backgroundColor: "#EAF2FF",
  },
  statusPickText: { color: COLORS.textGray, fontWeight: "600" },
  statusPickTextActive: { color: COLORS.primary, fontWeight: "700" },
  noteBox: { marginTop: 8, padding: 8, backgroundColor: COLORS.surfaceAlt, borderRadius: 8 }
});
