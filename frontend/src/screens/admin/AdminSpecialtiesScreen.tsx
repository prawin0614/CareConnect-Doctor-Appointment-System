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
  createAdminSpecialty,
  deactivateAdminSpecialty,
  getAdminSpecialties,
  updateAdminSpecialty,
} from "../../services/adminService";
import type { AdminSpecialty } from "../../types/admin";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminSpecialties">;

export function AdminSpecialtiesScreen({ navigation }: Props) {
  const [specialties, setSpecialties] = useState<AdminSpecialty[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSpecialty, setEditingSpecialty] =
    useState<AdminSpecialty | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState("");
  const actionLock = useRef(false);

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setSpecialties(await getAdminSpecialties());
      setHasLoaded(true);
      return true;
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load specialties."),
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecialties();
  }, [loadSpecialties]);

  const resetForm = () => {
    setIsFormOpen(false);
    setEditingSpecialty(null);
    setName("");
    setDescription("");
    setFormError("");
  };

  const startCreate = () => {
    setActionError("");
    setActionMessage("");
    setEditingSpecialty(null);
    setName("");
    setDescription("");
    setFormError("");
    setIsFormOpen(true);
  };

  const startEdit = (specialty: AdminSpecialty) => {
    setActionError("");
    setActionMessage("");
    setEditingSpecialty(specialty);
    setName(specialty.name);
    setDescription(specialty.description ?? "");
    setFormError("");
    setIsFormOpen(true);
  };

  const saveSpecialty = async () => {
    if (actionLock.current) return;
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName) {
      setFormError("Name is required.");
      return;
    }
    if (trimmedName.length < 2) {
      setFormError("Name must be at least 2 characters long.");
      return;
    }
    if (trimmedName.length > 100) {
      setFormError("Name must not exceed 100 characters.");
      return;
    }
    if (trimmedDescription.length > 1000) {
      setFormError("Description must not exceed 1000 characters.");
      return;
    }

    actionLock.current = true;
    setIsSaving(true);
    setFormError("");
    setActionError("");
    setActionMessage("");
    try {
      if (editingSpecialty) {
        await updateAdminSpecialty(editingSpecialty.id, {
          name: trimmedName,
          description: trimmedDescription,
        });
      } else {
        await createAdminSpecialty({
          name: trimmedName,
          ...(trimmedDescription ? { description: trimmedDescription } : {}),
        });
      }
      resetForm();
      const refreshed = await loadSpecialties();
      setActionMessage(
        refreshed
          ? editingSpecialty
            ? "Specialty updated."
            : "Specialty created."
          : "Specialty saved, but the list could not be refreshed. Please retry.",
      );
    } catch (saveError) {
      const isConflict =
        axios.isAxiosError(saveError) && saveError.response?.status === 409;
      const message = getApiErrorMessage(
        saveError,
        "Unable to save the specialty.",
      );
      if (isConflict) {
        const refreshed = await loadSpecialties();
        setActionError(
          refreshed
            ? message
            : `${message} The list could not be refreshed; please retry.`,
        );
      } else {
        setActionError(message);
      }
    } finally {
      actionLock.current = false;
      setIsSaving(false);
    }
  };

  const deactivateSpecialty = async (specialty: AdminSpecialty) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setDeactivatingId(specialty.id);
    setActionError("");
    setActionMessage("");
    try {
      await deactivateAdminSpecialty(specialty.id);
      const refreshed = await loadSpecialties();
      setActionMessage(
        refreshed
          ? "Specialty deactivated."
          : "Specialty deactivated, but the list could not be refreshed. Please retry.",
      );
    } catch (deactivationError) {
      const isConflict =
        axios.isAxiosError(deactivationError) &&
        deactivationError.response?.status === 409;
      const message = getApiErrorMessage(
        deactivationError,
        "Unable to deactivate the specialty.",
      );
      if (isConflict) {
        const refreshed = await loadSpecialties();
        setActionError(
          refreshed
            ? message
            : `${message} The list could not be refreshed; please retry.`,
        );
      } else {
        setActionError(message);
      }
    } finally {
      actionLock.current = false;
      setDeactivatingId("");
    }
  };

  const confirmDeactivation = (specialty: AdminSpecialty) => {
    Alert.alert(
      "Deactivate specialty?",
      `${specialty.name} will no longer appear in active specialty lists. This action cannot be undone here.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: () => void deactivateSpecialty(specialty),
        },
      ],
    );
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading specialties..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadSpecialties()}
            testID="retry-admin-specialties"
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
        onRefresh={() => void loadSpecialties()}
      />
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Specialty management</Text>
      <Text style={styles.subtitle}>
        Create and maintain the specialties available across CareConnect.
      </Text>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadSpecialties()}
            testID="retry-admin-specialties"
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
          disabled={actionLock.current}
          onPress={startCreate}
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.pressed,
          ]}
          testID="new-admin-specialty"
        >
          <Ionicons color={colors.white} name="add" size={20} />
          <Text style={styles.createButtonLabel}>Add specialty</Text>
        </Pressable>
      ) : (
        <View style={styles.formCard}>
          <View style={styles.formHeading}>
            <View style={styles.formIcon}>
              <Ionicons
                color={colors.primaryDark}
                name={editingSpecialty ? "create-outline" : "add"}
                size={21}
              />
            </View>
            <View style={styles.formHeadingCopy}>
              <Text style={styles.formTitle}>
                {editingSpecialty ? "Edit specialty" : "New specialty"}
              </Text>
              <Text style={styles.formSubtitle}>
                Name is required; description is optional.
              </Text>
            </View>
          </View>
          {formError ? (
            <FeedbackMessage message={formError} tone="error" />
          ) : null}
          <Text style={styles.fieldLabel}>Specialty name</Text>
          <TextInput
            accessibilityLabel="Specialty name"
            editable={!isSaving}
            maxLength={100}
            onChangeText={setName}
            placeholder="For example, Cardiology"
            placeholderTextColor={colors.muted}
            style={styles.input}
            testID="admin-specialty-name"
            value={name}
          />
          <Text style={styles.fieldLabel}>Description (optional)</Text>
          <TextInput
            accessibilityLabel="Specialty description"
            editable={!isSaving}
            maxLength={1000}
            multiline
            onChangeText={setDescription}
            placeholder="Describe this area of care"
            placeholderTextColor={colors.muted}
            style={[styles.input, styles.descriptionInput]}
            testID="admin-specialty-description"
            textAlignVertical="top"
            value={description}
          />
          <Text style={styles.characterCount}>
            {description.length}/1000
          </Text>
          <PrimaryButton
            disabled={isSaving}
            label={editingSpecialty ? "Save changes" : "Create specialty"}
            loading={isSaving}
            onPress={() => void saveSpecialty()}
            testID="save-admin-specialty"
          />
          <SecondaryButton
            disabled={isSaving}
            label="Cancel"
            onPress={resetForm}
            testID="cancel-admin-specialty"
          />
        </View>
      )}

      <View style={styles.listHeading}>
        <View>
          <Text style={styles.listTitle}>All specialties</Text>
          <Text style={styles.listSubtitle}>
            {specialties.length}{" "}
            {specialties.length === 1 ? "specialty" : "specialties"}
          </Text>
        </View>
        {isLoading ? (
          <ActivityIndicator
            accessibilityLabel="Refreshing specialties"
            color={colors.primary}
            size="small"
          />
        ) : null}
      </View>

      {specialties.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="medical-outline"
              size={24}
            />
          </View>
          <Text style={styles.emptyTitle}>No specialties yet</Text>
          <Text style={styles.emptyCopy}>
            Add the first specialty to make it available across the platform.
          </Text>
        </View>
      ) : (
        specialties.map((specialty) => (
          <SpecialtyCard
            key={specialty.id}
            isDeactivating={deactivatingId === specialty.id}
            isDisabled={actionLock.current}
            onDeactivate={() => confirmDeactivation(specialty)}
            onEdit={() => startEdit(specialty)}
            specialty={specialty}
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
        testID="admin-specialties-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>ADMIN PORTAL</Text>
        <Text style={styles.headerTitle}>Specialties</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh specialties"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-admin-specialties"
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

function SpecialtyCard({
  specialty,
  isDisabled,
  isDeactivating,
  onEdit,
  onDeactivate,
}: {
  specialty: AdminSpecialty;
  isDisabled: boolean;
  isDeactivating: boolean;
  onEdit: () => void;
  onDeactivate: () => void;
}) {
  return (
    <View
      style={styles.specialtyCard}
      testID={`admin-specialty-${specialty.id}`}
    >
      <View style={styles.cardHeading}>
        <View style={styles.specialtyIcon}>
          <Ionicons
            color={colors.primaryDark}
            name="medical-outline"
            size={21}
          />
        </View>
        <View style={styles.cardHeadingCopy}>
          <Text style={styles.cardTitle}>{specialty.name}</Text>
          <Text style={styles.cardSubtitle}>
            {specialty.description || "No description"}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            specialty.active ? styles.activeBadge : styles.inactiveBadge,
          ]}
        >
          <Text
            style={[
              styles.statusLabel,
              specialty.active ? styles.activeLabel : styles.inactiveLabel,
            ]}
          >
            {specialty.active ? "Active" : "Inactive"}
          </Text>
        </View>
      </View>
      <View style={styles.cardActions}>
        <Pressable
          accessibilityLabel={`Edit ${specialty.name}`}
          accessibilityRole="button"
          disabled={isDisabled}
          onPress={onEdit}
          style={[styles.editButton, isDisabled && styles.disabled]}
          testID={`edit-admin-specialty-${specialty.id}`}
        >
          <Ionicons color={colors.primaryDark} name="create-outline" size={16} />
          <Text style={styles.editLabel}>Edit</Text>
        </Pressable>
        {specialty.active ? (
          <Pressable
            accessibilityLabel={`Deactivate ${specialty.name}`}
            accessibilityRole="button"
            disabled={isDisabled}
            onPress={onDeactivate}
            style={[styles.deactivateButton, isDisabled && styles.disabled]}
            testID={`deactivate-admin-specialty-${specialty.id}`}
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
  fieldLabel: {
    color: colors.inkSoft,
    fontSize: 11,
    fontWeight: "600",
    marginTop: spacing.md,
  },
  input: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 13,
    minHeight: 48,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  descriptionInput: { minHeight: 96 },
  characterCount: {
    color: colors.muted,
    fontSize: 9,
    marginTop: spacing.xs,
    textAlign: "right",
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
  specialtyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  specialtyIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  cardSubtitle: {
    color: colors.inkSoft,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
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
