import { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { DoctorAvatar } from "../../components/DoctorAvatar";
import { FormTextInput } from "../../components/FormTextInput";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  listActiveSpecialties,
  searchDoctors,
} from "../../services/discoveryService";
import type {
  DoctorSearchResult,
  PublicDoctor,
  Specialty,
} from "../../types/discovery";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientDoctorSearch">;
const pageSize = 10;

export function PatientDoctorSearchScreen({ navigation, route }: Props) {
  const [name, setName] = useState("");
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [specialtyId, setSpecialtyId] = useState<string | undefined>();
  const [clinicId, setClinicId] = useState<string | undefined>();
  const [clinicName, setClinicName] = useState<string | undefined>();
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [pagination, setPagination] =
    useState<DoctorSearchResult["pagination"] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [specialtyError, setSpecialtyError] = useState("");
  const requestId = useRef(0);

  const loadDoctors = useCallback(
    async (
      searchName: string,
      selectedSpecialtyId?: string,
      selectedClinicId?: string,
      page = 1,
    ) => {
      const currentRequestId = ++requestId.current;
      setIsLoading(true);
      setError("");
      try {
        const result = await searchDoctors({
          page,
          limit: pageSize,
          ...(searchName.trim() ? { name: searchName.trim() } : {}),
          ...(selectedSpecialtyId ? { specialtyId: selectedSpecialtyId } : {}),
          ...(selectedClinicId ? { clinicId: selectedClinicId } : {}),
        });
        if (currentRequestId === requestId.current) {
          setDoctors(result.doctors);
          setPagination(result.pagination);
        }
      } catch (loadError) {
        if (currentRequestId === requestId.current) {
          setError(getApiErrorMessage(loadError, "Unable to find doctors."));
          setDoctors([]);
          setPagination(null);
        }
      } finally {
        if (currentRequestId === requestId.current) setIsLoading(false);
      }
    },
    [],
  );

  const loadSpecialties = useCallback(async () => {
    setSpecialtyError("");
    try {
      setSpecialties(await listActiveSpecialties());
    } catch (loadError) {
      setSpecialtyError(
        getApiErrorMessage(loadError, "Unable to load specialty filters."),
      );
    }
  }, []);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  useEffect(() => {
    const initialSpecialtyId = route.params?.specialtyId;
    const initialClinicId = route.params?.clinicId;
    const initialClinicName = route.params?.clinicName;
    setName("");
    setSpecialtyId(initialSpecialtyId);
    setClinicId(initialClinicId);
    setClinicName(initialClinicName);
    void loadDoctors("", initialSpecialtyId, initialClinicId);
  }, [
    loadDoctors,
    route.params?.clinicId,
    route.params?.clinicName,
    route.params?.specialtyId,
  ]);

  const routeSpecialtyId = route.params?.specialtyId;
  const routeSpecialtyName = route.params?.specialtyName;
  const selectedSpecialty =
    specialties.find((specialty) => specialty.id === specialtyId) ??
    (routeSpecialtyId &&
    routeSpecialtyId === specialtyId &&
    routeSpecialtyName
      ? { id: routeSpecialtyId, name: routeSpecialtyName }
      : undefined);

  const runSearch = (nextPage = 1) => {
    void loadDoctors(name, specialtyId, clinicId, nextPage);
  };

  const selectSpecialty = (nextSpecialtyId?: string) => {
    setSpecialtyId(nextSpecialtyId);
    void loadDoctors(name, nextSpecialtyId, clinicId);
  };

  const clearFilters = () => {
    setName("");
    setSpecialtyId(undefined);
    setClinicId(undefined);
    setClinicName(undefined);
    void loadDoctors("", undefined, undefined);
  };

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
          <Text style={styles.eyebrow}>DOCTOR DIRECTORY</Text>
          <Text style={styles.headerTitle}>Find doctors</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.subtitle}>
        Search approved doctor profiles by name or specialty.
      </Text>

      <View style={styles.searchCard}>
        <FormTextInput
          autoCapitalize="words"
          label="Doctor name"
          onChangeText={setName}
          onSubmitEditing={() => runSearch()}
          placeholder="Search by name"
          returnKeyType="search"
          testID="doctor-name-search"
          value={name}
        />
        <Text style={styles.filterLabel}>Specialty</Text>
        {specialtyError ? (
          <View style={styles.inlineError}>
            <FeedbackMessage message={specialtyError} tone="error" />
            <SecondaryButton
              label="Retry specialties"
              onPress={() => void loadSpecialties()}
              testID="retry-specialties"
            />
          </View>
        ) : null}
        <ScrollView
          contentContainerStyle={styles.filterList}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          <FilterChip
            label="All"
            selected={!specialtyId}
            testID="specialty-filter-all"
            onPress={() => selectSpecialty(undefined)}
          />
          {specialties.map((specialty) => (
            <FilterChip
              key={specialty.id}
              label={specialty.name}
              selected={specialty.id === specialtyId}
              testID={`specialty-filter-${specialty.id}`}
              onPress={() =>
                selectSpecialty(
                  specialty.id === specialtyId ? undefined : specialty.id,
                )
              }
            />
          ))}
        </ScrollView>
        {selectedSpecialty ? (
          <Text style={styles.activeFilter}>
            Specialty: {selectedSpecialty.name}
          </Text>
        ) : null}
        {clinicId ? (
          <Text style={styles.activeFilter}>
            Clinic: {clinicName || "Selected clinic"}
          </Text>
        ) : null}
        <PrimaryButton
          label="Search doctors"
          loading={isLoading}
          onPress={() => runSearch()}
          testID="search-doctors"
        />
        {specialtyId || clinicId || name ? (
          <Pressable
            accessibilityRole="button"
            onPress={clearFilters}
            style={styles.clearFilters}
            testID="clear-doctor-filters"
          >
            <Text style={styles.clearFiltersLabel}>Clear search and filters</Text>
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.resultsState}>
          <LoadingIndicator label="Finding doctors..." />
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => runSearch(pagination?.page ?? 1)}
            testID="retry-doctor-search"
          />
        </View>
      ) : doctors.length === 0 ? (
        <View style={styles.stateCard}>
          <View style={styles.stateIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="search-outline"
              size={25}
            />
          </View>
          <Text style={styles.emptyTitle}>No doctors found</Text>
          <Text style={styles.emptyCopy}>
            Try another name or specialty to broaden your search.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.resultsHeading}>
            <Text style={styles.resultsTitle}>Doctors</Text>
            <Text style={styles.resultsCount}>
              {pagination?.total ?? doctors.length} results
            </Text>
          </View>
          {doctors.map((doctor) => (
            <DoctorCard
              doctor={doctor}
              key={doctor.id}
              onPress={() =>
                navigation.navigate("PatientDoctorDetails", {
                  doctorId: doctor.id,
                })
              }
            />
          ))}
          {pagination && pagination.totalPages > 1 ? (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: pagination.page <= 1 }}
                disabled={pagination.page <= 1}
                onPress={() =>
                  runSearch(Math.max(1, pagination.page - 1))
                }
                style={[
                  styles.pageButton,
                  pagination.page <= 1 && styles.disabled,
                ]}
                testID="previous-doctors-page"
              >
                <Text style={styles.pageButtonLabel}>Previous</Text>
              </Pressable>
              <Text style={styles.pageLabel}>
                {pagination.page} / {pagination.totalPages}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  disabled: pagination.page >= pagination.totalPages,
                }}
                disabled={pagination.page >= pagination.totalPages}
                onPress={() =>
                  runSearch(
                    Math.min(pagination.totalPages, pagination.page + 1),
                  )
                }
                style={[
                  styles.pageButton,
                  pagination.page >= pagination.totalPages && styles.disabled,
                ]}
                testID="next-doctors-page"
              >
                <Text style={styles.pageButtonLabel}>Next</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </ScreenLayout>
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
      style={[styles.filterChip, selected && styles.selectedFilter]}
      testID={testID}
    >
      <Text style={[styles.filterChipLabel, selected && styles.selectedFilterLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

function DoctorCard({
  doctor,
  onPress,
}: {
  doctor: PublicDoctor;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.doctorCard, pressed && styles.pressed]}
      testID={`doctor-${doctor.id}`}
    >
      <View style={styles.doctorCardHeader}>
        <DoctorAvatar
          photoUri={doctor.photoUrl}
          size={44}
          testID={`doctor-avatar-${doctor.id}`}
        />
        <View style={styles.doctorCopy}>
          <Text style={styles.doctorName}>{doctor.name}</Text>
          <Text style={styles.doctorQualifications}>
            {doctor.qualifications}
          </Text>
        </View>
        <Ionicons color={colors.muted} name="chevron-forward" size={19} />
      </View>
      <Text style={styles.doctorMeta}>
        {doctor.experience} years of experience
      </Text>
      {doctor.specialties.length ? (
        <Text style={styles.doctorMeta}>
          {doctor.specialties.map((item) => item.name).join(", ")}
        </Text>
      ) : null}
      {doctor.clinics.length ? (
        <Text style={styles.doctorMeta}>
          {doctor.clinics.map((item) => item.name).join(", ")}
        </Text>
      ) : null}
      <View style={styles.feeRow}>
        <Text style={styles.feeLabel}>Consultation fee</Text>
        <Text style={styles.feeValue}>{doctor.consultationFee}</Text>
      </View>
    </Pressable>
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
    marginBottom: spacing.md,
  },
  searchCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
  },
  filterLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "600",
    marginTop: spacing.sm,
  },
  inlineError: { marginTop: spacing.xs },
  filterList: { gap: spacing.sm, paddingVertical: spacing.md },
  filterChip: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  selectedFilter: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  filterChipLabel: { color: colors.inkSoft, fontSize: 11, fontWeight: "600" },
  selectedFilterLabel: { color: colors.primaryDark },
  activeFilter: {
    color: colors.inkSoft,
    fontSize: 11,
    marginBottom: spacing.xs,
  },
  clearFilters: { alignSelf: "center", padding: spacing.md },
  clearFiltersLabel: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: "600",
  },
  resultsHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.xl,
  },
  resultsTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  resultsCount: { color: colors.muted, fontSize: 11 },
  doctorCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  doctorCardHeader: { alignItems: "center", flexDirection: "row" },
  doctorCopy: { flex: 1, marginHorizontal: spacing.md },
  doctorName: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  doctorQualifications: { color: colors.inkSoft, fontSize: 11, marginTop: 3 },
  doctorMeta: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
  feeRow: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  feeLabel: { color: colors.muted, fontSize: 11 },
  feeValue: { color: colors.primaryDark, fontSize: 12, fontWeight: "700" },
  pagination: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  pageButton: {
    borderColor: colors.border,
    borderRadius: radii.button,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pageButtonLabel: { color: colors.primaryDark, fontSize: 11, fontWeight: "600" },
  pageLabel: { color: colors.inkSoft, fontSize: 11 },
  disabled: { opacity: 0.4 },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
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
  resultsState: { height: 120, marginTop: spacing.lg },
  pressed: { opacity: 0.84 },
});
