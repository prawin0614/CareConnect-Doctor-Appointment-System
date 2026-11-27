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
import { DoctorAvatar } from "../../components/DoctorAvatar";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { getDoctorDetails } from "../../services/discoveryService";
import { getPublishedDoctorSlots } from "../../services/availabilityService";
import type { PublishedDoctorSlot } from "../../types/availability";
import type { PublicDoctor } from "../../types/discovery";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "PatientDoctorDetails"
>;

export function PatientDoctorDetailsScreen({ navigation, route }: Props) {
  const [doctor, setDoctor] = useState<PublicDoctor | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [slots, setSlots] = useState<PublishedDoctorSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState("");

  const loadDoctor = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setDoctor(await getDoctorDetails(route.params.doctorId));
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load this doctor profile."),
      );
      setDoctor(null);
    } finally {
      setIsLoading(false);
    }
  }, [route.params.doctorId]);

  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    setSlotsError("");
    try {
      setSlots(await getPublishedDoctorSlots(route.params.doctorId));
    } catch (loadError) {
      setSlotsError(
        getApiErrorMessage(loadError, "Unable to load published time slots."),
      );
    } finally {
      setSlotsLoading(false);
    }
  }, [route.params.doctorId]);

  useEffect(() => {
    void loadDoctor();
  }, [loadDoctor]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  if (isLoading) {
    return <LoadingIndicator label="Loading doctor profile..." />;
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Back to doctor search"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.headerButton}
          testID="back-to-doctor-search"
        >
          <Ionicons color={colors.ink} name="arrow-back" size={20} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>DOCTOR PROFILE</Text>
          <Text style={styles.headerTitle}>Professional details</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {error || !doctor ? (
        <View style={styles.stateCard}>
          <View style={styles.stateIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="person-outline"
              size={25}
            />
          </View>
          <Text style={styles.emptyTitle}>Profile unavailable</Text>
          <FeedbackMessage
            message={error || "This doctor profile is no longer available."}
            tone="error"
          />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadDoctor()}
            testID="retry-doctor-profile"
          />
        </View>
      ) : (
        <>
          <View style={styles.profileHero}>
            <DoctorAvatar
              photoUri={doctor.photoUrl}
              size={74}
              testID="patient-doctor-details-avatar"
            />
            <Text style={styles.doctorName}>{doctor.name}</Text>
            <Text style={styles.qualifications}>{doctor.qualifications}</Text>
            <View style={styles.experienceBadge}>
              <Ionicons
                color={colors.primaryDark}
                name="ribbon-outline"
                size={15}
              />
              <Text style={styles.experienceText}>
                {doctor.experience} years of experience
              </Text>
            </View>
            {doctor.reviewSummary.reviewCount > 0 &&
            doctor.reviewSummary.averageRating !== null ? (
              <View style={styles.rating}>
                <Ionicons color="#B88128" name="star" size={15} />
                <Text style={styles.ratingValue}>
                  {doctor.reviewSummary.averageRating}
                </Text>
                <Text style={styles.ratingCount}>
                  ({doctor.reviewSummary.reviewCount} reviews)
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>Professional information</Text>
            <Detail
              label="Registration number"
              value={doctor.registrationNumber}
            />
            <Detail label="Qualifications" value={doctor.qualifications} />
            <Detail
              label="Consultation fee"
              value={String(doctor.consultationFee)}
            />
            {doctor.bio ? (
              <View style={styles.bioBlock}>
                <Text style={styles.detailLabel}>About</Text>
                <Text style={styles.bio}>{doctor.bio}</Text>
              </View>
            ) : null}
          </View>

          {doctor.specialties.length ? (
            <View style={styles.infoCard}>
              <Text style={styles.sectionTitle}>Specialties</Text>
              <View style={styles.chipList}>
                {doctor.specialties.map((specialty) => (
                  <View key={specialty.id} style={styles.chip}>
                    <Text style={styles.chipLabel}>{specialty.name}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>Consultation details</Text>
            {doctor.consultationTypes.length ? (
              <Detail
                label="Consultation types"
                value={doctor.consultationTypes
                  .map((type) =>
                    type === "in-person" ? "In-person" : "Telemedicine",
                  )
                  .join(", ")}
              />
            ) : null}
            {doctor.languagesSpoken.length ? (
              <Detail
                label="Languages"
                value={doctor.languagesSpoken.join(", ")}
              />
            ) : null}
          </View>

          {doctor.clinics.length ? (
            <View style={styles.infoCard}>
              <Text style={styles.sectionTitle}>Clinic locations</Text>
              {doctor.clinics.map((clinic) => (
                <View key={clinic.id} style={styles.clinic}>
                  <View style={styles.clinicIcon}>
                    <Ionicons
                      color={colors.primaryDark}
                      name="business-outline"
                      size={18}
                    />
                  </View>
                  <View style={styles.clinicCopy}>
                    <Text style={styles.clinicName}>{clinic.name}</Text>
                    <Text style={styles.clinicAddress}>
                      {clinic.address}, {clinic.city} {clinic.postalCode}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.infoCard} testID="published-slots">
            <Text style={styles.sectionTitle}>Published time slots</Text>
            <Text style={styles.slotsIntro}>
              Choose a time to continue. The booking is checked against current availability.
            </Text>
            {slotsLoading ? (
              <View style={styles.slotsLoading}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.slotsLoadingLabel}>Loading time slots...</Text>
              </View>
            ) : slotsError ? (
              <>
                <FeedbackMessage message={slotsError} tone="error" />
                <SecondaryButton
                  label="Retry time slots"
                  onPress={() => void loadSlots()}
                  testID="retry-doctor-slots"
                />
              </>
            ) : slots.length === 0 ? (
              <Text style={styles.noSlots}>
                No published time slots are available to view.
              </Text>
            ) : (
              slots.map((slot) => (
                <Pressable
                  accessibilityLabel={`Choose ${slot.date} at ${slot.startTime}`}
                  accessibilityRole="button"
                  onPress={() =>
                    navigation.navigate("PatientAppointmentBooking", {
                      doctorId: doctor.id,
                      slot,
                    })
                  }
                  key={`${slot.date}-${slot.startTime}-${slot.endTime}`}
                  style={({ pressed }) => [
                    styles.slotCard,
                    pressed && styles.slotPressed,
                  ]}
                  testID={`published-slot-${slot.date}-${slot.startTime}`}
                >
                  <View style={styles.slotCopy}>
                    <Text style={styles.slotDate}>{slot.date}</Text>
                    <Text style={styles.slotTime}>
                      {slot.startTime} to {slot.endTime}
                    </Text>
                  </View>
                  <View style={styles.slotActions}>
                    <View style={styles.slotStatus}>
                      <Text style={styles.slotStatusLabel}>Published</Text>
                    </View>
                    <Text style={styles.slotSelectLabel}>Select</Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>
        </>
      )}
    </ScreenLayout>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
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
  profileHero: {
    alignItems: "center",
    backgroundColor: colors.ink,
    borderRadius: 26,
    marginBottom: spacing.md,
    padding: spacing.xl,
  },
  doctorName: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginTop: spacing.md,
    textAlign: "center",
  },
  qualifications: {
    color: "#D4E1E3",
    fontSize: 13,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  experienceBadge: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    flexDirection: "row",
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  experienceText: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: spacing.xs,
  },
  rating: { alignItems: "center", flexDirection: "row", marginTop: spacing.md },
  ratingValue: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  ratingCount: { color: "#D4E1E3", fontSize: 11, marginLeft: spacing.xs },
  infoCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  detail: { marginTop: spacing.md },
  detailLabel: { color: colors.muted, fontSize: 11 },
  detailValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    marginTop: 3,
  },
  bioBlock: { marginTop: spacing.md },
  bio: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  chipList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipLabel: { color: colors.primaryDark, fontSize: 11, fontWeight: "600" },
  clinic: { alignItems: "center", flexDirection: "row", marginTop: spacing.md },
  clinicIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  clinicCopy: { flex: 1, marginLeft: spacing.md },
  clinicName: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  clinicAddress: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  slotsIntro: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginBottom: spacing.xs,
  },
  slotsLoading: {
    alignItems: "center",
    flexDirection: "row",
    paddingVertical: spacing.md,
  },
  slotsLoadingLabel: {
    color: colors.inkSoft,
    fontSize: 11,
    marginLeft: spacing.sm,
  },
  noSlots: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: spacing.md,
  },
  slotCard: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderRadius: radii.input,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  slotCopy: { flex: 1 },
  slotDate: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  slotTime: { color: colors.inkSoft, fontSize: 11, marginTop: 4 },
  slotStatus: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  slotStatusLabel: {
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: "700",
  },
  slotActions: { alignItems: "flex-end", gap: spacing.xs, marginLeft: spacing.sm },
  slotSelectLabel: { color: colors.primaryDark, fontSize: 10, fontWeight: "700" },
  slotPressed: { opacity: 0.82 },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xl,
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
    marginVertical: spacing.md,
  },
});
