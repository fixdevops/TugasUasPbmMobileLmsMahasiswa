export type CourseMaterial = {
  id: string;
  title: string;
  date: string;
  hasDrive: boolean;
  driveUrl?: string;
  summary: string;
  topics: string[];
  assignment: string;
  readingMinutes: number;
};

export const courseMaterials: CourseMaterial[] = [
  {
    id: "1",
    title: "Materi Pertemuan ke-1",
    date: "03 Feb 2026, 14:30",
    hasDrive: true,
    driveUrl:
      "https://drive.google.com/file/d/1hL8f8x7XjDummyLink123/view?usp=sharing",
    summary:
      "Pengantar kontrak kuliah, alur penilaian, dan gambaran ekosistem React Native.",
    topics: [
      "Kontrak kuliah dan indikator penilaian",
      "Arsitektur dasar aplikasi mobile",
      "Pengenalan React Native dan Expo",
    ],
    assignment: "Instal environment Expo dan buat project Hello Mobile.",
    readingMinutes: 25,
  },
  {
    id: "2",
    title: "Materi Pertemuan ke-2",
    date: "10 Feb 2026, 14:30",
    hasDrive: true,
    driveUrl:
      "https://drive.google.com/file/d/1kS0a1m9YzDummyLink456/view?usp=sharing",
    summary:
      "Membahas komponen inti React Native, styling, dan layouting responsif.",
    topics: [
      "Core component: View, Text, ScrollView, Image",
      "Styling dengan StyleSheet",
      "Flexbox untuk layout mobile",
    ],
    assignment:
      "Bangun tampilan dashboard sederhana menggunakan Flexbox dan komponen inti.",
    readingMinutes: 35,
  },
  {
    id: "3",
    title: "Materi Pertemuan ke-3",
    date: "17 Feb 2026, 14:30",
    hasDrive: false,
    summary:
      "State management dasar dengan Hooks serta pola reusable component.",
    topics: [
      "useState dan useEffect",
      "Komunikasi data antar komponen",
      "Refactor UI menjadi reusable component",
    ],
    assignment:
      "Refactor halaman tugas menjadi komponen card reusable dengan props.",
    readingMinutes: 30,
  },
  {
    id: "4",
    title: "Materi Pertemuan ke-4",
    date: "24 Feb 2026, 14:30",
    hasDrive: false,
    summary:
      "Navigasi multi-screen dengan Expo Router dan praktik struktur folder produksi.",
    topics: [
      "Routing berbasis file",
      "Navigasi tab dan stack",
      "Best practice struktur halaman dan komponen",
    ],
    assignment:
      "Tambahkan minimal 2 halaman detail baru dan hubungkan dari tombol utama.",
    readingMinutes: 40,
  },
];

export const getCourseMaterialById = (id: string) =>
  courseMaterials.find((item) => item.id === id);
