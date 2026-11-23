import { Activity } from "lucide-react";
import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { Layout } from "./components/Layout";
import { InstallNudge } from "./components/InstallNudge";
import { useAuth } from "./context/Auth";
import { DiscoveryProvider } from "./context/Discovery";
import { PlatformTourProvider } from "./context/PlatformTour";
import { applyAccent } from "./lib/accent";
import { useTheme } from "./lib/theme";
import { AchievementsPage } from "./pages/Achievements";
import { LeaderboardsPage } from "./pages/Leaderboards";
import { PulseProfilePage } from "./pages/PulseProfile";
import { RewardsPage } from "./pages/Rewards";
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
import { StudyBuddyPage } from "./pages/StudyBuddy";
import { SharePage } from "./pages/Share";
import { ExplorePage } from "./pages/Explore";
import { NotificationsPage } from "./pages/Notifications";
import { DashboardPage } from "./pages/Dashboard";
import { ExamModePage } from "./pages/ExamMode";
import { LoginPage } from "./pages/Login";
import { ResultsPage } from "./pages/Results";
import { SettingsPage } from "./pages/Settings";
import { DeckPage, ReviewPage, StudyPage } from "./pages/Study";
import { DuelJoinPage, DuelRoomPage, DuelsPage } from "./pages/Duels";
import { AnkiPromptPage } from "./pages/AnkiPrompt";
import { StudyAnalyticsPage } from "./pages/StudyAnalytics";
import { SharedDeckPage } from "./pages/SharedDeck";
import { TimetablePage } from "./pages/Timetable";

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-base">
      <span className="flex size-12 animate-pulse items-center justify-center rounded-2xl bg-lime text-on-primary">
        <Activity className="size-6" strokeWidth={2.5} />
      </span>
      <p className="text-xs uppercase tracking-[0.2em] text-dim">PESU Pulse</p>
    </div>
  );
}

function ProtectedShell() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(next)}`}
        replace
      />
    );
  }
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
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    applyAccent(user.gamification_enabled ? user.theme_accent : "lime", {
      persist: user.gamification_enabled,
    });
  }, [user?.gamification_enabled, user?.theme_accent]);

  return (
    <>
      <InstallNudge />
      <Routes>
      <Route path="/login" element={<LoginPage />} />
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
        <Route path="share" element={<SharePage />} />
        <Route path="explore" element={<ExplorePage />} />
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
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
