import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { listActiveSpecialties } from "../../services/discoveryService";
import type { Specialty } from "../../types/discovery";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientSpecialties">;

export function PatientSpecialtiesScreen({ navigation }: Props) {
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setSpecialties(await listActiveSpecialties());
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load medical specialties."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  if (isLoading) {
    return <LoadingIndicator label="Loading specialties..." />;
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
          <Text style={styles.eyebrow}>EXPLORE CARE</Text>
          <Text style={styles.headerTitle}>Specialties</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.subtitle}>
        Browse the active specialties available through CareConnect.
      </Text>

      {error ? (
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadSpecialties()}
            testID="retry-specialties"
          />
        </View>
      ) : specialties.length === 0 ? (
        <View style={styles.stateCard}>
          <View style={styles.stateIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="medical-outline"
              size={25}
            />
          </View>
          <Text style={styles.emptyTitle}>No specialties available</Text>
          <Text style={styles.emptyCopy}>
            There are no active specialties to show right now.
          </Text>
        </View>
      ) : (
        specialties.map((specialty) => (
          <Pressable
            accessibilityRole="button"
            key={specialty.id}
            onPress={() =>
              navigation.navigate("PatientDoctorSearch", {
                specialtyId: specialty.id,
                specialtyName: specialty.name,
              })
            }
            style={({ pressed }) => [
              styles.specialtyCard,
              pressed && styles.pressed,
            ]}
            testID={`specialty-${specialty.id}`}
          >
            <View style={styles.specialtyIcon}>
              <Ionicons
                color={colors.primaryDark}
                name="medical-outline"
                size={22}
              />
            </View>
            <View style={styles.cardCopy}>
              <Text style={styles.cardTitle}>{specialty.name}</Text>
              {specialty.description ? (
                <Text style={styles.cardDescription}>
                  {specialty.description}
                </Text>
              ) : null}
            </View>
            <Ionicons
              color={colors.muted}
              name="chevron-forward"
              size={19}
            />
          </Pressable>
        ))
      )}
    </ScreenLayout>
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
  specialtyCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.sm,
    minHeight: 82,
    padding: spacing.lg,
  },
  specialtyIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  cardCopy: { flex: 1, marginHorizontal: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  cardDescription: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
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
