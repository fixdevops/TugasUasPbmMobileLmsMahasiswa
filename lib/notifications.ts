import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

type NotificationTask = {
  title: string;
  dueAt: string;
};

type NotificationAttendanceSession = {
  courseName: string;
  className: string;
  startsAt: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export const ensureNotificationPermission = async () => {
  if (Platform.OS === "web") return false;
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted) return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
};

export const resetAcademicNotifications = async (input: {
  tasks: NotificationTask[];
  attendanceSessions: NotificationAttendanceSession[];
}) => {
  if (Platform.OS === "web") return false;
  await Notifications.cancelAllScheduledNotificationsAsync();

  const granted = await ensureNotificationPermission();
  if (!granted) return false;

  const now = Date.now();
  const upcomingTask = input.tasks
    .map((item) => ({ ...item, dueAtMs: new Date(item.dueAt).getTime() }))
    .filter((item) => item.dueAtMs > now)
    .sort((a, b) => a.dueAtMs - b.dueAtMs)[0];

  if (upcomingTask) {
    const triggerDate = new Date(Math.max(now + 60 * 1000, upcomingTask.dueAtMs - 60 * 60 * 1000));
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pengingat Tugas",
        body: `${upcomingTask.title} akan jatuh tempo dalam 1 jam.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
  }

  const upcomingAttendance = input.attendanceSessions
    .map((item) => ({ ...item, startsAtMs: new Date(item.startsAt).getTime() }))
    .filter((item) => item.startsAtMs > now)
    .sort((a, b) => a.startsAtMs - b.startsAtMs)[0];

  if (upcomingAttendance) {
    const triggerDate = new Date(
      Math.max(now + 60 * 1000, upcomingAttendance.startsAtMs - 15 * 60 * 1000),
    );
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pengingat Absensi",
        body: `${upcomingAttendance.courseName} untuk ${upcomingAttendance.className} dimulai 15 menit lagi.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
  }

  return true;
};
