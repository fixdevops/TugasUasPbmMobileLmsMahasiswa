import { ThemedText } from "@/components/themed-text";
import { useAuth } from "@/context/auth-context";
import { useProfileImage } from "@/context/profile-image-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const COLORS = {
  primary: "#0038D3",
  background: "#F8FAFC",
  white: "#FFFFFF",
  textDark: "#1E293B",
  textGray: "#64748B",
  border: "#E2E8F0",
  danger: "#EF4444",
};

export default function EditProfileScreen() {
  const { isHydrated, session } = useAuth();
  const { profileImageUri, resolvedProfileImageUri, setProfileImageUri, clearProfileImage } =
    useProfileImage();

  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const pickFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Izin Dibutuhkan",
        "Aktifkan izin galeri agar bisa upload foto profil.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    await setProfileImageUri(result.assets[0].uri);
    Alert.alert("Berhasil", "Foto profil berhasil diperbarui.");
  };

  const handleDelete = () => {
    if (!profileImageUri) {
      Alert.alert("Info", "Tidak ada foto custom untuk dihapus.");
      return;
    }

    Alert.alert("Hapus Foto", "Hapus foto profil saat ini?", [
      { text: "Batal", style: "cancel" as const },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => {
          void clearProfileImage();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.avatarWrap}>
          <Image source={{ uri: resolvedProfileImageUri }} style={styles.avatar} />
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color={COLORS.white} />
          </View>
        </View>

        <ThemedText type="defaultSemiBold" style={styles.title}>
          Foto Profil
        </ThemedText>
        <ThemedText style={styles.desc}>
          Upload foto dari galeri atau hapus untuk kembali ke avatar default.
        </ThemedText>
      </View>

      <TouchableOpacity style={styles.primaryBtn} onPress={() => void pickFromGallery()}>
        <Ionicons name="image-outline" size={18} color={COLORS.white} />
        <ThemedText style={styles.primaryBtnText}>Upload Foto</ThemedText>
      </TouchableOpacity>

      <TouchableOpacity style={styles.dangerBtn} onPress={handleDelete}>
        <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
        <ThemedText style={styles.dangerBtnText}>Hapus Foto</ThemedText>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
    alignItems: "center",
  },
  avatarWrap: {
    position: "relative",
    marginTop: 4,
    marginBottom: 14,
  },
  avatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 4,
    borderColor: COLORS.border,
    backgroundColor: "#DCE3F5",
  },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  title: { fontSize: 20, color: COLORS.textDark, marginBottom: 6 },
  desc: {
    color: COLORS.textGray,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 300,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flexDirection: "row",
  },
  primaryBtnText: { color: COLORS.white, fontWeight: "700" },
  dangerBtn: {
    marginTop: 10,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: COLORS.white,
    justifyContent: "center",
    gap: 8,
    flexDirection: "row",
  },
  dangerBtnText: { color: COLORS.danger, fontWeight: "700" },
});

