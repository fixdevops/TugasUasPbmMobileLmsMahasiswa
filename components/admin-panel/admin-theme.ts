import { Platform } from "react-native";

export const COLORS = {
  primary: "#245C5A",
  primaryDark: "#10242B",
  accent: "#2F8F83",
  accentSoft: "#D9F1EC",
  primarySoft: "#D6E7E5",
  infoSoft: "#DDE7EF",
  warningSoft: "#F5E4C8",
  dangerSoft: "#F5D8D6",
  successSoft: "#D9EEE1",
  backgroundTop: "#F7F2E9",
  background: "#EEF1EA",
  surface: "#FFFCF6",
  surfaceAlt: "#F5F0E6",
  cream: "#FFFDF9",
  textDark: "#17232D",
  textGray: "#687787",
  border: "#E3DED1",
  danger: "#C45757",
  success: "#2E8B57",
  warning: "#D97706",
  ink: "#101A22",
};

export const FONTS = {
  display: Platform.select({
    ios: "AvenirNext-DemiBold",
    android: "serif",
    default: "AvenirNext-DemiBold",
  }),
  displayBold: Platform.select({
    ios: "AvenirNext-Heavy",
    android: "serif",
    default: "AvenirNext-Heavy",
  }),
  mono: Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
  }),
};

export const CARD_SHADOW = {
  shadowColor: "#0B1220",
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 10 },
  elevation: 3,
};

export const HERO_SHADOW = {
  shadowColor: "#0B1220",
  shadowOpacity: 0.18,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 16 },
  elevation: 6,
};
