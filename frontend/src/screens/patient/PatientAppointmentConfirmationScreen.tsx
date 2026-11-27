import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { PrimaryButton } from "../../components/PrimaryButton";
import { SecondaryButton } from "../../components/SecondaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "PatientAppointmentConfirmation"
>;

function formatAppointmentDateTime(start: string, end: string) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const date = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(startDate);
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  };
  const startTime = new Intl.DateTimeFormat("en-IN", timeOptions).format(
    startDate,
  );
  const endTime = new Intl.DateTimeFormat("en-IN", timeOptions).format(endDate);
  return `${date}, ${startTime} - ${endTime} IST`;
}

function statusLabel(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function PatientAppointmentConfirmationScreen({
  navigation,
  route,
}: Props) {
  const { appointment, doctorName, clinicName } = route.params;
  const appointmentRequested = appointment.status === "REQUESTED";

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>Booking confirmation</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.confirmationHero}>
        <View style={styles.confirmationIcon}>
          <Ionicons
            color={colors.primaryDark}
            name="checkmark"
            size={30}
          />
        </View>
        <Text style={styles.title}>
          {appointmentRequested ? "Appointment requested" : "Appointment booked"}
        </Text>
        <Text style={styles.subtitle}>
          {appointmentRequested
            ? "Your request has been sent to the clinic."
            : "Your appointment details are confirmed below."}
        </Text>
        <View style={styles.statusBadge} testID="appointment-status">
          <Text style={styles.statusLabel}>
            {statusLabel(appointment.status)}
          </Text>
        </View>
      </View>

      <View style={styles.detailsCard}>
        <Text style={styles.sectionTitle}>Appointment details</Text>
        <Detail label="Appointment ID" value={appointment.id} emphasized />
        <Detail
          label="Date and time"
          value={formatAppointmentDateTime(
            appointment.slotStart,
            appointment.slotEnd,
          )}
        />
        <Detail label="Doctor" value={doctorName} />
        <Detail label="Clinic" value={clinicName} />
        <Detail
          label="Consultation type"
          value={
            appointment.consultationType === "in-person"
              ? "In-person"
              : "Telemedicine"
          }
        />
        <Detail label="Reason for visit" value={appointment.reason} />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerCopy}>
          Keep your appointment ID for reference.
        </Text>
        <PrimaryButton
          label="Manage appointments"
          onPress={() => navigation.navigate("PatientAppointments")}
          testID="appointment-confirmation-appointments"
        />
        <SecondaryButton
          label="Back to home"
          onPress={() => navigation.popToTop()}
          testID="appointment-confirmation-back-home"
        />
      </View>
    </ScreenLayout>
  );
}

function Detail({
  label,
  value,
  emphasized = false,
}: {
  label: string;
  value: string;
  emphasized?: boolean;
}) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text
        selectable={emphasized}
        style={[styles.detailValue, emphasized && styles.emphasizedValue]}
        testID={emphasized ? "confirmed-appointment-id" : undefined}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: spacing.xxl,
    paddingTop: spacing.xs,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: spacing.xl,
  },
  headerSpacer: { width: 38 },
  headerTitle: { color: colors.ink, flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },
  confirmationHero: {
    alignItems: "center",
    backgroundColor: colors.ink,
    borderRadius: 26,
    padding: spacing.xl,
  },
  confirmationIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 62,
    justifyContent: "center",
    width: 62,
  },
  title: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "700",
    marginTop: spacing.md,
    textAlign: "center",
  },
  subtitle: {
    color: "#D4E1E3",
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  statusBadge: {
    backgroundColor: "#E9F4F8",
    borderRadius: radii.pill,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statusLabel: { color: colors.primaryDark, fontSize: 11, fontWeight: "700" },
  detailsCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  detail: { marginTop: spacing.md },
  detailLabel: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  detailValue: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 3,
  },
  emphasizedValue: { color: colors.primaryDark, fontWeight: "700" },
  footer: { marginTop: spacing.lg },
  footerCopy: { color: colors.inkSoft, fontSize: 11, textAlign: "center" },
});
