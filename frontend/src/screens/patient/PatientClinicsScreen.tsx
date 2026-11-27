import { useCallback, useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { listActiveClinics } from "../../services/discoveryService";
import type { Clinic } from "../../types/discovery";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientClinics">;

const weekDays = [
  ["monday", "Monday"],
  ["tuesday", "Tuesday"],
  ["wednesday", "Wednesday"],
  ["thursday", "Thursday"],
  ["friday", "Friday"],
  ["saturday", "Saturday"],
  ["sunday", "Sunday"],
] as const;
type IconName = ComponentProps<typeof Ionicons>["name"];

export function PatientClinicsScreen({ navigation }: Props) {
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadClinics = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setClinics(await listActiveClinics());
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Unable to load clinics."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClinics();
  }, [loadClinics]);

  if (isLoading) {
    return <LoadingIndicator label="Loading clinics..." />;
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Back to home"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.headerButton}
          testID="back-home"
        >
          <Ionicons color={colors.ink} name="arrow-back" size={20} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>CARE LOCATIONS</Text>
          <Text style={styles.headerTitle}>Clinics</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.subtitle}>
        Explore clinic locations and contact details.
      </Text>

      {error ? (
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadClinics()}
            testID="retry-clinics"
          />
        </View>
      ) : clinics.length === 0 ? (
        <View style={styles.stateCard}>
          <View style={styles.stateIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="location-outline"
              size={25}
            />
          </View>
          <Text style={styles.emptyTitle}>No clinics available</Text>
          <Text style={styles.emptyCopy}>
            There are no active clinics to show right now.
          </Text>
        </View>
      ) : (
        clinics.map((clinic) => (
          <View key={clinic.id} style={styles.clinicCard}>
            <View style={styles.cardHeading}>
              <View style={styles.clinicIcon}>
                <Ionicons
                  color={colors.primaryDark}
                  name="business-outline"
                  size={21}
                />
              </View>
              <View style={styles.cardTitleCopy}>
                <Text style={styles.cardTitle}>{clinic.name}</Text>
                <Text style={styles.cardLocation}>
                  {clinic.city} - {clinic.postalCode}
                </Text>
              </View>
            </View>
            <Detail icon="navigate-outline" value={clinic.address} />
            {clinic.contactPhone ? (
              <Detail icon="call-outline" value={clinic.contactPhone} />
            ) : null}
            {clinic.contactEmail ? (
              <Detail icon="mail-outline" value={clinic.contactEmail} />
            ) : null}
            {clinic.openingHours ? (
              <View style={styles.hoursBlock}>
                <Text style={styles.hoursTitle}>Opening hours</Text>
                {weekDays.map(([key, day]) => {
                  const hours = clinic.openingHours?.[key];
                  if (!hours) return null;
                  return (
                    <Text key={key} style={styles.hoursRow}>
                      {day} - {hours.open} to {hours.close}
                    </Text>
                  );
                })}
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate("PatientDoctorSearch", {
                  clinicId: clinic.id,
                  clinicName: clinic.name,
                })
              }
              style={({ pressed }) => [
                styles.findDoctors,
                pressed && styles.pressed,
              ]}
              testID={`find-doctors-${clinic.id}`}
            >
              <Text style={styles.findDoctorsLabel}>Find doctors here</Text>
              <Ionicons
                color={colors.primaryDark}
                name="arrow-forward"
                size={17}
              />
            </Pressable>
          </View>
        ))
      )}
    </ScreenLayout>
  );
}

function Detail({ icon, value }: { icon: IconName; value: string }) {
  return (
    <View style={styles.detail}>
      <Ionicons color={colors.inkSoft} name={icon} size={16} />
      <Text style={styles.detailText}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: spacing.md,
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
  headerSpacer: { width: spacing.md },
  eyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  headerTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 2,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  clinicCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  clinicIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  cardTitleCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  cardLocation: { color: colors.inkSoft, fontSize: 11, marginTop: 4 },
  detail: {
    alignItems: "flex-start",
    flexDirection: "row",
    marginTop: spacing.md,
  },
  detailText: {
    color: colors.inkSoft,
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    marginLeft: spacing.sm,
  },
  hoursBlock: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  hoursTitle: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  hoursRow: { color: colors.inkSoft, fontSize: 11, lineHeight: 19 },
  findDoctors: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.lg,
    paddingTop: spacing.md,
  },
  findDoctorsLabel: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: "700",
  },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.xl,
  },
  stateIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    marginTop: spacing.md,
  },
  emptyCopy: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  pressed: { opacity: 0.84 },
});
