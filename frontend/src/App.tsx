// import { Routes, Route, Navigate } from "react-router-dom";
// import { ProtectedRoute } from "@/auth/ProtectedRoute";
// import { RoleRoute } from "@/auth/RoleRoute";
// import { useInitAuth } from "@/auth/useInitAuth";
// import LoginPage from "@/pages/auth/LoginPage";
// import RegisterPatientPage from "@/pages/auth/RegisterPatientPage";
// import RegisterProfessionalPage from "@/pages/auth/RegisterProfessionalPage";
// import PatientDashboard from "@/pages/patient/PatientDashboard";
// import PhysioDashboard from "@/pages/physio/PhysioDashboard";
// import DoctorDashboard from "@/pages/doctor/DoctorDashboard";
// import AdminDashboard from "@/pages/admin/AdminDashboard";


// // Placeholder pages — replace with real dashboards next
// // const Login = () => <h1 className="p-8">Login</h1>;
// // const Register = () => <h1 className="p-8">Register</h1>;
// // const PatientDash = () => <h1 className="p-8">Patient Dashboard</h1>;

// // const PhysioDash = () => <h1 className="p-8">Physio Dashboard</h1>;
// // const DoctorDash = () => <h1 className="p-8">Doctor Dashboard</h1>;
// // const AdminDash = () => <h1 className="p-8">Admin Dashboard</h1>;

// const Forbidden = () => <h1 className="p-8">403 — Forbidden</h1>;



// export default function App() {
//   useInitAuth();

//   return (
//     <Routes>
//       {/* Public Auth Routes */}
//       <Route path="/login" element={<LoginPage />} />
//       <Route path="/register/patient" element={<RegisterPatientPage />} />
//       <Route
//         path="/register/professional"
//         element={<RegisterProfessionalPage />}
//       />

//       <Route path="/403" element={<Forbidden />} />

//       {/* Protected Routes */}
//       <Route element={<ProtectedRoute />}>
//         {/* <Route element={<RoleRoute roles={["PATIENT"]} />}>
//           <Route path="/patient" element={<PatientDash />} />
//         </Route> */}

//         <Route element={<RoleRoute roles={["PATIENT"]} />}>
//           <Route path="/patient" element={<PatientDashboard />} />
//         </Route>

//         {/* <Route element={<RoleRoute roles={["PHYSIOTHERAPIST"]} />}>
//           <Route path="/physio" element={<PhysioDash />} />
//         </Route>
//         <Route element={<RoleRoute roles={["ORTHOPEDIC_DOCTOR"]} />}>
//           <Route path="/doctor" element={<DoctorDash />} />
//         </Route>
//         <Route element={<RoleRoute roles={["ADMIN"]} />}>
//           <Route path="/admin" element={<AdminDash />} />
//         </Route> */}

//         <Route element={<RoleRoute roles={["PHYSIOTHERAPIST"]} />}>
//           <Route path="/physio" element={<PhysioDashboard />} />
//         </Route>
//         <Route element={<RoleRoute roles={["ORTHOPEDIC_DOCTOR"]} />}>
//           <Route path="/doctor" element={<DoctorDashboard />} />
//         </Route>
//         <Route element={<RoleRoute roles={["ADMIN"]} />}>
//           <Route path="/admin" element={<AdminDashboard />} />
//         </Route>
//       </Route>

//       <Route path="*" element={<Navigate to="/login" replace />} />
//     </Routes>
//   );
// }









// import { Routes, Route, Navigate } from "react-router-dom";
// import { ProtectedRoute } from "@/auth/ProtectedRoute";
// import { RoleRoute } from "@/auth/RoleRoute";
// import { useInitAuth } from "@/auth/useInitAuth";
// import ProtectedLayout from "@/components/ProtectedLayout";
// import { useAppSelector } from "@/store";
// import { roleHome } from "@/api/auth";
// import LoginPage from "@/pages/auth/LoginPage";
// import RegisterPatientPage from "@/pages/auth/RegisterPatientPage";
// import RegisterProfessionalPage from "@/pages/auth/RegisterProfessionalPage";
// import PatientDashboard from "@/pages/patient/PatientDashboard";
// import PhysioDashboard from "@/pages/physio/PhysioDashboard";
// import DoctorDashboard from "@/pages/doctor/DoctorDashboard";
// import AdminDashboard from "@/pages/admin/AdminDashboard";
// import ForbiddenPage from "@/pages/errors/ForbiddenPage";
// import NotFoundPage from "@/pages/errors/NotFoundPage";

// function RootRedirect() {
//   const { user, status } = useAppSelector((s) => s.auth);
//   if (status === "initializing") return null;
//   if (status === "authenticated" && user) return <Navigate to={roleHome(user.role)} replace />;
//   return <Navigate to="/login" replace />;
// }

// export default function App() {
//   useInitAuth();

//   return (
//     <Routes>
//       <Route path="/" element={<RootRedirect />} />
//       <Route path="/login" element={<LoginPage />} />
//       <Route path="/register/patient" element={<RegisterPatientPage />} />
//       <Route path="/register/professional" element={<RegisterProfessionalPage />} />
//       <Route path="/403" element={<ForbiddenPage />} />

//       <Route element={<ProtectedRoute />}>
//         <Route element={<ProtectedLayout />}>
//           <Route element={<RoleRoute roles={["PATIENT"]} />}>
//             <Route path="/patient" element={<PatientDashboard />} />
//           </Route>
//           <Route element={<RoleRoute roles={["PHYSIOTHERAPIST"]} />}>
//             <Route path="/physio" element={<PhysioDashboard />} />
//           </Route>
//           <Route element={<RoleRoute roles={["ORTHOPEDIC_DOCTOR"]} />}>
//             <Route path="/doctor" element={<DoctorDashboard />} />
//           </Route>
//           <Route element={<RoleRoute roles={["ADMIN"]} />}>
//             <Route path="/admin" element={<AdminDashboard />} />
//           </Route>
//         </Route>
//       </Route>

//       <Route path="*" element={<NotFoundPage />} />
//     </Routes>
//   );
// }









// import { Routes, Route, Navigate } from "react-router-dom";
// import { ProtectedRoute } from "@/auth/ProtectedRoute";
// import { RoleRoute } from "@/auth/RoleRoute";
// import { useInitAuth } from "@/auth/useInitAuth";
// import ProtectedLayout from "@/components/ProtectedLayout";
// import { useAppSelector } from "@/store";
// import { roleHome } from "@/api/auth";

// import LoginPage from "@/pages/auth/LoginPage";
// import RegisterPatientPage from "@/pages/auth/RegisterPatientPage";
// import RegisterProfessionalPage from "@/pages/auth/RegisterProfessionalPage";
// import PatientDashboard from "@/pages/patient/PatientDashboard";
// import PhysioDashboard from "@/pages/physio/PhysioDashboard";
// import DoctorDashboard from "@/pages/doctor/DoctorDashboard";
// import AdminDashboard from "@/pages/admin/AdminDashboard";
// import ForbiddenPage from "@/pages/errors/ForbiddenPage";
// import NotFoundPage from "@/pages/errors/NotFoundPage";

// function RootRedirect() {
//   const { user, status } = useAppSelector((s) => s.auth);
//   if (status === "initializing") return null;
//   if (status === "authenticated" && user) return <Navigate to={roleHome(user.role)} replace />;
//   return <Navigate to="/login" replace />;
// }

// export default function App() {
//   useInitAuth();

//   return (
//     <Routes>
//       <Route path="/" element={<RootRedirect />} />
//       <Route path="/login" element={<LoginPage />} />
//       <Route path="/register/patient" element={<RegisterPatientPage />} />
//       <Route path="/register/professional" element={<RegisterProfessionalPage />} />
//       <Route path="/403" element={<ForbiddenPage />} />

//       <Route element={<ProtectedRoute />}>
//         <Route element={<ProtectedLayout />}>
//           <Route element={<RoleRoute roles={["PATIENT"]} />}>
//             <Route path="/patient" element={<PatientDashboard />} />
//           </Route>
//           <Route element={<RoleRoute roles={["PHYSIOTHERAPIST"]} />}>
//             <Route path="/physio" element={<PhysioDashboard />} />
//           </Route>
//           <Route element={<RoleRoute roles={["ORTHOPEDIC_DOCTOR"]} />}>
//             <Route path="/doctor" element={<DoctorDashboard />} />
//           </Route>
//           <Route element={<RoleRoute roles={["ADMIN"]} />}>
//             <Route path="/admin" element={<AdminDashboard />} />
//           </Route>
//         </Route>
//       </Route>

//       <Route path="*" element={<NotFoundPage />} />
//     </Routes>
//   );
// }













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
import PatientDashboard from "@/pages/patient/PatientDashboard";
import PhysioDashboard from "@/pages/physio/PhysioDashboard";
import DoctorDashboard from "@/pages/doctor/DoctorDashboard";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import ForbiddenPage from "@/pages/errors/ForbiddenPage";
import NotFoundPage from "@/pages/errors/NotFoundPage";

import { AdminPatientsList, AdminPhysiosList, AdminDoctorsList } from "@/pages/admin/UserLists";
import AdminPatientDetail from "@/pages/admin/PatientDetail";
import AdminPhysioDetail from "@/pages/admin/PhysioDetail";
import AdminDoctorDetail from "@/pages/admin/DoctorDetail";


function RootRedirect() {
  const { user, status } = useAppSelector((s) => s.auth);
  if (status === "initializing") return null;
  if (status === "authenticated" && user) return <Navigate to={roleHome(user.role)} replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  useInitAuth();

  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register/patient" element={<RegisterPatientPage />} />
      <Route path="/register/professional" element={<RegisterProfessionalPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<ProtectedLayout />}>
        
          <Route element={<RoleRoute roles={["PATIENT"]} />}>
            <Route path="/patient" element={<PatientDashboard />} />
          </Route>

          <Route element={<RoleRoute roles={["PHYSIOTHERAPIST"]} />}>
            <Route path="/physio" element={<PhysioDashboard />} />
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
  );
}