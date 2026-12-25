import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "@/auth/ProtectedRoute";
import { RoleRoute } from "@/auth/RoleRoute";
import { useInitAuth } from "@/auth/useInitAuth";
import ProtectedLayout from "@/components/ProtectedLayout";
import { useAppSelector } from "@/store";
import { roleHome } from "@/api/auth";

import LoginPage from "@/pages/auth/LoginPage";
import RegisterPatientPage from "@/pages/auth/RegisterPatientPage";
import RegisterProfessionalPage from "@/pages/auth/RegisterProfessionalPage";
import VerifyEmailPage from "@/pages/auth/VerifyEmailPage";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/auth/ResetPasswordPage";
import ForbiddenPage from "@/pages/errors/ForbiddenPage";
import NotFoundPage from "@/pages/errors/NotFoundPage";

const PatientDashboard = lazy(() => import("@/pages/patient/PatientDashboard"));
const PatientPhysiotherapistsPage = lazy(
  () => import("@/pages/patient/PatientPhysiotherapistsPage")
);
const PatientProgressPage = lazy(() => import("@/pages/patient/PatientProgressPage"));
const PatientAboutUsPage = lazy(() => import("@/pages/patient/PatientAboutUsPage"));
const PhysioDashboard = lazy(() => import("@/pages/physio/PhysioDashboard"));
const PhysioRequestsPage = lazy(() => import("@/pages/physio/PhysioRequestsPage"));
const PhysioPatientsPage = lazy(() => import("@/pages/physio/PhysioPatientsPage"));
const PhysioProgressPage = lazy(() => import("@/pages/physio/PhysioProgressPage"));
const DoctorDashboard = lazy(() => import("@/pages/doctor/DoctorDashboard"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const ProfilePage = lazy(() => import("@/pages/common/ProfilePage"));

const AdminPatientsList = lazy(() =>
  import("@/pages/admin/UserLists").then((m) => ({ default: m.AdminPatientsList }))
);
const AdminPhysiosList = lazy(() =>
  import("@/pages/admin/UserLists").then((m) => ({ default: m.AdminPhysiosList }))
);
const AdminDoctorsList = lazy(() =>
  import("@/pages/admin/UserLists").then((m) => ({ default: m.AdminDoctorsList }))
);
const AdminPatientDetail = lazy(() => import("@/pages/admin/PatientDetail"));
const AdminPhysioDetail = lazy(() => import("@/pages/admin/PhysioDetail"));
const AdminDoctorDetail = lazy(() => import("@/pages/admin/DoctorDetail"));

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-8 text-sm text-gray-500">
      Loading...
    </div>
  );
}

function RootRedirect() {
  const { user, status } = useAppSelector((s) => s.auth);
  if (status === "initializing") return null;
  if (status === "authenticated" && user) return <Navigate to={roleHome(user.role)} replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  useInitAuth();

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register/patient" element={<RegisterPatientPage />} />
        <Route path="/register/professional" element={<RegisterProfessionalPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/403" element={<ForbiddenPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<ProtectedLayout />}>
            <Route path="/profile" element={<ProfilePage />} />

            <Route element={<RoleRoute roles={["PATIENT"]} />}>
              <Route path="/patient" element={<PatientDashboard />} />
              <Route path="/patient/physiotherapists" element={<PatientPhysiotherapistsPage />} />
              <Route path="/patient/progress" element={<PatientProgressPage />} />
              <Route path="/patient/about" element={<PatientAboutUsPage />} />
            </Route>

            <Route element={<RoleRoute roles={["PHYSIOTHERAPIST"]} />}>
              <Route path="/physio" element={<PhysioDashboard />} />
              <Route path="/physio/requests" element={<PhysioRequestsPage />} />
              <Route path="/physio/patients" element={<PhysioPatientsPage />} />
              <Route path="/physio/progress" element={<PhysioProgressPage />} />
            </Route>

            <Route element={<RoleRoute roles={["ORTHOPEDIC_DOCTOR"]} />}>
              <Route path="/doctor" element={<DoctorDashboard />} />
            </Route>

            <Route element={<RoleRoute roles={["ADMIN"]} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/patients" element={<AdminPatientsList />} />
              <Route path="/admin/patients/:id" element={<AdminPatientDetail />} />
              <Route path="/admin/physios" element={<AdminPhysiosList />} />
              <Route path="/admin/physios/:id" element={<AdminPhysioDetail />} />
              <Route path="/admin/doctors" element={<AdminDoctorsList />} />
              <Route path="/admin/doctors/:id" element={<AdminDoctorDetail />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
