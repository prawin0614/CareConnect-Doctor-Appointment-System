import { useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { FormTextInput } from "../../components/FormTextInput";
import { PasswordInput } from "../../components/PasswordInput";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { colors, radii, spacing, typography } from "../../constants/theme";
import { register } from "../../services/authService";
import { getApiErrorMessage } from "../../utils/apiError";
import { validateRegistration } from "../../utils/validation";
import type { RootStackParamList } from "../../navigation/navigationTypes";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;
type Values = {
  name: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
};
type Field = keyof Values;

const initialValues: Values = {
  name: "",
  phone: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export function RegistrationScreen({ navigation, route }: Props) {
  const role = route.params.role;
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const isDoctor = role === "doctor";

  function change(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (feedback) setFeedback("");
  }

  async function submit() {
    const nextErrors = validateRegistration(values, role);
    setErrors(nextErrors);
    setFeedback("");
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await register(
        {
          name: values.name.trim(),
          phone: values.phone.trim(),
          email: values.email.trim(),
          password: values.password,
        },
        role,
      );
      Alert.alert(
        "Account created",
        isDoctor
          ? "Your doctor account is ready. Sign in to continue. You will need to complete your doctor profile and receive admin approval before your profile is discoverable."
          : "Your patient account is ready. Sign in to continue.",
        [{ text: "Continue to sign in", onPress: () => navigation.replace("Login") }],
      );
    } catch (error) {
      setFeedback(getApiErrorMessage(error, "Unable to create your account."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.goBack()}
        style={styles.back}
      >
        <Text style={styles.backText}>‹  Back to sign in</Text>
      </Pressable>

      <Text style={styles.eyebrow}>
        {isDoctor ? "FOR HEALTHCARE PROFESSIONALS" : "WELCOME TO CARECONNECT"}
      </Text>
      <Text style={styles.title}>
        {isDoctor ? "Join as a doctor" : "Create your account"}
      </Text>
      <Text style={styles.subtitle}>
        {isDoctor
          ? "Start your professional journey with CareConnect."
          : "A few details and you're on your way to better-connected care."}
      </Text>

      {isDoctor ? (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Complete your doctor profile</Text>
          <Text style={styles.noticeText}>
            After registration, sign in to continue. A separate profile requires
            verified specialty and clinic details; new profiles need admin
            approval before becoming discoverable.
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <FeedbackMessage message={feedback} tone="error" />
        <FormTextInput
          autoCapitalize="words"
          autoComplete="name"
          error={errors.name}
          label="Full name"
          onChangeText={(text) => change("name", text)}
          placeholder="Your full name"
          testID="register-name"
          textContentType="name"
          value={values.name}
        />
        <FormTextInput
          autoComplete="tel"
          error={errors.phone}
          keyboardType="phone-pad"
          label="Phone number"
          onChangeText={(text) => change("phone", text)}
          placeholder="+91 98765 43210"
          testID="register-phone"
          textContentType="telephoneNumber"
          value={values.phone}
        />
        <FormTextInput
          autoComplete="email"
          error={errors.email}
          keyboardType="email-address"
          label="Email address"
          onChangeText={(text) => change("email", text)}
          placeholder="you@example.com"
          testID="register-email"
          textContentType="emailAddress"
          value={values.email}
        />
        <PasswordInput
          error={errors.password}
          label="Password"
          onChangeText={(text) => change("password", text)}
          placeholder="At least 8 characters"
          testID="register-password"
          value={values.password}
        />
        <PasswordInput
          error={errors.confirmPassword}
          label="Confirm password"
          onChangeText={(text) => change("confirmPassword", text)}
          placeholder="Enter your password again"
          returnKeyType="done"
          testID="register-confirm-password"
          value={values.confirmPassword}
          onSubmitEditing={() => void submit()}
        />
        <PrimaryButton
          label={isDoctor ? "Create doctor account" : "Create patient account"}
          loading={loading}
          onPress={() => void submit()}
          testID="register-submit"
        />
      </View>
      <View style={styles.footer}>
        <Text style={styles.footerText}>Already have an account?</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.replace("Login")}
          style={styles.signin}
          testID="register-login-link"
        >
          <Text style={styles.signinText}>Sign in</Text>
        </Pressable>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl, paddingTop: spacing.sm },
  back: { alignSelf: "flex-start", marginBottom: spacing.xl, paddingVertical: spacing.sm },
  backText: { color: colors.primaryDark, fontSize: 14, fontWeight: "600" },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1.4 },
  title: { color: colors.ink, fontSize: 30, fontWeight: "700", letterSpacing: -0.6, marginTop: spacing.sm },
  subtitle: { color: colors.inkSoft, fontSize: typography.body, lineHeight: 22, marginBottom: spacing.xl, marginTop: spacing.sm },
  notice: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  noticeTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: "700" },
  noticeText: { color: colors.inkSoft, fontSize: 12, lineHeight: 18, marginTop: spacing.xs },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.xl,
  },
  footer: { alignItems: "center", flexDirection: "row", justifyContent: "center", marginTop: spacing.xl },
  footerText: { color: colors.inkSoft, fontSize: 13 },
  signin: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  signinText: { color: colors.primaryDark, fontSize: 13, fontWeight: "700" },
});
