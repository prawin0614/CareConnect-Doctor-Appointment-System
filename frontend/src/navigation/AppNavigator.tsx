import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { colors } from "../constants/theme";
import { LoadingIndicator } from "../components/LoadingIndicator";
import { useSession } from "../services/SessionContext";
import type { RootStackParamList } from "./navigationTypes";
import { LoginScreen } from "../screens/auth/LoginScreen";
import { RegistrationScreen } from "../screens/auth/RegistrationScreen";
import { DashboardScreen } from "../screens/dashboards/DashboardScreen";
import { SessionRecoveryScreen } from "../screens/auth/SessionRecoveryScreen";
import { PatientHomeScreen } from "../screens/patient/PatientHomeScreen";
import { PatientProfileScreen } from "../screens/patient/PatientProfileScreen";
import { PatientSpecialtiesScreen } from "../screens/patient/PatientSpecialtiesScreen";
import { PatientClinicsScreen } from "../screens/patient/PatientClinicsScreen";
import { PatientDoctorSearchScreen } from "../screens/patient/PatientDoctorSearchScreen";
import { PatientDoctorDetailsScreen } from "../screens/patient/PatientDoctorDetailsScreen";
import { PatientAppointmentsScreen } from "../screens/patient/PatientAppointmentsScreen";
import { PatientNotificationsScreen } from "../screens/patient/PatientNotificationsScreen";
import { PatientReviewsScreen } from "../screens/patient/PatientReviewsScreen";
import { PatientAppointmentBookingScreen } from "../screens/patient/PatientAppointmentBookingScreen";
import { PatientAppointmentConfirmationScreen } from "../screens/patient/PatientAppointmentConfirmationScreen";
import { DoctorProfileScreen } from "../screens/doctor/DoctorProfileScreen";
import { DoctorVerificationScreen } from "../screens/doctor/DoctorVerificationScreen";
import { DoctorAvailabilityScreen } from "../screens/doctor/DoctorAvailabilityScreen";
import { DoctorAppointmentsScreen } from "../screens/doctor/DoctorAppointmentsScreen";
import { AdminDashboardScreen } from "../screens/admin/AdminDashboardScreen";
import { AdminClinicsScreen } from "../screens/admin/AdminClinicsScreen";
import { AdminDoctorsScreen } from "../screens/admin/AdminDoctorsScreen";
import { AdminPatientsScreen } from "../screens/admin/AdminPatientsScreen";
import { AdminPatientDetailsScreen } from "../screens/admin/AdminPatientDetailsScreen";
import { AdminSpecialtiesScreen } from "../screens/admin/AdminSpecialtiesScreen";
import { AdminDoctorApplicationsScreen } from "../screens/admin/AdminDoctorApplicationsScreen";
import { AdminDoctorReviewScreen } from "../screens/admin/AdminDoctorReviewScreen";
import { AdminReviewsScreen } from "../screens/admin/AdminReviewsScreen";
import { dashboardForRole } from "./roleDestination";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  const { user, isRestoring, restorationError } = useSession();
  if (isRestoring) return <LoadingIndicator />;
  if (restorationError && !user) return <SessionRecoveryScreen />;

  const dashboard =
    user && (user.role === "patient" || user.role === "doctor" || user.role === "admin")
      ? dashboardForRole(user.role)
      : null;

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
          animation: "fade",
        }}
      >
        {dashboard ? (
          dashboard === "PatientDashboard" ? (
            <>
              <Stack.Screen name="PatientDashboard" component={PatientHomeScreen} />
              <Stack.Screen name="PatientProfile" component={PatientProfileScreen} />
              <Stack.Screen
                name="PatientSpecialties"
                component={PatientSpecialtiesScreen}
              />
              <Stack.Screen name="PatientClinics" component={PatientClinicsScreen} />
              <Stack.Screen
                name="PatientDoctorSearch"
                component={PatientDoctorSearchScreen}
              />
              <Stack.Screen
                name="PatientDoctorDetails"
                component={PatientDoctorDetailsScreen}
              />
              <Stack.Screen
                name="PatientAppointments"
                component={PatientAppointmentsScreen}
              />
              <Stack.Screen
                name="PatientNotifications"
                component={PatientNotificationsScreen}
              />
              <Stack.Screen
                name="PatientReviews"
                component={PatientReviewsScreen}
              />
              <Stack.Screen
                name="PatientAppointmentBooking"
                component={PatientAppointmentBookingScreen}
              />
              <Stack.Screen
                name="PatientAppointmentConfirmation"
                component={PatientAppointmentConfirmationScreen}
              />
            </>
          ) : (
            dashboard === "DoctorDashboard" ? (
              <>
                <Stack.Screen name="DoctorDashboard" component={DashboardScreen} />
                <Stack.Screen name="DoctorProfile" component={DoctorProfileScreen} />
                <Stack.Screen
                  name="DoctorVerification"
                  component={DoctorVerificationScreen}
                />
                <Stack.Screen
                  name="DoctorAvailability"
                  component={DoctorAvailabilityScreen}
                />
                <Stack.Screen
                  name="DoctorAppointments"
                  component={DoctorAppointmentsScreen}
                />
              </>
            ) : dashboard === "AdminDashboard" ? (
              <>
                <Stack.Screen
                  name="AdminDashboard"
                  component={AdminDashboardScreen}
                />
                <Stack.Screen
                  name="AdminClinics"
                  component={AdminClinicsScreen}
                />
                <Stack.Screen
                  name="AdminDoctors"
                  component={AdminDoctorsScreen}
                />
                <Stack.Screen
                  name="AdminPatients"
                  component={AdminPatientsScreen}
                />
                <Stack.Screen
                  name="AdminPatientDetails"
                  component={AdminPatientDetailsScreen}
                />
                <Stack.Screen
                  name="AdminSpecialties"
                  component={AdminSpecialtiesScreen}
                />
                <Stack.Screen
                  name="AdminDoctorApplications"
                  component={AdminDoctorApplicationsScreen}
                />
                <Stack.Screen
                  name="AdminDoctorReview"
                  component={AdminDoctorReviewScreen}
                />
                <Stack.Screen
                  name="AdminReviews"
                  component={AdminReviewsScreen}
                />
              </>
            ) : (
              <Stack.Screen name={dashboard} component={DashboardScreen} />
            )
          )
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegistrationScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
