import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { ApprovalWelcomeToast } from "./components/ApprovalWelcomeToast";
import { ControlsHost, ControlTooltipLayer } from "./components/controls";
import { Layout } from "./components/Layout";
import { InstallNudge } from "./components/InstallNudge";
import { Splash } from "./components/Splash";
import { useAuth } from "./context/Auth";
import { DiscoveryProvider } from "./context/Discovery";
import { PlatformTourProvider } from "./context/PlatformTour";
import { applyAccent } from "./lib/accent";
import { useTheme } from "./lib/theme";
import { AccessGate } from "./pages/AccessGate";
import { AchievementsPage } from "./pages/Achievements";
import { LeaderboardsPage } from "./pages/Leaderboards";
import { PulseProfilePage } from "./pages/PulseProfile";
import { RewardsPage } from "./pages/Rewards";
import { AdminPage } from "./pages/Admin";
import { AdminOpsPage } from "./pages/AdminOps";
import { AssignmentsPage } from "./pages/Assignments";
import { AttendancePage } from "./pages/Attendance";
import { ChatPage } from "./pages/Chat";
import { ClassmatesPage } from "./pages/Classmates";
import { ClubsPage } from "./pages/Clubs";
import { InvitePage } from "./pages/Invite";
import { MaterialsPage } from "./pages/Materials";
import { MaterialViewerPage } from "./pages/MaterialViewer";
import { AnnotationsPage } from "./pages/Annotations";
import { EsaPapersPage } from "./pages/EsaPapers";
import { PlacementsPage } from "./pages/Placements";
import { StudyBuddyPage } from "./pages/StudyBuddy";
import { AiTutorPage } from "./pages/AiTutor";
import { SharePage } from "./pages/Share";
import { ExplorePage } from "./pages/Explore";
import { NotificationsPage } from "./pages/Notifications";
import { OpenAppPage } from "./pages/OpenApp";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/PasswordReset";
import { DashboardPage } from "./pages/Dashboard";
import { ExamModePage } from "./pages/ExamMode";
import { LandingPage } from "./pages/Landing";
import { LoginPage } from "./pages/Login";
import { VerifyEmailPage } from "./pages/VerifyEmail";
import { ResultsPage } from "./pages/Results";
import { SettingsPage } from "./pages/Settings";
import { StoryPage } from "./pages/StoryPage";
import { DeckPage, ReviewPage, StudyPage } from "./pages/Study";
import { DuelJoinPage, DuelRoomPage, DuelsPage } from "./pages/Duels";
import { AnkiPromptPage } from "./pages/AnkiPrompt";
import { StudyAnalyticsPage } from "./pages/StudyAnalytics";
import { SharedDeckPage } from "./pages/SharedDeck";
import { TimetablePage } from "./pages/Timetable";
import { TrustPage } from "./pages/Trust";

function ProtectedShell() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const isRoot = location.pathname === "/";
  if (loading) return <Splash />;
  if (!user) {
    if (isRoot) return <LandingPage />;
    const next = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(next)}`}
        replace
      />
    );
  }
  // Pending/suspended accounts can sign in, but every feature stays locked.
  if (user.access_status !== "active") return <AccessGate />;
  return (
    <PlatformTourProvider>
      <DiscoveryProvider>
        <Layout />
      </DiscoveryProvider>
    </PlatformTourProvider>
  );
}

export default function App() {
  useTheme();
  const { user, loading } = useAuth();
  const location = useLocation();
  const isPublicLanding = location.pathname === "/" && (loading || !user);

  useEffect(() => {
    if (loading) return;
    const splash = document.getElementById("boot-splash");
    if (!splash) return;
    splash.dataset.hidden = "true";
    const timer = window.setTimeout(() => splash.remove(), 180);
    return () => {
      window.clearTimeout(timer);
      splash.remove();
    };
  }, [loading]);

  useEffect(() => {
    if (!user) return;
    applyAccent(user.gamification_enabled ? user.theme_accent : "lime", {
      persist: user.gamification_enabled,
    });
  }, [user?.gamification_enabled, user?.theme_accent]);

  return (
    <>
      <ApprovalWelcomeToast />
      {isPublicLanding ? null : <InstallNudge />}
      <ControlsHost />
      <ControlTooltipLayer />
      <Routes>
      <Route path="/login" element={loading ? <Splash /> : <LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/open" element={<OpenAppPage />} />
      <Route path="/trust" element={<TrustPage />} />
      <Route path="/privacy" element={<TrustPage />} />
      <Route element={<ProtectedShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="materials" element={<MaterialsPage />} />
        <Route path="materials/view" element={<MaterialViewerPage />} />
        <Route path="invite" element={<InvitePage />} />
        <Route path="timetable" element={<TimetablePage />} />
        <Route path="results" element={<ResultsPage />} />
        <Route path="exam" element={<ExamModePage />} />
        <Route path="section" element={<ClassmatesPage />} />
        <Route path="clubs" element={<ClubsPage />} />
        <Route path="study" element={<StudyPage />} />
        <Route path="duels" element={<DuelsPage />} />
        <Route path="duels/join/:code" element={<DuelJoinPage />} />
        <Route path="duels/:id" element={<DuelRoomPage />} />
        <Route path="study-buddy" element={<StudyBuddyPage />} />
        <Route path="ai-tutor" element={<AiTutorPage />} />
        <Route path="share" element={<SharePage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="placements" element={<PlacementsPage />} />
        <Route path="study/review" element={<ReviewPage />} />
        <Route path="study/anki-prompt" element={<AnkiPromptPage />} />
        <Route path="study/analytics" element={<StudyAnalyticsPage />} />
        <Route path="achievements" element={<AchievementsPage />} />
        <Route path="rewards" element={<RewardsPage />} />
        <Route path="leaderboards" element={<LeaderboardsPage />} />
        <Route path="pulse/:userId" element={<PulseProfilePage />} />
        <Route path="shared/deck/:token" element={<SharedDeckPage />} />
        <Route path="study/annotations" element={<AnnotationsPage />} />
        <Route path="study/esa-papers" element={<EsaPapersPage />} />
        <Route path="study/:deckId" element={<DeckPage />} />
        <Route path="study/:deckId/review" element={<ReviewPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="admin/ops" element={<AdminOpsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="stories/:storyId" element={<StoryPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
