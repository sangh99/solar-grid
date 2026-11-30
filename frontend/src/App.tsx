import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary, PageErrorCard } from "./kit/error-boundary";
import { RequireAuth, homeFor, useAuth } from "./kit/auth";
import SignInPage from "./pages/SignInPage";
import ApplicantApplicationsPage from "./pages/ApplicantApplicationsPage";
import ApplicantFormPage from "./pages/ApplicantFormPage";
import ApplicantDetailPage from "./pages/ApplicantDetailPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminDetailPage from "./pages/AdminDetailPage";
import AdminRulesPage from "./pages/AdminRulesPage";

export default function App() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    // keyed per navigation so leaving a faulted page (or retrying it) clears the boundary
    <ErrorBoundary key={location.key} fallback={(error) => <PageErrorCard message={error.message} />}>
      <Routes>
        <Route path="/" element={<Navigate to={homeFor(user)} replace />} />
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/applicant-applications"
          element={<RequireAuth role="applicant"><ApplicantApplicationsPage /></RequireAuth>} />
        <Route path="/applicant-application-form"
          element={<RequireAuth role="applicant"><ApplicantFormPage /></RequireAuth>} />
        <Route path="/applicant-application-detail"
          element={<RequireAuth role="applicant"><ApplicantDetailPage /></RequireAuth>} />
        <Route path="/admin-dashboard"
          element={<RequireAuth role="admin"><AdminDashboardPage /></RequireAuth>} />
        <Route path="/admin-application-detail"
          element={<RequireAuth role="admin"><AdminDetailPage /></RequireAuth>} />
        <Route path="/admin-rules-settings"
          element={<RequireAuth role="admin"><AdminRulesPage /></RequireAuth>} />
        <Route path="*" element={<Navigate to={homeFor(user)} replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
