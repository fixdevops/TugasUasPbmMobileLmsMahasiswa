import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useAuth } from "@/context/auth-context";
import { supabase, uploadFileToSupabase } from "@/lib/supabase";

const STORAGE_KEY = "@apppzaki/profile_image_uri";
const DEFAULT_AVATAR_URI =
  "https://ui-avatars.com/api/?name=Fikri+Asyam&background=0038D3&color=fff&size=256";

type ProfileImageContextValue = {
  isHydrated: boolean;
  profileImageUri: string | null;
  resolvedProfileImageUri: string;
  setProfileImageUri: (uri: string) => Promise<void>;
  clearProfileImage: () => Promise<void>;
};

const ProfileImageContext = createContext<ProfileImageContextValue | undefined>(
  undefined,
);

export function ProfileImageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = useAuth();
  const [isHydrated, setIsHydrated] = useState(false);
  const [profileImageUri, setProfileImageUriState] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const loadStoredImage = async () => {
      try {
        const storedUri = await AsyncStorage.getItem(STORAGE_KEY);
        if (storedUri) {
          setProfileImageUriState(storedUri);
        }
      } finally {
        setIsHydrated(true);
      }
    };

    void loadStoredImage();
  }, []);

  const setProfileImageUri = useCallback(async (uri: string) => {
    let nextUri = uri;

    if (supabase && session) {
      const fileName = uri.split("/").pop() || "profile.jpg";
      try {
        const upload = await uploadFileToSupabase({
          bucket: "foto-profil",
          fileUri: uri,
          fileName,
          pathPrefix: session.nim,
        });
        nextUri = upload.publicUrl;
        await supabase
          .from("profil")
          .update({ foto_profil_url: nextUri })
          .eq("nim", session.nim);
      } catch {
        nextUri = uri;
      }
    }

    setProfileImageUriState(nextUri);
    await AsyncStorage.setItem(STORAGE_KEY, nextUri);
  }, [session]);

  const clearProfileImage = useCallback(async () => {
    setProfileImageUriState(null);
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const resolvedProfileImageUri =
    profileImageUri?.trim() || DEFAULT_AVATAR_URI;

  const value = useMemo(
    () => ({
      isHydrated,
      profileImageUri,
      resolvedProfileImageUri,
      setProfileImageUri,
      clearProfileImage,
    }),
    [
      clearProfileImage,
      isHydrated,
      profileImageUri,
      resolvedProfileImageUri,
      setProfileImageUri,
    ],
  );

  return (
    <ProfileImageContext.Provider value={value}>
      {children}
    </ProfileImageContext.Provider>
  );
}

export function useProfileImage() {
  const context = useContext(ProfileImageContext);
  if (!context) {
    throw new Error("useProfileImage must be used within ProfileImageProvider");
  }
  return context;
}



