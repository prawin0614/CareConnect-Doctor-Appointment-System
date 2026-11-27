import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { getPatientNotifications } from "../../services/notificationService";
import type { PatientNotification } from "../../types/notification";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientNotifications">;

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function reminderTitle(notification: PatientNotification) {
  return notification.reminderType === "24h"
    ? "24-hour appointment reminder"
    : "1-hour appointment reminder";
}

export function PatientNotificationsScreen({ navigation }: Props) {
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setNotifications(await getPatientNotifications());
      setHasLoaded(true);
    } catch (loadError) {
      setError(
        getApiErrorMessage(
          loadError,
          "Unable to load your appointment reminders.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading notifications..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadNotifications()}
            testID="retry-patient-notifications"
          />
        </View>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <Header
        isRefreshing={isLoading}
        onBack={() => navigation.goBack()}
        onRefresh={() => void loadNotifications()}
      />
      <Text style={styles.eyebrow}>PATIENT PORTAL</Text>
      <Text style={styles.title}>Notifications</Text>
      <Text style={styles.subtitle}>
        Appointment reminders delivered to your account.
      </Text>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadNotifications()}
            testID="retry-patient-notifications"
          />
        </View>
      ) : null}

      {notifications.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="notifications-outline"
              size={24}
            />
          </View>
          <Text style={styles.emptyTitle}>No delivered reminders</Text>
          <Text style={styles.emptyCopy}>
            Appointment reminders sent to your account will appear here.
          </Text>
        </View>
      ) : (
        notifications.map((notification) => (
          <NotificationCard
            key={notification._id}
            notification={notification}
          />
        ))
      )}
    </ScreenLayout>
  );
}

function Header({
  isRefreshing = false,
  onBack,
  onRefresh,
}: {
  isRefreshing?: boolean;
  onBack: () => void;
  onRefresh?: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Back"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="patient-notifications-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>PATIENT PORTAL</Text>
        <Text style={styles.headerTitle}>Notifications</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh notifications"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-patient-notifications"
        >
          {isRefreshing ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <Ionicons color={colors.ink} name="refresh-outline" size={20} />
          )}
        </Pressable>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
  );
}

function NotificationCard({
  notification,
}: {
  notification: PatientNotification;
}) {
  return (
    <View
      style={styles.notificationCard}
      testID={`notification-card-${notification._id}`}
    >
      <View style={styles.cardHeading}>
        <View style={styles.notificationIcon}>
          <Ionicons
            color={colors.primaryDark}
            name="calendar-outline"
            size={21}
          />
        </View>
        <View style={styles.cardHeadingCopy}>
          <Text style={styles.cardTitle}>{reminderTitle(notification)}</Text>
          <Text style={styles.cardSubtitle}>
            Appointment {notification.appointmentId}
          </Text>
        </View>
        <View style={styles.deliveredBadge}>
          <Text style={styles.deliveredLabel}>Delivered</Text>
        </View>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Reminder scheduled</Text>
        <Text style={styles.detailValue}>
          {formatDateTime(notification.scheduledFor)}
        </Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Delivered</Text>
        <Text style={styles.detailValue}>
          {formatDateTime(notification.deliveredAt)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: spacing.lg,
  },
  headerButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  headerCopy: { flex: 1, marginLeft: spacing.md },
  headerEyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  headerTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
  },
  headerSpacer: { width: 42 },
  eyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    marginTop: spacing.xs,
  },
  title: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: spacing.xs,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  inlineNotice: { marginTop: spacing.md },
  notificationCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  notificationIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  cardSubtitle: {
    color: colors.inkSoft,
    fontSize: 10,
    marginTop: 3,
  },
  deliveredBadge: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.pill,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  deliveredLabel: { color: colors.success, fontSize: 9, fontWeight: "700" },
  detailRow: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  detailLabel: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  detailValue: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 3,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.xl,
  },
  emptyIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 15,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
    marginTop: spacing.md,
    textAlign: "center",
  },
  emptyCopy: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
});
