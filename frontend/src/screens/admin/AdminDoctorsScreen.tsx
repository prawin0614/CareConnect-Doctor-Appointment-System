import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { DoctorAvatar } from "../../components/DoctorAvatar";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  listActiveClinics,
  listActiveSpecialties,
  searchDoctors,
} from "../../services/discoveryService";
import type {
  Clinic,
  DoctorSearchQuery,
  DoctorSearchResult,
  PublicDoctor,
  Specialty,
} from "../../types/discovery";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminDoctors">;
const pageLimit = 10;

export function AdminDoctorsScreen({ navigation }: Props) {
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [searchText, setSearchText] = useState("");
  const [specialtyId, setSpecialtyId] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [appliedQuery, setAppliedQuery] = useState<DoctorSearchQuery>({
    page: 1,
    limit: pageLimit,
  });
  const [pagination, setPagination] = useState<DoctorSearchResult["pagination"]>({
    page: 1,
    limit: pageLimit,
    total: 0,
    totalPages: 0,
  });
  const [expandedDoctorId, setExpandedDoctorId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [optionsError, setOptionsError] = useState("");

  const loadDoctors = useCallback(async (query: DoctorSearchQuery) => {
    setIsLoading(true);
    setError("");
    try {
      const result = await searchDoctors(query);
      setDoctors(result.doctors);
      setPagination(result.pagination);
      setHasLoaded(true);
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load the doctor directory."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadFilterOptions = useCallback(async () => {
    setOptionsError("");
    try {
      const [activeSpecialties, activeClinics] = await Promise.all([
        listActiveSpecialties(),
        listActiveClinics(),
      ]);
      setSpecialties(activeSpecialties);
      setClinics(activeClinics);
    } catch (loadError) {
      setOptionsError(
        getApiErrorMessage(
          loadError,
          "Unable to load specialty and clinic filters.",
        ),
      );
    }
  }, []);

  useEffect(() => {
    void loadDoctors({ page: 1, limit: pageLimit });
    void loadFilterOptions();
  }, [loadDoctors, loadFilterOptions]);

  const applySearch = (query: DoctorSearchQuery) => {
    setAppliedQuery(query);
    void loadDoctors(query);
  };

  const search = () => {
    applySearch({
      page: 1,
      limit: pageLimit,
      ...(searchText.trim() ? { name: searchText.trim() } : {}),
      ...(specialtyId ? { specialtyId } : {}),
      ...(clinicId ? { clinicId } : {}),
    });
  };

  const goToPage = (page: number) => {
    const query = { ...appliedQuery, page };
    setAppliedQuery(query);
    void loadDoctors(query);
  };

  const selectedSpecialty =
    specialties.find((specialty) => specialty.id === specialtyId)?.name ??
    "All specialties";
  const selectedClinic =
    clinics.find((clinic) => clinic.id === clinicId)?.name ?? "All clinics";

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading doctor directory..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadDoctors(appliedQuery)}
            testID="retry-admin-doctors"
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
        onRefresh={() => void loadDoctors(appliedQuery)}
      />
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Doctor directory</Text>
      <Text style={styles.subtitle}>
        Approved, active doctor accounts from the supported discovery API.
      </Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate("AdminDoctorApplications")}
        style={({ pressed }) => [
          styles.pendingLink,
          pressed && styles.pressed,
        ]}
        testID="open-pending-applications"
      >
        <View style={styles.pendingIcon}>
          <Ionicons color="#9B6B22" name="time-outline" size={20} />
        </View>
        <View style={styles.pendingCopy}>
          <Text style={styles.pendingTitle}>Pending applications</Text>
          <Text style={styles.pendingSubtitle}>
            Review and approve or reject submitted profiles
          </Text>
        </View>
        <Ionicons color={colors.muted} name="chevron-forward" size={18} />
      </Pressable>

      <View style={styles.searchCard}>
        <Text style={styles.fieldLabel}>Search by doctor name</Text>
        <TextInput
          accessibilityLabel="Search doctor name"
          autoCapitalize="none"
          onChangeText={setSearchText}
          onSubmitEditing={search}
          placeholder="Enter a name"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.searchInput}
          testID="admin-doctor-name-search"
          value={searchText}
        />
        <Text style={styles.fieldLabel}>Specialty</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
        >
          <FilterChip
            label="All specialties"
            selected={!specialtyId}
            testID="admin-doctor-specialty-all"
            onPress={() => setSpecialtyId("")}
          />
          {specialties.map((specialty) => (
            <FilterChip
              key={specialty.id}
              label={specialty.name}
              selected={specialty.id === specialtyId}
              testID={`admin-doctor-specialty-${specialty.id}`}
              onPress={() =>
                setSpecialtyId(
                  specialtyId === specialty.id ? "" : specialty.id,
                )
              }
            />
          ))}
        </ScrollView>
        <Text style={styles.fieldLabel}>Clinic</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
        >
          <FilterChip
            label="All clinics"
            selected={!clinicId}
            testID="admin-doctor-clinic-all"
            onPress={() => setClinicId("")}
          />
          {clinics.map((clinic) => (
            <FilterChip
              key={clinic.id}
              label={clinic.name}
              selected={clinic.id === clinicId}
              testID={`admin-doctor-clinic-${clinic.id}`}
              onPress={() =>
                setClinicId(clinicId === clinic.id ? "" : clinic.id)
              }
            />
          ))}
        </ScrollView>
        {optionsError ? (
          <View style={styles.optionsError}>
            <FeedbackMessage message={optionsError} tone="error" />
            <SecondaryButton
              label="Retry filters"
              onPress={() => void loadFilterOptions()}
              testID="retry-admin-doctor-filters"
            />
          </View>
        ) : null}
        <Text style={styles.selectedFilters}>
          Showing: {selectedSpecialty} · {selectedClinic}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={search}
          style={({ pressed }) => [
            styles.searchButton,
            pressed && styles.pressed,
          ]}
          testID="search-admin-doctors"
        >
          <Ionicons color={colors.white} name="search-outline" size={17} />
          <Text style={styles.searchButtonLabel}>Search directory</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadDoctors(appliedQuery)}
            testID="retry-admin-doctors"
          />
        </View>
      ) : null}

      <View style={styles.listHeading}>
        <View>
          <Text style={styles.listTitle}>Approved doctors</Text>
          <Text style={styles.listSubtitle}>
            {pagination.total} {pagination.total === 1 ? "profile" : "profiles"}
          </Text>
        </View>
        {isLoading ? (
          <ActivityIndicator
            accessibilityLabel="Searching doctors"
            color={colors.primary}
            size="small"
          />
        ) : null}
      </View>

      {doctors.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons color={colors.primaryDark} name="people-outline" size={24} />
          </View>
          <Text style={styles.emptyTitle}>No doctors found</Text>
          <Text style={styles.emptyCopy}>
            Try changing the name, specialty or clinic filters.
          </Text>
        </View>
      ) : (
        doctors.map((doctor) => (
          <DoctorCard
            doctor={doctor}
            expanded={expandedDoctorId === doctor.id}
            key={doctor.id}
            onToggle={() =>
              setExpandedDoctorId((current) =>
                current === doctor.id ? "" : doctor.id,
              )
            }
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
            testID="admin-doctors-previous-page"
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
            testID="admin-doctors-next-page"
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
        testID="admin-doctors-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>ADMIN PORTAL</Text>
        <Text style={styles.headerTitle}>Doctors</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh doctor directory"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-admin-doctors"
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

function FilterChip({
  label,
  selected,
  testID,
  onPress,
}: {
  label: string;
  selected: boolean;
  testID: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.filterChip, selected && styles.selectedFilterChip]}
      testID={testID}
    >
      <Text style={[styles.filterLabel, selected && styles.selectedFilterLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

function DoctorCard({
  doctor,
  expanded,
  onToggle,
}: {
  doctor: PublicDoctor;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.doctorCard} testID={`admin-doctor-${doctor.id}`}>
      <View style={styles.cardHeading}>
        <DoctorAvatar
          photoUri={doctor.photoUrl}
          size={42}
          testID={`admin-doctor-avatar-${doctor.id}`}
        />
        <View style={styles.cardHeadingCopy}>
          <Text style={styles.doctorName}>{doctor.name}</Text>
          <Text style={styles.doctorQualification}>
            {doctor.qualifications}
          </Text>
        </View>
        <View style={styles.approvedBadge}>
          <Text style={styles.approvedLabel}>Approved</Text>
        </View>
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryValue}>
          {doctor.specialties.map((specialty) => specialty.name).join(", ") ||
            "No active specialty"}
        </Text>
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryValue}>
          {doctor.experience} years · Fee {doctor.consultationFee}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={styles.detailsButton}
        testID={`toggle-admin-doctor-details-${doctor.id}`}
      >
        <Text style={styles.detailsButtonLabel}>
          {expanded ? "Hide profile details" : "View profile details"}
        </Text>
        <Ionicons
          color={colors.primaryDark}
          name={expanded ? "chevron-up" : "chevron-down"}
          size={17}
        />
      </Pressable>
      {expanded ? (
        <View style={styles.details}>
          <Detail label="Doctor ID" value={doctor.id} />
          <Detail label="Registration number" value={doctor.registrationNumber} />
          <Detail
            label="Consultation types"
            value={doctor.consultationTypes
              .map((type) =>
                type === "in-person" ? "In person" : "Telemedicine",
              )
              .join(", ")}
          />
          <Detail
            label="Languages spoken"
            value={doctor.languagesSpoken.join(", ") || "Not specified"}
          />
          <Detail
            label="Availability"
            value={doctor.isAvailable ? "Available" : "Not available"}
          />
          <Detail
            label="Reviews"
            value={
              doctor.reviewSummary.reviewCount
                ? `${doctor.reviewSummary.averageRating ?? "No rating"} / 5 (${doctor.reviewSummary.reviewCount})`
                : "No approved reviews"
            }
          />
          {doctor.clinics.map((clinic) => (
            <Detail
              key={clinic.id}
              label="Clinic"
              value={`${clinic.name} · ${clinic.address}, ${clinic.city} ${clinic.postalCode}`}
            />
          ))}
          {doctor.bio ? (
            <Detail label="Professional bio" value={doctor.bio} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text selectable style={styles.detailValue}>
        {value}
      </Text>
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
  pendingLink: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.lg,
    minHeight: 76,
    paddingHorizontal: spacing.lg,
  },
  pendingIcon: {
    alignItems: "center",
    backgroundColor: "#FFF4E2",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  pendingCopy: { flex: 1, marginLeft: spacing.md },
  pendingTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  pendingSubtitle: {
    color: colors.inkSoft,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  searchCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  fieldLabel: {
    color: colors.inkSoft,
    fontSize: 11,
    fontWeight: "600",
    marginTop: spacing.sm,
  },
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
  filterScroll: { flexGrow: 0, marginTop: spacing.xs },
  filterChip: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    marginRight: spacing.xs,
    minHeight: 34,
    paddingHorizontal: spacing.md,
  },
  selectedFilterChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterLabel: { color: colors.inkSoft, fontSize: 10, fontWeight: "600" },
  selectedFilterLabel: { color: colors.white },
  optionsError: { marginTop: spacing.sm },
  selectedFilters: {
    color: colors.muted,
    fontSize: 9,
    marginTop: spacing.sm,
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
  doctorCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  doctorName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  doctorQualification: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  approvedBadge: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.pill,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  approvedLabel: { color: colors.success, fontSize: 9, fontWeight: "700" },
  summaryRow: { marginTop: spacing.sm },
  summaryValue: { color: colors.inkSoft, fontSize: 10, lineHeight: 15 },
  detailsButton: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  detailsButtonLabel: { color: colors.primaryDark, fontSize: 11, fontWeight: "700" },
  details: { marginTop: spacing.xs },
  detail: { marginTop: spacing.sm },
  detailLabel: { color: colors.muted, fontSize: 9, fontWeight: "600" },
  detailValue: { color: colors.inkSoft, fontSize: 10, lineHeight: 15, marginTop: 2 },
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
