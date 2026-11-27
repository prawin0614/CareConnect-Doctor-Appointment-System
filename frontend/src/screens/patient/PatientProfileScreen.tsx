import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { FormTextInput } from "../../components/FormTextInput";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { SecondaryButton } from "../../components/SecondaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { colors, radii, spacing, typography } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { useSession } from "../../services/SessionContext";
import {
  getPatientProfile,
  updatePatientProfile,
} from "../../services/authService";
import type { PatientProfile } from "../../types/auth";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientProfile">;

export function PatientProfileScreen({ navigation }: Props) {
  const { updateUser, signOut } = useSession();
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"error" | "success">("error");

  const loadProfile = async () => {
    setIsLoading(true);
    setMessage("");
    try {
      const currentProfile = await getPatientProfile();
      setProfile(currentProfile);
      setName(currentProfile.name);
      setEmail(currentProfile.email);
      setPhone(currentProfile.phone ?? "");
    } catch (error) {
      setMessage(getApiErrorMessage(error, "Unable to load your profile."));
      setMessageTone("error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const saveProfile = async () => {
    const updatedName = name.trim();
    const updatedEmail = email.trim();
    const updatedPhone = phone.trim();
    if (updatedName.length < 2) {
      setMessage("Name must be at least 2 characters long.");
      setMessageTone("error");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updatedEmail)) {
      setMessage("Enter a valid email address.");
      setMessageTone("error");
      return;
    }
    if (profile?.phone && !updatedPhone) {
      setMessage("The current profile API does not support removing a phone number.");
      setMessageTone("error");
      return;
    }
    if (
      updatedPhone &&
      (updatedPhone.length < 7 ||
        updatedPhone.length > 20 ||
        !/^[+]?[0-9\s().-]+$/.test(updatedPhone))
    ) {
      setMessage("Enter a valid phone number.");
      setMessageTone("error");
      return;
    }

    setIsSaving(true);
    setMessage("");
    try {
      const updatedProfile = await updatePatientProfile({
        name: updatedName,
        email: updatedEmail,
        ...(updatedPhone ? { phone: updatedPhone } : {}),
      });
      setProfile(updatedProfile);
      setName(updatedProfile.name);
      setEmail(updatedProfile.email);
      setPhone(updatedProfile.phone ?? "");
      updateUser(updatedProfile);
      setMessage("Your profile has been updated.");
      setMessageTone("success");
    } catch (error) {
      setMessage(getApiErrorMessage(error, "Unable to update your profile."));
      setMessageTone("error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      setMessage("Unable to sign out. Please try again.");
      setMessageTone("error");
    }
  };

  if (isLoading) return <LoadingIndicator />;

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
        <Text style={styles.headerTitle}>My profile</Text>
        <Pressable
          accessibilityLabel="Sign out"
          accessibilityRole="button"
          onPress={() => void handleSignOut()}
          style={styles.headerButton}
          testID="sign-out"
        >
          <Ionicons color={colors.inkSoft} name="log-out-outline" size={20} />
        </Pressable>
      </View>

      {profile ? (
        <>
          <View style={styles.profileIntro}>
            <View style={styles.avatar}>
              <Ionicons color={colors.primaryDark} name="person-outline" size={30} />
            </View>
            <Text style={styles.title}>Account details</Text>
            <Text style={styles.subtitle}>
              Keep your contact information up to date.
            </Text>
            <View
              style={[
                styles.statusBadge,
                profile.isActive ? styles.activeBadge : styles.inactiveBadge,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  profile.isActive ? styles.activeDot : styles.inactiveDot,
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  profile.isActive ? styles.activeText : styles.inactiveText,
                ]}
              >
                {profile.isActive ? "Active account" : "Inactive account"}
              </Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <FormTextInput
              autoCapitalize="words"
              autoComplete="name"
              label="Full name"
              onChangeText={setName}
              placeholder="Your full name"
              testID="profile-name"
              textContentType="name"
              value={name}
            />
            <FormTextInput
              autoComplete="email"
              keyboardType="email-address"
              label="Email address"
              onChangeText={setEmail}
              placeholder="you@example.com"
              testID="profile-email"
              textContentType="emailAddress"
              value={email}
            />
            <FormTextInput
              autoComplete="tel"
              keyboardType="phone-pad"
              label="Phone number"
              onChangeText={setPhone}
              placeholder="Add a phone number"
              testID="profile-phone"
              textContentType="telephoneNumber"
              value={phone}
            />
            <FeedbackMessage message={message} tone={messageTone} />
            <PrimaryButton
              label="Save changes"
              loading={isSaving}
              onPress={() => void saveProfile()}
              testID="save-profile"
            />
            <Text style={styles.helper}>
              Your details are securely linked to your CareConnect account.
            </Text>
          </View>
        </>
      ) : (
        <View style={styles.loadError}>
          <Text style={styles.loadErrorTitle}>Profile unavailable</Text>
          <FeedbackMessage message={message} tone={messageTone} />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadProfile()}
            testID="retry-profile"
          />
        </View>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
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
  headerTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  profileIntro: { alignItems: "center", marginBottom: spacing.xl },
  loadError: { marginTop: spacing.xxl },
  loadErrorTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: spacing.md,
    textAlign: "center",
  },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 5,
    height: 76,
    justifyContent: "center",
    width: 76,
  },
  title: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: spacing.md,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  statusBadge: {
    alignItems: "center",
    borderRadius: radii.pill,
    flexDirection: "row",
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  activeBadge: { backgroundColor: colors.successSoft },
  inactiveBadge: { backgroundColor: colors.errorSoft },
  statusDot: { borderRadius: radii.pill, height: 7, marginRight: spacing.xs, width: 7 },
  activeDot: { backgroundColor: colors.success },
  inactiveDot: { backgroundColor: colors.error },
  statusText: { fontSize: 11, fontWeight: "600" },
  activeText: { color: colors.success },
  inactiveText: { color: colors.error },
  formCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
  },
  helper: {
    color: colors.muted,
    fontSize: typography.caption,
    lineHeight: 17,
    marginTop: spacing.md,
    textAlign: "center",
  },
});
