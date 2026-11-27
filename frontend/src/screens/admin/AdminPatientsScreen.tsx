import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { getAdminPatients } from "../../services/adminService";
import type { AdminPatient, AdminPatientPage } from "../../types/admin";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminPatients">;
const pageLimit = 20;

export function AdminPatientsScreen({ navigation }: Props) {
  const [patients, setPatients] = useState<AdminPatient[]>([]);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<AdminPatientPage["pagination"]>({
    page: 1,
    limit: pageLimit,
    total: 0,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");

  const loadPatients = useCallback(async (pageNumber: number, search: string) => {
    setIsLoading(true);
    setError("");
    try {
      const result = await getAdminPatients({
        page: pageNumber,
        limit: pageLimit,
        ...(search ? { search } : {}),
      });
      setPatients(result.patients);
      setPagination(result.pagination);
      setHasLoaded(true);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Unable to load patients."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPatients(page, appliedSearch);
    }, [appliedSearch, loadPatients, page]),
  );

  const submitSearch = () => {
    setPage(1);
    setAppliedSearch(searchText.trim().slice(0, 100));
  };

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading patient directory..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadPatients(page, appliedSearch)}
            testID="retry-admin-patients"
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
        onRefresh={() => void loadPatients(page, appliedSearch)}
      />
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Patient directory</Text>
      <Text style={styles.subtitle}>
        Search patient names or email addresses and manage account status.
      </Text>

      <View style={styles.searchCard}>
        <Text style={styles.fieldLabel}>Patient name or email</Text>
        <TextInput
          accessibilityLabel="Search patients"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={100}
          onChangeText={setSearchText}
          onSubmitEditing={submitSearch}
          placeholder="Search patients"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.searchInput}
          testID="admin-patient-search"
          value={searchText}
        />
        <Pressable
          accessibilityRole="button"
          onPress={submitSearch}
          style={({ pressed }) => [
            styles.searchButton,
            pressed && styles.pressed,
          ]}
          testID="search-admin-patients"
        >
          <Ionicons color={colors.white} name="search-outline" size={17} />
          <Text style={styles.searchButtonLabel}>Search patients</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadPatients(page, appliedSearch)}
            testID="retry-admin-patients"
          />
        </View>
      ) : null}

      <View style={styles.listHeading}>
        <View>
          <Text style={styles.listTitle}>Patients</Text>
          <Text style={styles.listSubtitle}>
            {pagination.total} {pagination.total === 1 ? "account" : "accounts"}
          </Text>
        </View>
        {isLoading ? (
          <ActivityIndicator
            accessibilityLabel="Searching patients"
            color={colors.primary}
            size="small"
          />
        ) : null}
      </View>

      {patients.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons color={colors.primaryDark} name="people-outline" size={24} />
          </View>
          <Text style={styles.emptyTitle}>
            {appliedSearch ? "No matching patients" : "No patients found"}
          </Text>
          <Text style={styles.emptyCopy}>
            {appliedSearch
              ? "Try another name or email address."
              : "Patient accounts will appear here when available."}
          </Text>
        </View>
      ) : (
        patients.map((patient) => (
          <PatientCard
            key={patient.id}
            onPress={() =>
              navigation.navigate("AdminPatientDetails", {
                patientId: patient.id,
              })
            }
            patient={patient}
          />
        ))
      )}

      {pagination.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Pressable
            accessibilityRole="button"
            disabled={pagination.page <= 1 || isLoading}
            onPress={() => goToPage(pagination.page - 1)}
            style={[
              styles.pageButton,
              (pagination.page <= 1 || isLoading) && styles.disabled,
            ]}
            testID="admin-patients-previous-page"
          >
            <Text style={styles.pageLabel}>Previous</Text>
          </Pressable>
          <Text style={styles.pageCopy}>
            Page {pagination.page} of {pagination.totalPages}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={pagination.page >= pagination.totalPages || isLoading}
            onPress={() => goToPage(pagination.page + 1)}
            style={[
              styles.pageButton,
              (pagination.page >= pagination.totalPages || isLoading) &&
                styles.disabled,
            ]}
            testID="admin-patients-next-page"
          >
            <Text style={styles.pageLabel}>Next</Text>
          </Pressable>
        </View>
      ) : null}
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
        accessibilityLabel="Back to admin dashboard"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="admin-patients-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>ADMIN PORTAL</Text>
        <Text style={styles.headerTitle}>Patients</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh patient directory"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-admin-patients"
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

function PatientCard({
  patient,
  onPress,
}: {
  patient: AdminPatient;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.patientCard, pressed && styles.pressed]}
      testID={`admin-patient-${patient.id}`}
    >
      <View style={styles.patientIcon}>
        <Ionicons color={colors.primaryDark} name="person-outline" size={21} />
      </View>
      <View style={styles.patientCopy}>
        <Text style={styles.patientName}>{patient.name}</Text>
        <Text selectable style={styles.patientEmail}>
          {patient.email}
        </Text>
        <Text style={styles.patientDate}>
          Joined {new Date(patient.createdAt).toLocaleDateString()}
        </Text>
      </View>
      <View style={styles.patientRight}>
        <View
          style={[
            styles.statusBadge,
            patient.isActive ? styles.activeBadge : styles.inactiveBadge,
          ]}
        >
          <Text
            style={[
              styles.statusLabel,
              patient.isActive ? styles.activeLabel : styles.inactiveLabel,
            ]}
          >
            {patient.isActive ? "Active" : "Inactive"}
          </Text>
        </View>
        <Ionicons
          color={colors.muted}
          name="chevron-forward"
          size={17}
          style={styles.chevron}
        />
      </View>
    </Pressable>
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
  headerTitle: { color: colors.ink, fontSize: 16, fontWeight: "700", marginTop: 2 },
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
  searchCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  fieldLabel: { color: colors.inkSoft, fontSize: 11, fontWeight: "600" },
  searchInput: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 12,
    minHeight: 46,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  searchButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flexDirection: "row",
    justifyContent: "center",
    marginTop: spacing.md,
    minHeight: 44,
  },
  searchButtonLabel: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  inlineNotice: { marginTop: spacing.md },
  listHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
    marginTop: spacing.xl,
  },
  listTitle: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  listSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 2 },
  patientCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.md,
    minHeight: 90,
    padding: spacing.md,
  },
  patientIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  patientCopy: { flex: 1, marginLeft: spacing.md },
  patientName: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  patientEmail: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  patientDate: { color: colors.muted, fontSize: 9, marginTop: 5 },
  patientRight: { alignItems: "flex-end", justifyContent: "center" },
  statusBadge: { borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  activeBadge: { backgroundColor: colors.successSoft },
  inactiveBadge: { backgroundColor: colors.errorSoft },
  statusLabel: { fontSize: 9, fontWeight: "700" },
  activeLabel: { color: colors.success },
  inactiveLabel: { color: colors.error },
  chevron: { marginTop: spacing.xs },
  pagination: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  pageButton: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.button,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 40,
    minWidth: 82,
    paddingHorizontal: spacing.sm,
  },
  pageLabel: { color: colors.primaryDark, fontSize: 10, fontWeight: "700" },
  pageCopy: { color: colors.inkSoft, fontSize: 10 },
  disabled: { opacity: 0.5 },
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
  pressed: { opacity: 0.84 },
});
