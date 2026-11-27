import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import axios from "axios";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  createAdminClinic,
  deactivateAdminClinic,
  getAdminClinics,
  updateAdminClinic,
} from "../../services/adminService";
import type {
  AdminClinic,
  AdminClinicDay,
  AdminClinicInput,
  AdminClinicOpeningHours,
} from "../../types/admin";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminClinics">;

const weekdays: { key: AdminClinicDay; label: string }[] = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
  { key: "sunday", label: "Sunday" },
];

type ClinicForm = {
  name: string;
  address: string;
  city: string;
  postalCode: string;
  contactPhone: string;
  contactEmail: string;
  latitude: string;
  longitude: string;
  openingHours: Partial<
    Record<AdminClinicDay, { open: string; close: string }>
  >;
};

function emptyClinicForm(): ClinicForm {
  return {
    name: "",
    address: "",
    city: "",
    postalCode: "",
    contactPhone: "",
    contactEmail: "",
    latitude: "",
    longitude: "",
    openingHours: {},
  };
}

function clinicFormFromRecord(clinic: AdminClinic): ClinicForm {
  const form = emptyClinicForm();
  form.name = clinic.name;
  form.address = clinic.address;
  form.city = clinic.city;
  form.postalCode = clinic.postalCode;
  form.contactPhone = clinic.contactPhone ?? "";
  form.contactEmail = clinic.contactEmail ?? "";
  form.latitude =
    clinic.latitude === undefined ? "" : String(clinic.latitude);
  form.longitude =
    clinic.longitude === undefined ? "" : String(clinic.longitude);
  for (const weekday of weekdays) {
    const hours = clinic.openingHours?.[weekday.key];
    if (hours) {
      form.openingHours[weekday.key] = {
        open: hours.open,
        close: hours.close,
      };
    }
  }
  return form;
}

function validateClinicForm(
  form: ClinicForm,
  existing?: AdminClinic,
): { error?: string; input?: AdminClinicInput } {
  const name = form.name.trim();
  const address = form.address.trim();
  const city = form.city.trim();
  const postalCode = form.postalCode.trim();
  const contactPhone = form.contactPhone.trim();
  const contactEmail = form.contactEmail.trim();

  if (name.length < 2 || name.length > 200) {
    return { error: "Name must be between 2 and 200 characters." };
  }
  if (!address || address.length > 500) {
    return { error: "Address is required and must not exceed 500 characters." };
  }
  if (!city || city.length > 100) {
    return { error: "City is required and must not exceed 100 characters." };
  }
  if (!postalCode || postalCode.length > 20) {
    return {
      error: "Postal code is required and must not exceed 20 characters.",
    };
  }
  if (
    existing?.contactPhone &&
    !contactPhone
  ) {
    return {
      error: "The current API does not support clearing a saved contact phone.",
    };
  }
  if (
    contactPhone &&
    (contactPhone.length < 7 ||
      contactPhone.length > 20 ||
      !/^[+]?[0-9\s().-]+$/.test(contactPhone))
  ) {
    return { error: "Enter a valid contact phone number (7-20 characters)." };
  }
  if (
    existing?.contactEmail &&
    !contactEmail
  ) {
    return {
      error: "The current API does not support clearing a saved contact email.",
    };
  }
  if (
    contactEmail &&
    (contactEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))
  ) {
    return { error: "Enter a valid contact email address." };
  }

  const optionalCoordinate = (
    raw: string,
    current: number | undefined,
    label: string,
    minimum: number,
    maximum: number,
  ): { value?: number; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (current !== undefined) {
        return {
          error: `The current API does not support clearing the saved ${label}.`,
        };
      }
      return {};
    }
    const value = Number(trimmed);
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      return { error: `${label} must be between ${minimum} and ${maximum}.` };
    }
    return { value };
  };

  const latitude = optionalCoordinate(
    form.latitude,
    existing?.latitude,
    "Latitude",
    -90,
    90,
  );
  if (latitude.error) return { error: latitude.error };
  const longitude = optionalCoordinate(
    form.longitude,
    existing?.longitude,
    "Longitude",
    -180,
    180,
  );
  if (longitude.error) return { error: longitude.error };

  const openingHours: AdminClinicOpeningHours = {};
  for (const weekday of weekdays) {
    const hours = form.openingHours[weekday.key];
    const open = hours?.open.trim() ?? "";
    const close = hours?.close.trim() ?? "";
    if (!open && !close) {
      if (existing?.openingHours?.[weekday.key]) {
        return {
          error: `The current API does not support removing saved hours for ${weekday.label}.`,
        };
      }
      continue;
    }
    if (!open || !close) {
      return {
        error: `Enter both opening and closing times for ${weekday.label}.`,
      };
    }
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(open) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(close)
    ) {
      return { error: "Opening hours must use HH:mm format." };
    }
    if (open >= close) {
      return {
        error: `Closing time must be later than opening time on ${weekday.label}.`,
      };
    }
    openingHours[weekday.key] = { open, close };
  }

  return {
    input: {
      name,
      address,
      city,
      postalCode,
      ...(contactPhone ? { contactPhone } : {}),
      ...(contactEmail ? { contactEmail } : {}),
      ...(latitude.value !== undefined ? { latitude: latitude.value } : {}),
      ...(longitude.value !== undefined ? { longitude: longitude.value } : {}),
      ...(Object.keys(openingHours).length ? { openingHours } : {}),
    },
  };
}

export function AdminClinicsScreen({ navigation }: Props) {
  const [clinics, setClinics] = useState<AdminClinic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClinic, setEditingClinic] = useState<AdminClinic | null>(null);
  const [form, setForm] = useState<ClinicForm>(emptyClinicForm);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState("");
  const actionLock = useRef(false);

  const loadClinics = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setClinics(await getAdminClinics());
      setHasLoaded(true);
      return true;
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Unable to load clinics."));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClinics();
  }, [loadClinics]);

  const resetForm = () => {
    setIsFormOpen(false);
    setEditingClinic(null);
    setForm(emptyClinicForm());
    setFormError("");
  };

  const startCreate = () => {
    setActionError("");
    setActionMessage("");
    setEditingClinic(null);
    setForm(emptyClinicForm());
    setFormError("");
    setIsFormOpen(true);
  };

  const startEdit = (clinic: AdminClinic) => {
    setActionError("");
    setActionMessage("");
    setEditingClinic(clinic);
    setForm(clinicFormFromRecord(clinic));
    setFormError("");
    setIsFormOpen(true);
  };

  const setField = (field: keyof Omit<ClinicForm, "openingHours">, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const setHours = (
    day: AdminClinicDay,
    part: "open" | "close",
    value: string,
  ) => {
    setForm((current) => {
      const currentDay = current.openingHours[day] ?? { open: "", close: "" };
      return {
        ...current,
        openingHours: {
          ...current.openingHours,
          [day]: { ...currentDay, [part]: value },
        },
      };
    });
  };

  const saveClinic = async () => {
    if (actionLock.current) return;
    const validation = validateClinicForm(form, editingClinic ?? undefined);
    if (validation.error || !validation.input) {
      setFormError(validation.error ?? "Enter valid clinic details.");
      return;
    }

    actionLock.current = true;
    setIsSaving(true);
    setFormError("");
    setActionError("");
    setActionMessage("");
    try {
      if (editingClinic) {
        await updateAdminClinic(editingClinic.id, validation.input);
      } else {
        await createAdminClinic(validation.input);
      }
      const actionLabel = editingClinic ? "Clinic updated." : "Clinic created.";
      resetForm();
      const refreshed = await loadClinics();
      setActionMessage(
        refreshed
          ? actionLabel
          : `${actionLabel} The clinic list could not be refreshed; please retry.`,
      );
    } catch (saveError) {
      const isConflict =
        axios.isAxiosError(saveError) && saveError.response?.status === 409;
      const message = getApiErrorMessage(saveError, "Unable to save the clinic.");
      if (isConflict) {
        const refreshed = await loadClinics();
        setActionError(
          refreshed
            ? message
            : `${message} The clinic list could not be refreshed; please retry.`,
        );
      } else {
        setActionError(message);
      }
    } finally {
      actionLock.current = false;
      setIsSaving(false);
    }
  };

  const deactivateClinic = async (clinic: AdminClinic) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setDeactivatingId(clinic.id);
    setActionError("");
    setActionMessage("");
    try {
      await deactivateAdminClinic(clinic.id);
      const refreshed = await loadClinics();
      setActionMessage(
        refreshed
          ? "Clinic deactivated."
          : "Clinic deactivated, but the list could not be refreshed. Please retry.",
      );
    } catch (deactivationError) {
      const isConflict =
        axios.isAxiosError(deactivationError) &&
        deactivationError.response?.status === 409;
      const message = getApiErrorMessage(
        deactivationError,
        "Unable to deactivate the clinic.",
      );
      if (isConflict) {
        const refreshed = await loadClinics();
        setActionError(
          refreshed
            ? message
            : `${message} The clinic list could not be refreshed; please retry.`,
        );
      } else {
        setActionError(message);
      }
    } finally {
      actionLock.current = false;
      setDeactivatingId("");
    }
  };

  const confirmDeactivation = (clinic: AdminClinic) => {
    Alert.alert(
      "Deactivate clinic?",
      `${clinic.name} will be hidden from active clinic lists. Existing history will be preserved.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: () => void deactivateClinic(clinic),
        },
      ],
    );
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading clinics..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadClinics()}
            testID="retry-admin-clinics"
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
        onRefresh={() => void loadClinics()}
      />
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Clinic management</Text>
      <Text style={styles.subtitle}>
        Manage clinic details, contact information and opening hours.
      </Text>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadClinics()}
            testID="retry-admin-clinics"
          />
        </View>
      ) : null}
      {actionError ? (
        <FeedbackMessage message={actionError} tone="error" />
      ) : null}
      {actionMessage ? (
        <FeedbackMessage message={actionMessage} tone="success" />
      ) : null}

      {!isFormOpen ? (
        <Pressable
          accessibilityRole="button"
          onPress={startCreate}
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.pressed,
          ]}
          testID="new-admin-clinic"
        >
          <Ionicons color={colors.white} name="add" size={20} />
          <Text style={styles.createButtonLabel}>Add clinic</Text>
        </Pressable>
      ) : (
        <View style={styles.formCard}>
          <View style={styles.formHeading}>
            <View style={styles.formIcon}>
              <Ionicons
                color={colors.primaryDark}
                name={editingClinic ? "create-outline" : "add"}
                size={21}
              />
            </View>
            <View style={styles.formHeadingCopy}>
              <Text style={styles.formTitle}>
                {editingClinic ? "Edit clinic" : "New clinic"}
              </Text>
              <Text style={styles.formSubtitle}>
                Required fields are marked with an asterisk.
              </Text>
            </View>
          </View>
          {editingClinic ? (
            <Text style={styles.editingNote}>
              The API does not support clearing saved optional fields or removing
              individual opening-hour days.
            </Text>
          ) : null}
          {formError ? (
            <FeedbackMessage message={formError} tone="error" />
          ) : null}

          <FormField
            label="Clinic name *"
            value={form.name}
            testID="clinic-name"
            onChangeText={(value) => setField("name", value)}
            maxLength={200}
          />
          <FormField
            label="Street address *"
            value={form.address}
            testID="clinic-address"
            onChangeText={(value) => setField("address", value)}
            maxLength={500}
          />
          <View style={styles.formRow}>
            <View style={styles.halfField}>
              <FormField
                label="City *"
                value={form.city}
                testID="clinic-city"
                onChangeText={(value) => setField("city", value)}
                maxLength={100}
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Postal code *"
                value={form.postalCode}
                testID="clinic-postal-code"
                onChangeText={(value) => setField("postalCode", value)}
                maxLength={20}
              />
            </View>
          </View>
          <FormField
            label="Contact phone (optional)"
            value={form.contactPhone}
            testID="clinic-contact-phone"
            onChangeText={(value) => setField("contactPhone", value)}
            keyboardType="phone-pad"
            maxLength={20}
          />
          <FormField
            label="Contact email (optional)"
            value={form.contactEmail}
            testID="clinic-contact-email"
            onChangeText={(value) => setField("contactEmail", value)}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={254}
          />
          <View style={styles.formRow}>
            <View style={styles.halfField}>
              <FormField
                label="Latitude (optional)"
                value={form.latitude}
                testID="clinic-latitude"
                onChangeText={(value) => setField("latitude", value)}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Longitude (optional)"
                value={form.longitude}
                testID="clinic-longitude"
                onChangeText={(value) => setField("longitude", value)}
                keyboardType="decimal-pad"
              />
            </View>
          </View>

          <Text style={styles.openingHoursTitle}>Opening hours (optional)</Text>
          <Text style={styles.openingHoursHint}>
            Add each day as 24-hour HH:mm times. Leave both fields blank for a
            closed day.
          </Text>
          {weekdays.map((weekday) => (
            <View key={weekday.key} style={styles.dayRow}>
              <Text style={styles.dayLabel}>{weekday.label}</Text>
              <TextInput
                accessibilityLabel={`${weekday.label} opening time`}
                editable={!isSaving}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                onChangeText={(value) =>
                  setHours(weekday.key, "open", value)
                }
                placeholder="09:00"
                placeholderTextColor={colors.muted}
                style={styles.timeInput}
                testID={`clinic-hours-${weekday.key}-open`}
                value={form.openingHours[weekday.key]?.open ?? ""}
              />
              <Text style={styles.timeSeparator}>to</Text>
              <TextInput
                accessibilityLabel={`${weekday.label} closing time`}
                editable={!isSaving}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                onChangeText={(value) =>
                  setHours(weekday.key, "close", value)
                }
                placeholder="17:00"
                placeholderTextColor={colors.muted}
                style={styles.timeInput}
                testID={`clinic-hours-${weekday.key}-close`}
                value={form.openingHours[weekday.key]?.close ?? ""}
              />
            </View>
          ))}
          <PrimaryButton
            disabled={isSaving}
            label={editingClinic ? "Save changes" : "Create clinic"}
            loading={isSaving}
            onPress={() => void saveClinic()}
            testID="save-admin-clinic"
          />
          <SecondaryButton
            disabled={isSaving}
            label="Cancel"
            onPress={resetForm}
            testID="cancel-admin-clinic"
          />
        </View>
      )}

      <View style={styles.listHeading}>
        <View>
          <Text style={styles.listTitle}>All clinics</Text>
          <Text style={styles.listSubtitle}>
            {clinics.length} {clinics.length === 1 ? "clinic" : "clinics"}
          </Text>
        </View>
        {isLoading ? (
          <ActivityIndicator
            accessibilityLabel="Refreshing clinics"
            color={colors.primary}
            size="small"
          />
        ) : null}
      </View>

      {clinics.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="business-outline"
              size={24}
            />
          </View>
          <Text style={styles.emptyTitle}>No clinics yet</Text>
          <Text style={styles.emptyCopy}>
            Add a clinic to make it available across CareConnect.
          </Text>
        </View>
      ) : (
        clinics.map((clinic) => (
          <ClinicCard
            clinic={clinic}
            isDeactivating={deactivatingId === clinic.id}
            isDisabled={actionLock.current}
            key={clinic.id}
            onDeactivate={() => confirmDeactivation(clinic)}
            onEdit={() => startEdit(clinic)}
          />
        ))
      )}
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
        testID="admin-clinics-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>ADMIN PORTAL</Text>
        <Text style={styles.headerTitle}>Clinics</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh clinics"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-admin-clinics"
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

function FormField({
  label,
  value,
  testID,
  onChangeText,
  maxLength,
  keyboardType = "default",
  autoCapitalize = "sentences",
}: {
  label: string;
  value: string;
  testID: string;
  onChangeText: (value: string) => void;
  maxLength?: number;
  keyboardType?: "default" | "phone-pad" | "email-address" | "decimal-pad";
  autoCapitalize?: "none" | "sentences";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        maxLength={maxLength}
        onChangeText={onChangeText}
        placeholder={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
        testID={testID}
        value={value}
      />
    </View>
  );
}

function ClinicCard({
  clinic,
  isDisabled,
  isDeactivating,
  onEdit,
  onDeactivate,
}: {
  clinic: AdminClinic;
  isDisabled: boolean;
  isDeactivating: boolean;
  onEdit: () => void;
  onDeactivate: () => void;
}) {
  const hours = weekdays
    .filter((weekday) => clinic.openingHours?.[weekday.key])
    .map((weekday) => {
      const dayHours = clinic.openingHours?.[weekday.key];
      return `${weekday.label.slice(0, 3)} ${dayHours?.open}-${dayHours?.close}`;
    })
    .join(" · ");

  return (
    <View style={styles.clinicCard} testID={`admin-clinic-${clinic.id}`}>
      <View style={styles.cardHeading}>
        <View style={styles.clinicIcon}>
          <Ionicons
            color={colors.primaryDark}
            name="business-outline"
            size={21}
          />
        </View>
        <View style={styles.cardHeadingCopy}>
          <Text style={styles.cardTitle}>{clinic.name}</Text>
          <Text style={styles.cardSubtitle}>
            {clinic.city} · {clinic.postalCode}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            clinic.active ? styles.activeBadge : styles.inactiveBadge,
          ]}
        >
          <Text
            style={[
              styles.statusLabel,
              clinic.active ? styles.activeLabel : styles.inactiveLabel,
            ]}
          >
            {clinic.active ? "Active" : "Inactive"}
          </Text>
        </View>
      </View>
      <Text style={styles.address}>{clinic.address}</Text>
      {clinic.contactPhone ? (
        <Detail label="Phone" value={clinic.contactPhone} />
      ) : null}
      {clinic.contactEmail ? (
        <Detail label="Email" value={clinic.contactEmail} />
      ) : null}
      {clinic.latitude !== undefined || clinic.longitude !== undefined ? (
        <Detail
          label="Coordinates"
          value={`Latitude ${clinic.latitude ?? "not provided"} · Longitude ${
            clinic.longitude ?? "not provided"
          }`}
        />
      ) : null}
      {hours ? <Detail label="Opening hours" value={hours} /> : null}
      <View style={styles.cardActions}>
        <Pressable
          accessibilityLabel={`Edit ${clinic.name}`}
          accessibilityRole="button"
          disabled={isDisabled}
          onPress={onEdit}
          style={[styles.editButton, isDisabled && styles.disabled]}
          testID={`edit-admin-clinic-${clinic.id}`}
        >
          <Ionicons color={colors.primaryDark} name="create-outline" size={16} />
          <Text style={styles.editLabel}>Edit</Text>
        </Pressable>
        {clinic.active ? (
          <Pressable
            accessibilityLabel={`Deactivate ${clinic.name}`}
            accessibilityRole="button"
            disabled={isDisabled}
            onPress={onDeactivate}
            style={[styles.deactivateButton, isDisabled && styles.disabled]}
            testID={`deactivate-admin-clinic-${clinic.id}`}
          >
            {isDeactivating ? (
              <ActivityIndicator color={colors.error} size="small" />
            ) : (
              <>
                <Ionicons
                  color={colors.error}
                  name="remove-circle-outline"
                  size={16}
                />
                <Text style={styles.deactivateLabel}>Deactivate</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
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
  headerTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
  },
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
  inlineNotice: { marginTop: spacing.md },
  createButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flexDirection: "row",
    marginTop: spacing.lg,
    minHeight: 46,
    paddingHorizontal: spacing.lg,
  },
  createButtonLabel: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  formHeading: { alignItems: "center", flexDirection: "row" },
  formIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  formHeadingCopy: { flex: 1, marginLeft: spacing.md },
  formTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  formSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  editingNote: {
    color: colors.inkSoft,
    fontSize: 10,
    lineHeight: 16,
    marginTop: spacing.md,
  },
  field: { flex: 1, marginTop: spacing.md },
  fieldLabel: { color: colors.inkSoft, fontSize: 11, fontWeight: "600" },
  input: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 12,
    minHeight: 46,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  formRow: { flexDirection: "row", gap: spacing.sm },
  halfField: { flex: 1 },
  openingHoursTitle: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
    marginTop: spacing.lg,
  },
  openingHoursHint: {
    color: colors.inkSoft,
    fontSize: 10,
    lineHeight: 15,
    marginTop: spacing.xs,
  },
  dayRow: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: spacing.sm,
  },
  dayLabel: { color: colors.inkSoft, fontSize: 10, width: 54 },
  timeInput: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    flex: 1,
    fontSize: 11,
    height: 42,
    paddingHorizontal: spacing.sm,
    textAlign: "center",
  },
  timeSeparator: {
    color: colors.muted,
    fontSize: 9,
    marginHorizontal: spacing.xs,
  },
  listHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
    marginTop: spacing.xl,
  },
  listTitle: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  listSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 2 },
  clinicCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  clinicIcon: {
    alignItems: "center",
    backgroundColor: "#E9F4F8",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  cardSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  address: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.md,
  },
  statusBadge: {
    borderRadius: radii.pill,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  activeBadge: { backgroundColor: colors.successSoft },
  inactiveBadge: { backgroundColor: colors.errorSoft },
  statusLabel: { fontSize: 9, fontWeight: "700" },
  activeLabel: { color: colors.success },
  inactiveLabel: { color: colors.error },
  detail: { marginTop: spacing.sm },
  detailLabel: { color: colors.muted, fontSize: 9, fontWeight: "600" },
  detailValue: { color: colors.inkSoft, fontSize: 10, marginTop: 2 },
  cardActions: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  editButton: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.button,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    minHeight: 42,
  },
  editLabel: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  deactivateButton: {
    alignItems: "center",
    borderColor: colors.error,
    borderRadius: radii.button,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    minHeight: 42,
  },
  deactivateLabel: {
    color: colors.error,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  disabled: { opacity: 0.55 },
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
