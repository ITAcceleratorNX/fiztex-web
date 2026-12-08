import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AuthenticatedLoginRedirect } from '@/components/auth/AuthenticatedLoginRedirect';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { ActivatePage } from '@/pages/auth/ActivatePage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { NewPasswordPage } from '@/pages/auth/NewPasswordPage';
import { EntranceFlow } from '@/pages/entrance/EntranceFlow';
import { PublicAnnouncementsPage } from '@/pages/public/PublicAnnouncementsPage';
import { PublicAnnouncementPage } from '@/pages/public/PublicAnnouncementPage';
import { PrivacyPolicyPage } from '@/pages/public/PrivacyPolicyPage';
import { ROUTES } from '@/lib/routes';
import { AdmissionsPage } from '@/pages/AdmissionsPage';
import { TestDetailPage } from '@/pages/TestDetailPage';
import { TestCreatePage } from '@/pages/TestCreatePage';
import { TestQuestionsPage } from '@/pages/TestQuestionsPage';
import { ResultsPage } from '@/pages/ResultsPage';
import { ResultReviewPage } from '@/pages/ResultReviewPage';
import { ReviewPage } from '@/pages/ReviewPage';
import { SubjectMaterialsPage } from '@/pages/SubjectMaterialsPage';
import { SurveysPage } from '@/pages/SurveysPage';
import { SurveyDetailPage } from '@/pages/SurveyDetailPage';
import { HomeworkListPage } from '@/pages/homework/HomeworkListPage';
import { ActionJournalPage } from '@/pages/action-journal/ActionJournalPage';
import { JournalPage } from '@/pages/journal/JournalPage';
import { GradingPolicyPage } from '@/platform/pages/grading/GradingPolicyPage';
import { TextbooksPage } from '@/pages/textbooks/TextbooksPage';
import { SchoolTextbooksPage } from '@/pages/textbooks/SchoolTextbooksPage';
import { FeedbackPage } from '@/pages/feedback/FeedbackPage';
import { ServiceRequestsPage } from '@/pages/service/ServiceRequestsPage';
import { ServiceRequestCardPage } from '@/pages/service/ServiceRequestCardPage';
import { TeacherRequestsPage } from '@/pages/teacher-requests/TeacherRequestsPage';
import { TeacherRequestCardPage } from '@/pages/teacher-requests/TeacherRequestCardPage';
import { AdminTeacherRequestsPage } from '@/pages/teacher-requests/AdminTeacherRequestsPage';
import { AdminTeacherRequestCardPage } from '@/pages/teacher-requests/AdminTeacherRequestCardPage';
import { KeysAdminPage } from '@/pages/keys/KeysAdminPage';
import { AccessRequestPage } from '@/pages/access/AccessRequestPage';
import { EquipmentAdminPage } from '@/pages/equipment/EquipmentAdminPage';
import { HomeworkCardPage } from '@/pages/homework/HomeworkCardPage';
import { HomeworkQuestionsPage } from '@/pages/homework/HomeworkQuestionsPage';
import { HomeworkFormPage } from '@/pages/homework/HomeworkFormPage';
import { SubmissionReviewPage } from '@/pages/homework/SubmissionReviewPage';
import { LessonHomeworkPage } from '@/pages/homework/LessonHomeworkPage';
import { AttendanceAdminPage } from '@/platform/pages/attendance/AttendanceAdminPage';
import { AttendanceMonthPage } from '@/pages/attendance/AttendanceMonthPage';
import { LessonQrPage } from '@/pages/attendance/LessonQrPage';
import { TeacherAttendancePage } from '@/pages/attendance/TeacherAttendancePage';
import { MyAvailabilityPage } from '@/pages/schedule/MyAvailabilityPage';
import { MySchedulePage } from '@/pages/schedule/MySchedulePage';
import { MyClassPage } from '@/pages/my-class/MyClassPage';
import { AdminReportingPage } from '@/pages/reporting/AdminReportingPage';
import { TeacherReportingPage } from '@/pages/reporting/TeacherReportingPage';
import { AiReportHistoryPage } from '@/pages/reporting/ai/AiReportHistoryPage';
import { CurrentLessonPage } from '@/pages/schedule/CurrentLessonPage';
import { HomeworkGroupsPage } from '@/pages/homework/HomeworkGroupsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { WorkspaceHomePage } from '@/pages/workspace/WorkspaceHomePage';
import { KtpListPage, KtpSectionRedirect } from '@/pages/ktp/KtpListPage';
import { AchievementsSectionRedirect, TeacherAchievementsPage } from '@/pages/achievements/TeacherAchievementsPage';
import { KtpImportPage } from '@/pages/ktp/KtpImportPage';
import { KtpDraftPage } from '@/pages/ktp/KtpDraftPage';
import { KtpBindingPage } from '@/pages/ktp/KtpBindingPage';
import { WorkspaceCollectionPage } from '@/pages/workspace/WorkspaceCollectionPage';
import { WorkspaceTestEditorPage } from '@/pages/workspace/WorkspaceTestEditorPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { NotFoundRoute } from '@/pages/NotFoundPage';
import {
  UsersPage,
  EmployeesPage,
  ClassesPage,
  ClassDetailPage,
  AcademicYearPage,
  PeriodsPage,
  AccessCodesPage,
  ImportPage,
  ScheduleSettingsPage,
  ScheduleImportPage,
  StudentsPage,
  ParentsPage,
  TeachersPage,
  StudentProfilePage,
  ParentProfilePage,
  TeacherProfilePage,
  SchoolSubjectsPage,
  LessonSchedulePage,
  LessonCardPage,
  LessonAttendancePage,
  LessonGradesPage,
  LessonMaterialsPage,
} from '@/platform';
import { LessonSummaryPage } from '@/platform/pages/schedule/LessonSummaryPage';
import { KspPage } from '@/platform/pages/schedule/ksp/KspPage';

export function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      {/*
        Публичная зона: открывается без входа. Главная отдана разделу вступительных
        тестов — с неё поступающий читает анонс и уходит вводить персональный код.
      */}
      <Route path={ROUTES.publicAnnouncements} element={<PublicAnnouncementsPage />} />
      <Route path="/announcements/:announcementId" element={<PublicAnnouncementPage />} />
      <Route path={ROUTES.entrance} element={<EntranceFlow />} />
      {/* Политику читают до входа — маршрут публичный. */}
      <Route path={ROUTES.privacy} element={<PrivacyPolicyPage />} />
      {/* Старый адрес журнала (пилот, пункт 2.2): ссылки на него остались в закладках и
          переписке. Переход стоит до входа и прав — дальше `/grades` проверяет их как обычно,
          и после входа учитель возвращается уже на действующий адрес. */}
      <Route path="/gradebook/*" element={<LegacyJournalRedirect />} />

      {/*
        Вход администратора на отдельном пути: на главной его больше нет.
        Редиректа со старого `/login` намеренно нет — устаревшая ссылка показывает
        страницу «Страница не найдена» с доступными путями восстановления.
      */}
      {/*
        Уже вошедшему форма входа не нужна — но уводить его надо по роли. Этот редирект
        срабатывает после успешного входа: он проверяет сохранённый адрес для новой роли
        и при необходимости выбирает допустимый стартовый экран.
      */}
      <Route
        path={ROUTES.staffLogin}
        element={
          isAuthenticated ? <AuthenticatedLoginRedirect /> : <LoginPage />
        }
      />
      {/*
        Два спутника входа. «Забыли пароль» открыт без входа — туда уходят с формы.
        Смена пароля требует входа, но живёт вне `ProtectedRoute`: именно туда он и
        уводит, и вложенность замкнула бы редирект сам на себя.
      */}
      <Route path={ROUTES.staffForgotPassword} element={<ForgotPasswordPage />} />
      <Route
        path={ROUTES.staffActivate}
        element={isAuthenticated ? <AuthenticatedLoginRedirect /> : <ActivatePage />}
      />
      <Route path={ROUTES.staffNewPassword} element={<NewPasswordPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path={ROUTES.dashboard} element={<DashboardPage />} />

        {/* Управление школой */}
        <Route path="/admin" element={<Navigate to={ROUTES.dashboard} replace />} />
        <Route path="/admin/users" element={<UsersPage />} />
        {/* Внутренние сотрудники — раздел Super Admin (SERVICE-FE-004 §3).
            Роль проверяет `ProtectedRoute` через `isRouteAllowedForRole`. */}
        <Route path={ROUTES.employees} element={<EmployeesPage />} />
        <Route path={ROUTES.keys} element={<KeysAdminPage />} />
        {/* Техника и инвентарь — раздел Super Admin (ТЗ «Техника и инвентарь» §2). */}
        <Route path={ROUTES.equipment} element={<EquipmentAdminPage />} />
        <Route path="/admin/classes" element={<ClassesPage />} />
        <Route path="/admin/classes/:classId" element={<ClassDetailPage />} />
        <Route path="/admin/academic-year" element={<AcademicYearPage />} />
        <Route path="/admin/periods" element={<PeriodsPage />} />
        {/* Раздел переехал в подстраницы «Расписания» — оставлен редирект для старых ссылок. */}
        <Route
          path="/admin/schedule-settings"
          element={<Navigate to="/lesson-schedule/bell-templates" replace />}
        />
        <Route path="/admin/school-subjects" element={<SchoolSubjectsPage />} />
        <Route path="/admin/access-codes" element={<AccessCodesPage />} />
        <Route path="/admin/access-codes/requests/:requestId" element={<AccessRequestPage />} />
        <Route path="/admin/import" element={<ImportPage />} />
        <Route path={ROUTES.actionJournal} element={<ActionJournalPage />} />

        {/* Admissions & school modules */}
        {/* Subjects are now a tab inside Вступительные тесты; keep the path as a deep link. */}
        <Route path="/subjects" element={<Navigate to="/admin/school-subjects" replace />} />
        <Route path="/subjects/:subjectId/materials" element={<SubjectMaterialsPage />} />
        <Route path="/admissions" element={<AdmissionsPage />} />
        <Route path="/admissions/tests/new" element={<TestCreatePage />} />
        <Route path="/admissions/tests/:testId" element={<TestDetailPage />} />
        {/* Shared by admission and AI tests — both edit the same Test/Question model. */}
        <Route path="/tests/:testId/questions" element={<TestQuestionsPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/results/attempts/:attemptId" element={<ResultReviewPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/students/:accountId" element={<StudentProfilePage />} />
        <Route path="/parents" element={<ParentsPage />} />
        <Route path="/parents/:accountId" element={<ParentProfilePage />} />
        <Route path="/teachers" element={<TeachersPage />} />
        <Route path="/teachers/:accountId" element={<TeacherProfilePage />} />
        <Route path="/schedule" element={<Navigate to="/lesson-schedule" replace />} />
        {/* Своё расписание учителя: ролевой экран, из него открывается урок. */}
        <Route path={ROUTES.mySchedule} element={<MySchedulePage />} />
        <Route path={ROUTES.myClass} element={<MyClassPage />} />
        <Route path={`${ROUTES.myClass}/ai-reports`} element={<AiReportHistoryPage scope="homeroom" />} />
        {/* Не экран, а переход: резолвит актуальный урок и уводит на его карточку. */}
        <Route path={ROUTES.currentLesson} element={<CurrentLessonPage />} />
        <Route path={ROUTES.myAvailability} element={<MyAvailabilityPage />} />
        <Route path="/lesson-schedule" element={<LessonSchedulePage />} />
        <Route path="/lesson-schedule/lessons/:lessonId" element={<LessonCardPage />} />
        <Route path="/lesson-schedule/lessons/:lessonId/summary" element={<LessonSummaryPage />} />
        {/* КСП урока (KSP-FE-001): вход с карточки «Поурочный план (КСП)», только учитель урока. */}
        <Route path="/lesson-schedule/lessons/:lessonId/ksp" element={<KspPage />} />
        {/* Лист посещаемости вложен в урок, потому что без урока не существует:
            он заводится не для расписания, а для конкретного LessonInstance. */}
        <Route
          path="/lesson-schedule/lessons/:lessonId/attendance"
          element={<LessonAttendancePage />}
        />
        {/* Оценки урока — вход с плитки на карточке (GRADES-FE-001 §5.1). */}
        <Route
          path="/lesson-schedule/lessons/:lessonId/grades"
          element={<LessonGradesPage />}
        />
        {/* ДЗ урока — вход в создание из урока (FE-Teacher-002 §2.1). */}
        <Route
          path="/lesson-schedule/lessons/:lessonId/materials"
          element={<LessonMaterialsPage />}
        />
        <Route
          path="/lesson-schedule/lessons/:lessonId/homework"
          element={<LessonHomeworkPage />}
        />
        <Route
          path="/lesson-schedule/bell-templates"
          element={<ScheduleSettingsPage section="templates" />}
        />
        <Route
          path="/lesson-schedule/calendar"
          element={<ScheduleSettingsPage section="calendar" />}
        />
        <Route
          path="/lesson-schedule/teachers"
          element={<ScheduleSettingsPage section="teachers" />}
        />
        <Route
          path="/lesson-schedule/subgroups"
          element={<ScheduleSettingsPage section="subgroups" />}
        />
        {/* Импорт из Excel — отдельная страница, а не модалка: разбор большого файла
            заканчивается таблицей проблем, которую читают и правят, а не закрывают. */}
        <Route path="/lesson-schedule/import" element={<ScheduleImportPage />} />
        <Route path="/homework" element={<HomeworkListPage />} />
        {/* Форма одна на создание из урока (?lessonId=) и вне урока (FE-Teacher-002 §2.3). */}
        <Route path="/homework/new" element={<HomeworkFormPage mode="create" />} />
        {/* Временные группы — деление класса, HOMEWORK-002 §5. */}
        <Route path="/homework/groups" element={<HomeworkGroupsPage />} />
        <Route path="/homework/:homeworkId" element={<HomeworkCardPage />} />
        <Route path="/homework/:homeworkId/edit" element={<HomeworkFormPage mode="edit" />} />
        <Route path="/homework/:homeworkId/questions" element={<HomeworkQuestionsPage />} />
        <Route
          path="/homework/:homeworkId/students/:studentProfileId"
          element={<SubmissionReviewPage />}
        />
        {/* Журнал класса и итоги четверти (GRADES-FE-001 §5.4, §9). */}
        <Route path={ROUTES.journal} element={<JournalPage />} />
        <Route path={ROUTES.reporting} element={<AdminReportingPage />} />
        <Route path={`${ROUTES.reporting}/ai-reports`} element={<AiReportHistoryPage scope="admin" />} />
        <Route path={ROUTES.myReporting} element={<TeacherReportingPage />} />
        <Route path={`${ROUTES.myReporting}/ai-reports`} element={<AiReportHistoryPage scope="teacher" />} />
        {/* Политика оценивания (GRADES-003): веса ФО/СОР/СОЧ, пороги, вес экзамена. */}
        <Route path={ROUTES.gradingPolicy} element={<GradingPolicyPage />} />
        <Route path={ROUTES.textbooks} element={<TextbooksPage />} />
        <Route path={ROUTES.schoolTextbooks} element={<SchoolTextbooksPage />} />
        <Route path={ROUTES.workspace} element={<WorkspaceHomePage />} />
        <Route path="/workspace/ktp" element={<KtpListPage />} />
        <Route path="/workspace/ktp/imports/:importId" element={<KtpImportPage />} />
        <Route path="/workspace/ktp/drafts/:draftId" element={<KtpDraftPage />} />
        <Route path="/workspace/ktp/bindings/:bindingId" element={<KtpBindingPage />} />
        <Route path="/workspace/sections/CURRICULUM_PLANS" element={<KtpSectionRedirect />} />
        <Route path="/workspace/achievements" element={<TeacherAchievementsPage />} />
        <Route path="/workspace/sections/ACHIEVEMENTS" element={<AchievementsSectionRedirect />} />
        <Route path={ROUTES.workspaceTestNew} element={<WorkspaceTestEditorPage mode="create" />} />
        <Route path="/workspace/tests/:templateId/edit" element={<WorkspaceTestEditorPage mode="edit" />} />
        <Route path="/workspace/sections/:sectionCode" element={<WorkspaceCollectionPage kind="section" />} />
        <Route path="/workspace/folders/:folderId" element={<WorkspaceCollectionPage kind="folder" />} />
        {/* Ежемесячная обратная связь учителя (MONTHLY-FEEDBACK-001): история — тот же экран
            с прошлым месяцем в фильтре, отдельной страницы у неё нет. */}
        <Route path={ROUTES.feedback} element={<FeedbackPage />} />
        {/* «Посещаемость (QR)» учителя: уроки дня → код урока, и журнал месяца
            (ATTENDANCE-TEACHER-001). Журнал школы админа живёт отдельно на `/attendance`. */}
        <Route path={ROUTES.myAttendance} element={<TeacherAttendancePage />} />
        <Route path="/my-attendance/lessons/:lessonId/qr" element={<LessonQrPage />} />
        <Route path={ROUTES.myAttendanceMonth} element={<AttendanceMonthPage />} />
        {/* Журнал школы и незакрытые уроки (ATTENDANCE-001 §23). Отметку ставят на уроке —
            этот раздел только читает и ведёт туда. */}
        <Route path={ROUTES.attendance} element={<AttendanceAdminPage />} />
        {/* Профиль — общий для всех ролей: `/api/me/profile` без идентификатора,
            чужой профиль отсюда не открыть. Поэтому он и не попадает ни в один
            ролевой список разделов (`isRouteAllowedForRole` разрешает его отдельно). */}
        <Route path={ROUTES.profile} element={<ProfilePage />} />
        {/* Раздела «AI-тесты» больше нет: генерация — кнопка вступительного теста. Старые
            ссылки ведут в список приёма. */}
        <Route path="/ai-tests" element={<Navigate to="/admissions?tab=tests" replace />} />
        {/* Кабинет психолога (PSYCHOLOGIST-002) — страницы опросов под своей вывеской:
            психологический тест это опрос психолога, и бэкенд сам отдаёт психологу только
            его опросы (origin), а школьные ему не видны. */}
        <Route path={ROUTES.psychologistTests} element={<SurveysPage variant="psychology" />} />
        <Route
          path={ROUTES.psychologistTest(':surveyId')}
          element={<SurveyDetailPage variant="psychology" />}
        />
        <Route path={ROUTES.surveys} element={<SurveysPage />} />
        <Route path="/surveys/:surveyId" element={<SurveyDetailPage />} />
        <Route
          path="/clubs"
          element={
            <PlaceholderPage
              title="Кружки и события"
              reason="Раздел скоро появится. Сейчас кружки и события нельзя просматривать или настраивать."
            />
          }
        />
        {/* Сервисные заявки автора — Admin и Teacher (SERVICE-FE-001 §2).
            Общей очереди и исполнительских действий здесь нет: это SERVICE-FE-003. */}
        <Route path={ROUTES.serviceRequests} element={<ServiceRequestsPage />} />
        <Route path="/service/:requestId" element={<ServiceRequestCardPage />} />
        <Route path={ROUTES.teacherRequests} element={<TeacherRequestsPage />} />
        <Route path={`${ROUTES.teacherRequests}/:requestId`} element={<TeacherRequestCardPage />} />
        <Route path={ROUTES.adminTeacherRequests} element={<AdminTeacherRequestsPage />} />
        <Route path={`${ROUTES.adminTeacherRequests}/:requestId`} element={<AdminTeacherRequestCardPage />} />
      </Route>

      {/* Известные маршруты с неподдерживаемыми ID остаются на своих экранах ошибок. */}
      <Route path="*" element={<NotFoundRoute />} />
    </Routes>
  );
}

/** `/gradebook?tab=finals` → `/grades?tab=finals`: параметры журнала переживают переход. */
function LegacyJournalRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={`${ROUTES.journal}${search}${hash}`} replace />;
}
