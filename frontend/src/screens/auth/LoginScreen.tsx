import { useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { FormTextInput } from "../../components/FormTextInput";
import { PasswordInput } from "../../components/PasswordInput";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { colors, radii, spacing, typography } from "../../constants/theme";
import { useSession } from "../../services/SessionContext";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { getApiErrorMessage } from "../../utils/apiError";
import { validateLogin } from "../../utils/validation";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export function LoginScreen({ navigation, route }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn } = useSession();
  const expectedRole = route.params?.expectedRole;

  async function submit() {
    const errors = validateLogin({ email, password });
    setEmailError(errors.email || "");
    setPasswordError(errors.password || "");
    setFeedback("");
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      await signIn({ email: email.trim(), password }, expectedRole);
    } catch (error) {
      setFeedback(getApiErrorMessage(error, "Unable to sign in right now."));
    } finally {
      setLoading(false);
    }
  }

  function openRegistration(role: "patient" | "doctor") {
    navigation.navigate("Register", { role });
  }

  const isAdminLogin = expectedRole === "admin";

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Ionicons color={colors.white} name="medical-outline" size={22} />
        </View>
        <Text style={styles.brandName}>CareConnect</Text>
      </View>

      <View style={styles.hero}>
        <Text style={styles.eyebrow}>YOUR HEALTH, IN GOOD HANDS</Text>
        <Text style={styles.title}>
          {isAdminLogin ? "Administrator\nsign in" : "Care that\nconnects."}
        </Text>
        <Text style={styles.subtitle}>
          {isAdminLogin
            ? "Sign in with your provisioned administrator account."
            : "A more thoughtful way to manage your healthcare journey."}
        </Text>
      </View>

      <View style={styles.card}>
        <FeedbackMessage message={feedback} tone="error" />
        <FormTextInput
          autoComplete="email"
          error={emailError}
          keyboardType="email-address"
          label="Email address"
          onChangeText={(value) => {
            setEmail(value);
            if (emailError) setEmailError("");
            if (feedback) setFeedback("");
          }}
          placeholder="you@example.com"
          returnKeyType="next"
          testID="login-email"
          textContentType="emailAddress"
          value={email}
        />
        <PasswordInput
          error={passwordError}
          label="Password"
          onChangeText={(value) => {
            setPassword(value);
            if (passwordError) setPasswordError("");
            if (feedback) setFeedback("");
          }}
          onSubmitEditing={() => void submit()}
          placeholder="Enter your password"
          returnKeyType="done"
          testID="login-password"
          value={password}
        />
        {!isAdminLogin ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert(
                "Password reset",
                "Password reset is not available yet. Please contact CareConnect support for help.",
              )
            }
            style={styles.forgot}
            testID="forgot-password"
          >
            <Text style={styles.link}>Forgot password?</Text>
          </Pressable>
        ) : null}
        <PrimaryButton
          label={isAdminLogin ? "Sign in to admin" : "Sign in"}
          loading={loading}
          onPress={() => void submit()}
          testID="login-submit"
        />
      </View>

      {!isAdminLogin ? (
        <View style={styles.footer}>
          <Text style={styles.footerPrompt}>New to CareConnect?</Text>
          <View style={styles.registrationActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => openRegistration("patient")}
              style={styles.registrationLink}
              testID="patient-registration-link"
            >
              <Text style={styles.link}>Create patient account</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => openRegistration("doctor")}
              style={styles.registrationLink}
              testID="doctor-registration-link"
            >
              <Text style={styles.link}>Join as a doctor</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("Login", { expectedRole: "admin" })}
            style={styles.adminAccess}
            testID="admin-login-link"
          >
            <Text style={styles.adminText}>Administrator access</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("Login")}
          style={styles.adminAccess}
        >
          <Text style={styles.link}>Back to regular sign in</Text>
        </Pressable>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl, paddingTop: spacing.md },
  brandRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  brandMark: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  brandName: { color: colors.ink, fontSize: 17, fontWeight: "700", letterSpacing: 0.2 },
  hero: { marginBottom: spacing.xl, marginTop: spacing.xxxl },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginBottom: spacing.md,
  },
  title: { color: colors.ink, fontSize: 38, fontWeight: "700", letterSpacing: -1.2, lineHeight: 43 },
  subtitle: {
    color: colors.inkSoft,
    fontSize: typography.body,
    lineHeight: 23,
    marginTop: spacing.md,
    maxWidth: 315,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.xl,
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },
  forgot: { alignSelf: "flex-end", marginBottom: spacing.sm, marginTop: -spacing.xs },
  link: { color: colors.primaryDark, fontSize: 13, fontWeight: "700" },
  footer: { alignItems: "center", marginTop: spacing.xl },
  footerPrompt: { color: colors.inkSoft, fontSize: 13 },
  registrationActions: { alignItems: "center", flexDirection: "row", gap: spacing.xl, marginTop: spacing.md },
  registrationLink: { paddingVertical: spacing.sm },
  adminAccess: { alignSelf: "center", marginTop: spacing.lg, padding: spacing.sm },
  adminText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
});
