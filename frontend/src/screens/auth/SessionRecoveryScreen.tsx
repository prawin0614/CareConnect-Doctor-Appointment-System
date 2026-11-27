import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PrimaryButton } from "../../components/PrimaryButton";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, spacing, typography } from "../../constants/theme";
import { useSession } from "../../services/SessionContext";

export function SessionRecoveryScreen() {
  const { restorationError, retrySessionRestore, continueToSignIn, isRestoring } =
    useSession();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mark}>
        <Text style={styles.markText}>!</Text>
      </View>
      <Text style={styles.title}>We couldn't verify your session</Text>
      <Text style={styles.body}>
        {restorationError ||
          "Your saved sign-in could not be verified. Please try again or sign in."}
      </Text>
      <PrimaryButton
        label="Try again"
        loading={isRestoring}
        onPress={() => void retrySessionRestore()}
        testID="session-retry"
      />
      <SecondaryButton
        label="Continue to sign in"
        onPress={() => void continueToSignIn()}
        testID="session-continue-signin"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.canvas,
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  mark: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 28,
    height: 56,
    justifyContent: "center",
    marginBottom: spacing.xl,
    width: 56,
  },
  markText: { color: colors.primaryDark, fontSize: 24, fontWeight: "700" },
  title: { color: colors.ink, fontSize: 24, fontWeight: "700" },
  body: { color: colors.inkSoft, fontSize: typography.body, lineHeight: 23, marginTop: spacing.md },
});
