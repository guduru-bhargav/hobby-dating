import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./Components/ProtectedRoute";

// Each page is its own chunk, so visitors only download what they open
const Login = lazy(() => import("./Components/LoginPage"));
const Signup = lazy(() => import("./Components/SignupPage"));
const Dashboard = lazy(() => import("./Components/Dashboard"));
const About = lazy(() => import("./Components/About"));
const Services = lazy(() => import("./Components/Services"));
const WhyUs = lazy(() => import("./Components/WhyUs"));
const Contact = lazy(() => import("./Components/Contact"));
const MainPage = lazy(() => import("./Components/MainPage"));
const ForgotPassword = lazy(() => import("./Components/ForgotPassword"));
const ResetPassword = lazy(() => import("./Components/ResetPassword"));
const NotFound = lazy(() => import("./Components/NotFound"));
const Terms = lazy(() => import("./Components/Legal").then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import("./Components/Legal").then((m) => ({ default: m.Privacy })));
const Guidelines = lazy(() => import("./Components/Legal").then((m) => ({ default: m.Guidelines })));

function PageLoading() {
  return (
    <div className="app-loading">
      <div className="spinner" aria-label="Loading" />
    </div>
  );
}

function App() {
  return (
    <Router>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          {/* Redirect root to the landing page */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Public pages */}
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/why-us" element={<WhyUs />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/guidelines" element={<Guidelines />} />

          {/* Auth */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Landing page (logged-in users are sent to /MainPage) */}
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Protected app: profile and settings live inside MainPage */}
          <Route
            path="/MainPage"
            element={
              <ProtectedRoute>
                <MainPage />
              </ProtectedRoute>
            }
          />
          <Route path="/ProfileMain" element={<Navigate to="/MainPage" replace />} />
          <Route path="/SettingsMain" element={<Navigate to="/MainPage" replace />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
