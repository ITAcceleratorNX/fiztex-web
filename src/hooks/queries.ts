import { studentYearTransitionApi } from '@/lib/studentYearTransitionApi';
import { attestationSettingsApi } from '@/lib/attestationSettingsApi';
import { createPeriod, updatePeriod } from '@/platform/services/periods';
import type { CreatePeriodInput, UpdatePeriodInput } from '@/platform/types';
import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef } from 'react';
import { ktpApi, type KtpReadScope, type KtpListFilters, type KtpRemovalTarget } from '@/lib/ktpApi';
import { runningKtp } from '@/lib/ktpModel';
import { parentCommentsApi, type PublishParentComment } from '@/lib/parentCommentsApi';
import { listSchoolSubjects, createSchoolSubject, updateSchoolSubject, archiveSchoolSubject } from '@/platform/services/schoolSubjects';
import type { SchoolRecordStatus } from '@/platform/types';
import type { FormulaProfile } from '@/lib/formulaProfiles';
import {
  lessonSummaryApi, summaryRunning, type LessonSummary, type SummaryGeneration, type SummarySave,
} from '@/lib/lessonSummaryApi';
import {
  kspApi, kspJobRunning, type KspExportFormat, type KspGenerateRequest, type KspJob, type KspSaveRequest, type KspView,
} from '@/lib/kspApi';
import { ApiError, api, pageQuery, request, type CopyTestRequest } from '@/lib/api';
import { accessRequestsApi, type AccessRequestFilters } from '@/lib/accessRequestsApi';
import { teacherAccessCodesApi } from '@/lib/teacherAccessCodesApi';
import { accessJournalApi, type AccessJournalFilters } from '@/lib/accessJournalApi';
import { studentCodeGrantsApi } from '@/lib/studentCodeGrantsApi';
import { studyAccessApi, type CreateStudyAccessGrant, type UpdateStudyAccessGrant } from '@/lib/studyAccessApi';
import {
  lessonAdminApi,
  lessonTeachingApi,
  lessonsApi,
  substitutionApi,
  type Lesson,
} from '@/lib/lessonsApi';
import { homeworkApi, type Homework, type HomeworkListParams } from '@/lib/homeworkApi';
import { homeworkAntiCheatApi } from '@/lib/homeworkAntiCheatApi';
import {
  homeworkAiApi,
  homeworkAnswersApi,
  homeworkQuestionsApi,
  lessonMaterialsApi,
  type SaveQuestionsRequest,
  type SetAnswerScoresRequest,
  type StartGenerationRequest,
} from '@/lib/homeworkAiApi';
import {
  attendanceApi,
  type AttendanceEntryChange,
  type AttendanceSheet,
  type TeacherJournalQuery,
} from '@/lib/attendanceApi';
import { attendanceQrApi, type AttendanceQrSession } from '@/lib/attendanceQrApi';
import { gradesApi, type GradeType, type GradeValueInput } from '@/lib/gradesApi';
import { gradeCorrectionsApi, type CorrectionGradeValue } from '@/lib/gradeCorrectionsApi';
import { breakdownApi, gradingPolicyApi, type GradingPolicyContent } from '@/lib/gradingApi';
import { schoolYearLifecycleApi } from '@/lib/schoolYearLifecycleApi';
import { profileApi } from '@/lib/profileApi';
import { assessmentWorksApi } from '@/lib/assessmentWorksApi';
import { scheduleSettingsApi } from '@/lib/scheduleSettingsApi';
import type { CalendarEvent } from '@/lib/scheduleSettingsTypes';
import {
  finalGradesApi,
  gradebookApi,
  type JournalQuery,
} from '@/lib/gradebookApi';
import { announcementsApi, type AnnouncementFilters, type AnnouncementRequest } from '@/lib/announcementsApi';
import {
  SECTION_STATUSES,
  serviceRequestsApi,
  type CreateServiceRequestInput,
  type ServiceRequest,
  type ServiceSection,
} from '@/lib/serviceRequestsApi';
import {
  ADMIN_PAGE_SIZE,
  AUDIT_PAGE_SIZE,
  EMPTY_REQUESTS_FILTER,
  serviceRequestsAdminApi,
  type AllRequestsFilter,
  type AuditFilter,
} from '@/lib/serviceRequestsAdminApi';
import { byRecency } from '@/lib/serviceRequestsModel';
import {
  lessonTextbooksApi,
  teacherTextbooksApi,
  textbookBindingsApi,
  schoolTextbooksApi,
  schoolTextbookBindingsApi,
  type BindingFilters,
  type CatalogFilters,
  type SelectLessonTextbookRequest,
} from '@/lib/textbooksApi';
import {
  keysApi,
  type KeyDashboardFilters,
  type KeyHistoryFilters,
} from '@/lib/keysApi';
import {
  monthlyFeedbackApi,
  type FeedbackSheet,
  type FeedbackSheetKey,
} from '@/lib/monthlyFeedbackApi';
import { applySavedEntry, completionChanged } from '@/lib/monthlyFeedbackModel';
import {
  equipmentApi,
  type EquipmentDashboardFilters,
  type EquipmentHistoryFilters,
} from '@/lib/equipmentApi';
import type { Schema } from '@/lib/apiSchemas';
import { notificationCenterApi } from '@/lib/notificationCenterApi';
import { teacherWorkspaceApi, type WorkspaceSearchQuery } from '@/lib/teacherWorkspaceApi';
import { testTemplateApi, type TestAiOverview, type TestAiRequest } from '@/lib/testTemplateApi';
import { lessonPreparationApi, type AiSourceRef, type PreparationAiOverview, type PreparationAiRequest } from '@/lib/lessonPreparationApi';
import { classTextbookChoices, defaultYear, todayIso } from '@/lib/textbookModel';
import {
  teacherRequestsApi,
  TEACHER_REQUEST_PAGE_SIZE,
  type TeacherRequestInput,
  type TeacherRequestStatus,
} from '@/lib/teacherRequestsApi';
import type {
  ApplicantRequest,
  GenerateTestRequest,
  MaterialUpdateRequest,
  QuestionRequest,
  TestRequest,
} from '@/lib/types';

export const keys = {
  studentYearTransition: (id: string | null) => ['student-year-transition', id] as const,
  studentYearDecisions: (id: string | null) => ['student-year-decisions', id] as const,
  studentYearDecisionCancellation: (id: number | null) => ['student-year-decisions', 'cancellation', id] as const,
  myClassYearDecisions: (classId: number | null) => ['my-class', 'classes', classId, 'year-decisions'] as const,
  classYearFinals: (query: import('@/lib/gradebookApi').YearFinalsQuery | null) => ['gradebook', 'year-finals', query] as const,
  finalGradeHistory: (id: number | null) => ['gradebook', 'final-history', id] as const,
  // «Итоговая аттестация по предметам»: настройки администрации и периоды аттестации журнала.
  attestationSettings: (yearId: number | null, subjectId: number | null) =>
    ['attestation-settings', yearId, subjectId ?? 'all'] as const,
  attestationSettingsHistory: (yearId: number | null, subjectId: number | null) =>
    ['attestation-settings', yearId, subjectId, 'history'] as const,
  attestationPreview: (body: unknown) => ['attestation-settings', 'preview', body] as const,
  attestationPeriods: (classId: number | null, subjectId: number | null) =>
    ['attestation-periods', classId, subjectId] as const,
  adminAcademicYears: ['admin', 'academic-years', 'all'] as const,
  adminYearClasses: (yearId: number | null) => ['admin', 'classes', 'year', yearId] as const,
  assessmentResults: (workId: number | null) => ['assessment-works', workId, 'results'] as const,
  assessmentHistory: (workId: number | null) => ['assessment-works', workId, 'history'] as const,
  yearReadiness: (id: string | null) => ['academic-years', id, 'completion-readiness'] as const,
  yearLifecycleHistory: (id: string | null) => ['academic-years', id, 'lifecycle-history'] as const,
  scheduleWeekCalendar: (yearId: number | null, classId: number | null, from: string, to: string) =>
    ['calendar-events', yearId, 'week', classId, from, to] as const,
  ktp: ['ktp'] as const,
  ktpResource: (resource: string, id?: number | null, version?: number | null) => ['ktp', resource, id, version] as const,
  ktpList: (resource: string, filters: KtpListFilters) => ['ktp', resource, filters] as const,
  ktpRemovalPreview: (target: KtpRemovalTarget) => ['ktp', 'removal-preview', target] as const,
  ktpTeaching: (id: number, scope: KtpReadScope = 'teacher') => ['ktp', 'teaching', scope, id] as const,
  ktpHistoricalLessons: (classId: number, subjectId: number, date: string) => ['ktp', 'historical-lessons', classId, subjectId, date] as const,
  gradeHistory: (gradeId: number) => ['grade-history', gradeId] as const,
  lessonParentComments: (lessonId: number | null) => ['lesson-parent-comments', lessonId] as const,
  schoolSubjects: (status: SchoolRecordStatus | 'ALL') => ['school-subjects', status] as const,
  myClassContext: ['my-class', 'context'] as const,
  // Причины отсутствий класса: список, его счётчики и день — под одним префиксом, чтобы команда дня
  // перечитывала все виды класса одним `invalidateQueries`.
  myClassAbsenceDays: (classId: number) => ['my-class', 'classes', classId, 'absence-days'] as const,
  myClassAbsenceList: (classId: number, params: Record<string, string | number | null>) =>
    ['my-class', 'classes', classId, 'absence-days', 'list', params] as const,
  myClassAbsenceDay: (classId: number, studentProfileId: number, date: string) =>
    ['my-class', 'classes', classId, 'absence-days', 'day', studentProfileId, date] as const,
  myClassRoster: (classId: number) => ['my-class', 'classes', classId, 'students'] as const,
  myClassSummary: (classId: number, periodId: number) => ['my-class', 'classes', classId, 'summary', periodId] as const,
  myClassSubjects: (classId: number, periodId: number) => ['my-class', 'classes', classId, 'subjects', periodId] as const,
  myClassSubjectJournal: (classId: number, periodId: number, subjectId: number) =>
    ['my-class', 'classes', classId, 'journal', periodId, subjectId] as const,
  myClassAttendanceJournal: (classId: number, periodId: number, subjectId: number) =>
    ['my-class', 'classes', classId, 'attendance-journal', periodId, subjectId] as const,
  myClassWeekSchedule: (classId: number, weekStart: string) =>
    ['my-class', 'classes', classId, 'schedule', weekStart] as const,
  adminClasses: ['admin', 'classes'] as const,
  adminActiveClasses: ['admin', 'classes', 'active-year'] as const,
  adminClassStudents: (classId: number) => ['admin', 'classes', classId, 'students'] as const,
  adminHomeroomTeachers: ['admin', 'teachers', 'homeroom-options'] as const,
  adminHomeroomCurrent: (classId: number) => ['admin', 'classes', classId, 'homeroom'] as const,
  adminHomeroomHistory: (classId: number) => ['admin', 'classes', classId, 'homeroom', 'history'] as const,
  teacherWorkspace: ['teacher-workspace'] as const,
  teacherWorkspaceHome: (page: number) => ['teacher-workspace', 'home', page] as const,
  teacherWorkspaceFolders: (page: number) => ['teacher-workspace', 'folders', page] as const,
  teacherWorkspaceFolder: (id: number, page: number) => ['teacher-workspace', 'folder', id, page] as const,
  teacherWorkspaceSection: (code: string, page: number) => ['teacher-workspace', 'section', code, page] as const,
  teacherWorkspaceSearch: (query: WorkspaceSearchQuery) =>
    ['teacher-workspace', 'search', query] as const,
  teacherWorkspaceMaterials: (page: number) => ['teacher-workspace', 'materials', page] as const,
  teacherWorkspaceMaterial: (id: number) => ['teacher-workspace', 'material', id] as const,
  teacherWorkspaceDependencies: (id: number) => ['teacher-workspace', 'dependencies', id] as const,
  testTemplate: (id: number) => ['teacher-workspace', 'test-template', id] as const,
  testAiOverview: ['teacher-workspace', 'test-ai-overview'] as const,
  testSubjectContext: ['teacher-workspace', 'test-subject-context'] as const,
  testTemplateDependencies: (id: number) => ['teacher-workspace', 'test-template', id, 'dependencies'] as const,
  testTemplateTarget: (homeworkId: number) => ['homework', homeworkId, 'test-template-target'] as const,
  lessonPreparation: (id: number) => ['teacher-workspace', 'lesson-preparation', id] as const,
  lessonPreparationTarget: (lessonId: number) => ['lessons', lessonId, 'preparation-target'] as const,
  nextTaughtLesson: (lessonId: number) => ['lessons', lessonId, 'next-taught'] as const,
  lessonPreparationCopyPreview: (lessonId: number, targetId: number) =>
    ['lessons', lessonId, 'preparation-copy', targetId] as const,
  preparationAiOverview: ['teacher-workspace', 'preparation-ai', 'overview'] as const,
  preparationAiSource: (type: string, source: AiSourceRef | null) => ['teacher-workspace', 'preparation-ai', 'source', type, source] as const,
  lessonSummary: (id: number, childId?: number) => ['lessons', id, 'summary', childId] as const,
  // КСП урока: всё под одним корнем — сохранение и исход задачи меняют и контекст (карточку), и документ.
  ksp: (lessonId: number) => ['lessons', lessonId, 'ksp'] as const,
  kspContext: (lessonId: number) => ['lessons', lessonId, 'ksp', 'context'] as const,
  kspDocument: (lessonId: number) => ['lessons', lessonId, 'ksp', 'document'] as const,
  kspJob: (lessonId: number, jobId: number) => ['lessons', lessonId, 'ksp', 'jobs', jobId] as const,
  summarySource: (id: number, type: string, sourceId: number) => ['lessons', id, 'summary-source', type, sourceId] as const,
  summaryLibrary: (subjectId: number, query: string) => ['summary-library', subjectId, query] as const,
  // Техника: всё пространство раздела под одним корнем — любая команда меняет и таблицу,
  // и карточку, и журнал (история пишется на каждое действие), поэтому сбрасывается корень.
  equipment: ['equipment'] as const,
  equipmentDashboard: (filters: EquipmentDashboardFilters) =>
    ['equipment', 'dashboard', filters] as const,
  equipmentItems: (query: string) => ['equipment', 'items', query] as const,
  equipmentUnit: (unitId: number) => ['equipment', 'unit', unitId] as const,
  equipmentHistory: (filters: EquipmentHistoryFilters) => ['equipment', 'history', filters] as const,
  equipmentRecipients: (query: string) => ['equipment', 'recipients', query] as const,
  physicalKeys: ['physical-keys'] as const,
  physicalKeyDashboard: (filters: KeyDashboardFilters) =>
    ['physical-keys', 'dashboard', filters] as const,
  physicalKeyHistory: (filters: KeyHistoryFilters) =>
    ['physical-keys', 'history', filters] as const,
  accessRequests: ['access-requests'] as const,
  accessRequestLists: ['access-requests', 'list'] as const,
  accessRequestList: (filters: AccessRequestFilters) => ['access-requests', 'list', filters] as const,
  accessRequestStats: ['access-requests', 'stats'] as const,
  accessRequest: (requestId: number) => ['access-requests', 'detail', requestId] as const,
  accessRequestSuggestions: (requestId: number) =>
    ['access-requests', 'suggestions', requestId] as const,
  teacherStudentAccess: ['teacher', 'student-access-codes'] as const,
  studentCodeGrants: ['student-code-grants'] as const,
  studentCodeGrant: (studentProfileId: number) => ['student-code-grants', studentProfileId] as const,
  accessJournals: ['access-journal'] as const,
  accessJournal: (filters: AccessJournalFilters) => ['access-journal', filters] as const,
  studyAccess: ['study-access'] as const,
  studyAccessTeacher: (teacherProfileId: number) => ['study-access', 'teacher', teacherProfileId] as const,
  studyAccessOptions: ['study-access', 'options'] as const,
  studyAccessHistory: (grantId: number) => ['study-access', 'history', grantId] as const,
  studyAccessMine: ['study-access', 'mine'] as const,
  subjects: ['subjects'] as const,
  tests: (useAiGeneration?: boolean) =>
    useAiGeneration === true
      ? (['tests', 'ai'] as const)
      : useAiGeneration === false
        ? (['tests', 'admission'] as const)
        : (['tests', 'all'] as const),
  test: (id: number) => ['tests', id] as const,
  testsByGrade: (grade: string) => ['tests', 'grade', grade] as const,
  testQuestions: (id: number) => ['tests', id, 'questions'] as const,
  applicants: ['applicants'] as const,
  reviews: ['reviews'] as const,
  resultsPage: (status: string, search: string, page: number, size: number) =>
    ['results', 'page', status, search, page, size] as const,
  materials: (subjectId: number) => ['materials', subjectId] as const,
  generationJob: (id: number) => ['generation-jobs', id] as const,
  generationJobs: (testId: number) => ['tests', testId, 'generation-jobs'] as const,
  admissionsUnreadCount: ['admissions', 'notifications', 'unread-count'] as const,
  admissionsNotifications: (unread?: boolean) => ['admissions', 'notifications', 'list', unread] as const,
  monitoringAttempts: (status?: string) => ['admissions', 'attempts', status ?? 'ALL'] as const,
  attemptLogs: (attemptId: number) => ['admissions', 'attempts', attemptId, 'logs'] as const,
  lesson: (lessonId: number) => ['lessons', lessonId] as const,
  workspaceLessonTargets: (dateFrom: string, dateTo: string, page: number) =>
    ['lessons', 'workspace-targets', dateFrom, dateTo, page] as const,
  currentLesson: ['lessons', 'current'] as const,
  lessonHistory: (lessonId: number) => ['lessons', lessonId, 'history'] as const,
  lessonGradePermission: (lessonId: number) =>
    ['lessons', lessonId, 'substitution', 'grade-permission'] as const,
  lessonStudents: (lessonId: number) => ['lessons', lessonId, 'students'] as const,
  attendanceSheet: (lessonId: number) => ['lessons', lessonId, 'attendance'] as const,
  // Ключ живёт в пространстве 'homework': любое действие с заданием сбрасывает
  // весь раздел одним `invalidateQueries(['homework'])`, и список урока обязан
  // обновляться вместе с ним, а не жить своей жизнью под ключом урока.
  homeworkFilterOptions: ['homework', 'filter-options'] as const,
  homeworkCard: (id: number) => ['homework', 'card', id] as const,
  homeworkList: (params: HomeworkListParams) => ['homework', 'list', params] as const,
  lessonHomework: (lessonId: number) => ['homework', 'lesson', lessonId, 'all'] as const,
  attendanceHistory: (lessonId: number) => ['lessons', lessonId, 'attendance', 'history'] as const,
  // Под ключом листа: смена причины дня у отсутствовавших перечитывает лист вместе с этой лентой.
  attendanceDayReasonHistory: (lessonId: number) =>
    ['lessons', lessonId, 'attendance', 'day-reason-history'] as const,
  attendanceQr: (lessonId: number) => ['lessons', lessonId, 'attendance', 'qr'] as const,
  // Раздел «Посещаемость (QR)» учителя: свои уроки на сегодня и журнал месяца. Журнал
  // живёт под 'attendance', а не под уроком: он собран из многих уроков сразу.
  myToday: ['schedule', 'me', 'today'] as const,
  teacherJournalOptions: ['attendance', 'teacher-journal', 'options'] as const,
  teacherJournal: (query: TeacherJournalQuery) =>
    ['attendance', 'teacher-journal', query.month, query.classId, query.subgroupId ?? 'all'] as const,
  // Оценки урока: лист лежит под уроком, справочник шкалы — сам по себе, он общий
  // для всех экранов и не зависит ни от урока, ни от роли.
  lessonGradeSheet: (lessonId: number) => ['lessons', lessonId, 'grades', 'sheet'] as const,
  // Исправления работы — тоже под уроком: их сбрасывают те же команды, что и лист.
  lessonCorrections: (lessonId: number) => ['lessons', lessonId, 'grades', 'corrections'] as const,
  lessonCorrectionHistory: (lessonId: number) =>
    ['lessons', lessonId, 'grades', 'corrections', 'history'] as const,
  lessonCorrectionNextLesson: (lessonId: number) =>
    ['lessons', lessonId, 'grades', 'corrections', 'next-lesson'] as const,
  homeworkGrades: (homeworkId: number) => ['homework', homeworkId, 'grades'] as const,
  homeworkQuestions: (homeworkId: number) => ['homework', homeworkId, 'questions'] as const,
  homeworkMyQuestions: (homeworkId: number) => ['homework', homeworkId, 'my-questions'] as const,
  homeworkAnswers: (homeworkId: number, studentProfileId: number) =>
    ['homework', homeworkId, 'answers', studentProfileId] as const,
  homeworkAntiCheat: (homeworkId: number, studentProfileId: number) =>
    ['homework', homeworkId, 'anti-cheat', studentProfileId] as const,
  homeworkAiJob: (jobId: number) => ['homework', 'ai-generations', jobId] as const,
  homeworkAiJobs: (homeworkId: number) => ['homework', homeworkId, 'ai-generations'] as const,
  homeworkAiQuota: ['homework', 'ai-quota'] as const,
  homeworkAiGradeSuggestion: (homeworkId: number, studentProfileId: number) =>
    ['homework', homeworkId, 'submissions', studentProfileId, 'ai-grade-suggestions'] as const,
  homeworkAiRecommendation: (homeworkId: number, studentProfileId: number) =>
    ['homework', homeworkId, 'submissions', studentProfileId, 'ai-recommendation'] as const,
  lessonMaterials: (lessonId: number, childId?: number) =>
    ['lessons', lessonId, 'materials', childId ?? 'self'] as const,
  /** Свой профиль: один ключ на экран профиля и на `accountId` в карточке заявки. */
  myProfile: ['me', 'profile'] as const,
  notificationCenter: (collection: string | null) => ['notifications', 'page', collection ?? 'all'] as const,
  notificationCollections: ['notifications', 'collections'] as const,
  notificationUnread: ['notifications', 'unread'] as const,
  // Одно пространство на весь раздел: создание, отмена и возврат меняют оба списка
  // сразу — заявка уходит из «Моих» в «Историю», — и сбрасывать их порознь значило бы
  // однажды забыть половину.
  serviceRequests: (section: ServiceSection) => ['service-requests', 'list', section] as const,
  serviceRequest: (id: number) => ['service-requests', id] as const,
  serviceRequestHistory: (id: number) => ['service-requests', id, 'history'] as const,
  teacherRequests: (scope: 'teacher' | 'admin', filter: string) => ['teacher-requests', scope, 'list', filter] as const,
  teacherRequest: (scope: 'teacher' | 'admin', id: number) => ['teacher-requests', scope, id] as const,
  // Разделы Super Admin живут в том же пространстве 'service-requests': отмена своей
  // заявки меняет и «Все заявки», и журнал, и сбрасывать их порознь значило бы однажды
  // забыть половину.
  allServiceRequests: (filter: AllRequestsFilter, page: number) =>
    ['service-requests', 'admin', 'all', filter, page] as const,
  serviceAudit: (filter: AuditFilter, page: number) =>
    ['service-requests', 'admin', 'audit', filter, page] as const,
  assignedServiceRequests: (accountId: number) =>
    ['service-requests', 'admin', 'assigned', accountId] as const,
  gradeScale: ['grades', 'scale'] as const,
  // Журнал и итоги живут под общим префиксом 'gradebook': любая правка оценки
  // сбрасывает всё дерево одним вызовом — та же оценка стоит и в журнале, и в
  // среднем, из которого считается рекомендация итоговой.
  gradebookContext: ['gradebook', 'context'] as const,
  journal: (query: JournalQuery) =>
    [
      'gradebook',
      'journal',
      query.classId,
      query.subjectId,
      query.academicPeriodId,
      query.subgroupId ?? null,
      query.dateFrom ?? null,
      query.dateTo ?? null,
    ] as const,
  classFinals: (query: Omit<JournalQuery, 'dateFrom' | 'dateTo'>) =>
    [
      'gradebook',
      'final-grades',
      query.classId,
      query.subjectId,
      query.academicPeriodId,
      query.subgroupId ?? null,
    ] as const,
  // Ключ по слоту, а не по уроку: у всех дат одного занятия список общий, и при
  // переходе между датами он не перезапрашивается.
  lessonOccurrences: (scheduleLessonId: number) =>
    ['schedule-slots', scheduleLessonId, 'lessons'] as const,
  // Анонсы: публичная витрина и админский список кэшируются раздельно — у них
  // разная видимость, и сброс админского списка не должен трогать публичный.
  announcements: (filters: AnnouncementFilters) =>
    ['announcements', 'admin', filters.status ?? '', filters.grade ?? '', filters.page ?? 0] as const,
  announcement: (id: number) => ['announcements', 'admin', id] as const,
  publicAnnouncements: (grade: string) => ['announcements', 'public', 'list', grade] as const,
  publicAnnouncementGrades: ['announcements', 'public', 'grades'] as const,
  publicAnnouncement: (id: number) => ['announcements', 'public', id] as const,
  // Учебники: назначения живут в пространстве 'textbooks', учебники урока — под уроком.
  // Любое изменение назначений сбрасывает оба: у класса меняется и таблица, и выбор на уроке.
  textbookBindingOptions: ['textbooks', 'binding-options'] as const,
  teacherTextbookCard: (id: number) => ['textbooks', 'card', id] as const,
  textbookBindings: (filters: BindingFilters | null) => ['textbooks', 'bindings', filters] as const,
  schoolTextbookOptions: ['textbooks', 'school', 'options'] as const,
  schoolTextbookBindings: (filters: BindingFilters | null) => ['textbooks', 'school', 'bindings', filters] as const,
  schoolTextbookCatalog: (filters: CatalogFilters) => ['textbooks', 'school', 'catalog', filters] as const,
  lessonTextbooks: (lessonId: number) => ['lessons', lessonId, 'textbooks'] as const,
  // Ежемесячная обратная связь учителя (monthly-feedback-contract §7). Листы месяца лежат под
  // общим префиксом: закрытие месяца снимает `editable` сразу у всех.
  monthlyFeedbackMonths: ['monthly-feedback', 'teacher', 'months'] as const,
  monthlyFeedbackHistoryFilters: ['monthly-feedback', 'teacher', 'history-filters'] as const,
  monthlyFeedbackMonth: (month: string) => ['monthly-feedback', 'teacher', 'month', month] as const,
  monthlyFeedbackSheets: (month: string) => ['monthly-feedback', 'teacher', 'sheet', month] as const,
  monthlyFeedbackSheet: (key: FeedbackSheetKey) =>
    ['monthly-feedback', 'teacher', 'sheet', key.month, key.classId, key.subjectId] as const,
};

/**
 * Классы действующего учебного года — выбор класса там, где работают с его нынешним
 * составом. Год спрашивается у сервера, а не берётся «последним по имени»: активный год
 * — это его статус, и на границе лет список иначе показал бы прошлогодние классы.
 */
export function useAdminActiveClasses(enabled: boolean) {
  return useQuery({
    queryKey: keys.adminActiveClasses,
    enabled,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const years = await request<Schema<'PageAcademicYearView'>>(
        `/admin/academic-years${pageQuery({ page: 0, size: 100 })}`, { signal },
      );
      const activeYear = (years.content ?? []).find((year) => year.status === 'ACTIVE');
      const classes = await request<Schema<'PageSchoolClassView'>>(
        `/admin/classes${pageQuery({
          academicYearId: activeYear?.id,
          status: 'ACTIVE',
          page: 0,
          size: 200,
        })}`,
        { signal },
      );
      return (classes.content ?? [])
        .filter((item) => item.id != null)
        .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'ru', { numeric: true }));
    },
  });
}

/** Действующий состав класса. Архивные ученики доступ уже не получают. */
export function useAdminClassStudents(classId: number | null) {
  return useQuery({
    queryKey: keys.adminClassStudents(classId ?? 0),
    enabled: classId != null && classId > 0,
    queryFn: async ({ signal }) => {
      const page = await request<Schema<'PageStudentProfileView'>>(
        `/admin/students${pageQuery({ classId: classId as number, status: 'ACTIVE', page: 0, size: 200 })}`,
        { signal },
      );
      return (page.content ?? [])
        .filter((student) => student.id != null)
        .sort((a, b) => `${a.lastName ?? ''} ${a.firstName ?? ''}`.localeCompare(
          `${b.lastName ?? ''} ${b.firstName ?? ''}`, 'ru', { sensitivity: 'base' },
        ));
    },
  });
}

/** Load every teacher page: a class teacher must not disappear after the first page. */
export function useAdminHomeroomTeachers(enabled: boolean) {
  return useQuery({
    queryKey: keys.adminHomeroomTeachers,
    enabled,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const teachers: Schema<'TeacherProfileView'>[] = [];
      for (let page = 0; ; page++) {
        signal.throwIfAborted();
        const result = await request<Schema<'PageTeacherProfileView'>>(
          `/admin/teachers${pageQuery({ page, size: 100 })}`,
          { signal },
        );
        teachers.push(...(result.content ?? []));
        if (result.last === true
          || (result.totalPages != null && page + 1 >= result.totalPages)
          || (result.totalPages == null && (result.content?.length ?? 0) < 100)) break;
      }
      return teachers
        .filter((teacher) => teacher.id != null
          && teacher.status === 'ACTIVE'
          && (teacher.accountStatus === 'ACTIVE' || teacher.accountStatus === 'NOT_ACTIVATED'))
        .sort((a, b) => `${a.lastName ?? ''} ${a.firstName ?? ''}`.localeCompare(
          `${b.lastName ?? ''} ${b.firstName ?? ''}`, 'ru', { sensitivity: 'base' },
        ));
    },
  });
}

export function useCreateSchoolClass() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Schema<'CreateSchoolClassRequest'>) =>
      request<Schema<'SchoolClassView'>>('/admin/classes', { method: 'POST', body }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.adminClasses });
    },
  });
}

export function useAdminHomeroomCurrent(classId: number) {
  return useQuery({
    queryKey: keys.adminHomeroomCurrent(classId),
    enabled: Number.isSafeInteger(classId) && classId > 0,
    queryFn: ({ signal }) => request<Schema<'HomeroomCurrentView'>>(
      `/admin/classes/${classId}/homeroom-teacher`, { signal },
    ),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function useAdminHomeroomHistory(classId: number) {
  return useInfiniteQuery({
    queryKey: keys.adminHomeroomHistory(classId),
    enabled: Number.isSafeInteger(classId) && classId > 0,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => request<Schema<'HomeroomHistoryPageView'>>(
      `/admin/classes/${classId}/homeroom-teacher/history${pageQuery({ page: pageParam, size: 20 })}`,
      { signal },
    ),
    getNextPageParam: (lastPage, _pages, lastPageParam) => lastPage.hasMore ? lastPageParam + 1 : undefined,
  });
}

export function usePutAdminHomeroom(classId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Schema<'PutHomeroomTeacherRequest'>) =>
      request<Schema<'HomeroomCurrentView'>>(`/admin/classes/${classId}/homeroom-teacher`, {
        method: 'PUT', body,
      }),
    onSuccess: (current) => {
      client.setQueryData(keys.adminHomeroomCurrent(classId), current);
      void client.invalidateQueries({ queryKey: keys.adminHomeroomHistory(classId) });
      void client.invalidateQueries({ queryKey: keys.adminClasses });
      void client.invalidateQueries({ queryKey: keys.myClassContext });
    },
  });
}

export function useRemoveAdminHomeroom(classId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Schema<'RemoveHomeroomTeacherRequest'>) =>
      request<Schema<'HomeroomCurrentView'>>(`/admin/classes/${classId}/homeroom-teacher/remove`, {
        method: 'POST', body,
      }),
    onSuccess: (current) => {
      client.setQueryData(keys.adminHomeroomCurrent(classId), current);
      void client.invalidateQueries({ queryKey: keys.adminHomeroomHistory(classId) });
      void client.invalidateQueries({ queryKey: keys.adminClasses });
      void client.invalidateQueries({ queryKey: keys.myClassContext });
    },
  });
}

export function useTeacherWorkspaceHome(page = 0) {
  return useQuery({
    queryKey: keys.teacherWorkspaceHome(page),
    queryFn: ({ signal }) => teacherWorkspaceApi.home(page, signal),
  });
}

export function useTeacherWorkspaceFolders(page = 0, enabled = true) {
  return useQuery({
    queryKey: keys.teacherWorkspaceFolders(page),
    queryFn: ({ signal }) => teacherWorkspaceApi.folders(page, signal),
    enabled,
  });
}

export function useTeacherWorkspaceFolder(id: number, page = 0, enabled = true) {
  return useQuery({
    queryKey: keys.teacherWorkspaceFolder(id, page),
    queryFn: ({ signal }) => teacherWorkspaceApi.folder(id, page, signal),
    enabled,
  });
}

export function useTeacherWorkspaceSection(code: string, page = 0, enabled = true) {
  return useQuery({
    queryKey: keys.teacherWorkspaceSection(code, page),
    queryFn: ({ signal }) => teacherWorkspaceApi.section(code, page, signal),
    enabled,
  });
}

export function useTeacherWorkspaceSearch(query: WorkspaceSearchQuery, enabled = true) {
  return useQuery({
    queryKey: keys.teacherWorkspaceSearch(query),
    queryFn: ({ signal }) => teacherWorkspaceApi.search(query, signal),
    enabled,
  });
}

export function useTeacherWorkspaceMaterials(page = 0) {
  return useQuery({
    queryKey: keys.teacherWorkspaceMaterials(page),
    queryFn: ({ signal }) => teacherWorkspaceApi.materials(page, signal),
  });
}

export function useTeacherWorkspaceMaterial(id: number | null) {
  return useQuery({
    queryKey: keys.teacherWorkspaceMaterial(id ?? 0),
    queryFn: ({ signal }) => teacherWorkspaceApi.material(id!, signal),
    enabled: id != null,
  });
}

export function useTeacherWorkspaceDependencies(id: number | null) {
  return useQuery({
    queryKey: keys.teacherWorkspaceDependencies(id ?? 0),
    queryFn: ({ signal }) => teacherWorkspaceApi.materialDependencies(id!, signal),
    enabled: id != null,
  });
}

function useWorkspaceMutation<T, V>(mutationFn: (variables: V) => Promise<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function useCreateWorkspaceFolder() {
  return useWorkspaceMutation(teacherWorkspaceApi.createFolder);
}

export function useRenameWorkspaceFolder() {
  return useWorkspaceMutation(({ id, name }: { id: number; name: string }) =>
    teacherWorkspaceApi.renameFolder(id, name));
}

export function useDeleteWorkspaceFolder() {
  return useWorkspaceMutation(teacherWorkspaceApi.deleteFolder);
}

export function useAttachWorkspaceFolderItem() {
  return useWorkspaceMutation(({ folderId, itemId }: { folderId: number; itemId: number }) =>
    teacherWorkspaceApi.attachToFolder(folderId, itemId));
}

export function useDetachWorkspaceFolderItem() {
  return useWorkspaceMutation(({ folderId, itemId }: { folderId: number; itemId: number }) =>
    teacherWorkspaceApi.detachFromFolder(folderId, itemId));
}

export function useUploadWorkspaceFile() {
  return useWorkspaceMutation(teacherWorkspaceApi.uploadFile);
}

export function useCreateWorkspaceLink() {
  return useWorkspaceMutation(teacherWorkspaceApi.createLink);
}

export function useRenameWorkspaceMaterial() {
  return useWorkspaceMutation(({ id, title }: { id: number; title: string }) =>
    teacherWorkspaceApi.renameMaterial(id, { title }));
}

export function useDeleteWorkspaceMaterial() {
  return useWorkspaceMutation(({ id, revision }: { id: number; revision: string }) =>
    teacherWorkspaceApi.deleteMaterial(id, revision));
}

export function useAttachWorkspaceDocumentToHomework() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ homeworkId, itemId }: { homeworkId: number; itemId: number }) =>
      teacherWorkspaceApi.attachDocumentToHomework(homeworkId, itemId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['homework'] });
      void client.invalidateQueries({ queryKey: keys.teacherWorkspace });
    },
  });
}

export function useAttachWorkspaceDocumentToLesson() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, itemId, visibleToStudents }: {
      lessonId: number;
      itemId: number;
      visibleToStudents: boolean;
    }) => teacherWorkspaceApi.attachDocumentToLesson(lessonId, itemId, visibleToStudents),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['lessons'] });
      void client.invalidateQueries({ queryKey: keys.teacherWorkspace });
    },
  });
}

export function useTestAiOverview() {
  return useQuery({
    queryKey: keys.testAiOverview,
    queryFn: ({ signal }) => testTemplateApi.aiOverview(signal),
    refetchInterval: (query) => {
      const status = query.state.data?.latestJob?.status;
      return status === 'PENDING' || status === 'RUNNING' ? 2000 : false;
    },
    refetchIntervalInBackground: true,
  });
}

export function useTestSubjectContext() {
  return useQuery({queryKey:keys.testSubjectContext,queryFn:({signal}) => testTemplateApi.subjectContext(signal)});
}

export function useSchoolSubjects(status: SchoolRecordStatus | 'ALL') {
  return useQuery({queryKey:keys.schoolSubjects(status),queryFn:() => listSchoolSubjects({status})});
}
export function useSaveSchoolSubject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({id,name,formulaProfile}:{id?:number;name:string;formulaProfile:FormulaProfile}) =>
      id == null ? createSchoolSubject(name,formulaProfile) : updateSchoolSubject(id,name,formulaProfile),
    onSuccess: () => { void client.invalidateQueries({queryKey:['school-subjects']}); void client.invalidateQueries({queryKey:keys.testSubjectContext}); },
  });
}
// ---- Итоговая аттестация по предметам: настройки (Admin) ----

/** Учебные годы школы — выбор года в блоке «Итоговая аттестация» предмета. Новые сверху. */
export function useAdminAcademicYears(enabled = true) {
  return useQuery({
    queryKey: keys.adminAcademicYears,
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const page = await request<Schema<'PageAcademicYearView'>>(
        `/admin/academic-years${pageQuery({ page: 0, size: 100 })}`, { signal },
      );
      return (page.content ?? []).filter((year) => year.id != null && year.status !== 'ARCHIVED')
        .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''));
    },
  });
}

/** Действующие классы года — «Кому применить»: параллели и классы берутся отсюда, а не константой. */
export function useAdminYearClasses(yearId: number | null) {
  return useQuery({
    queryKey: keys.adminYearClasses(yearId),
    enabled: yearId != null,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const page = await request<Schema<'PageSchoolClassView'>>(
        `/admin/classes${pageQuery({ academicYearId: yearId as number, status: 'ACTIVE', page: 0, size: 300 })}`, { signal },
      );
      return (page.content ?? []).filter((item) => item.id != null)
        .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'ru', { numeric: true }));
    },
  });
}

/** Версии настроек года: одного предмета или всех (колонка «Аттестация»). */
export function useAttestationSettings(yearId: number | null, subjectId: number | null = null) {
  return useQuery({
    queryKey: keys.attestationSettings(yearId, subjectId),
    enabled: yearId != null,
    queryFn: ({ signal }) => attestationSettingsApi.list(yearId as number, subjectId, signal),
    retry: (count, error) => !(error instanceof ApiError && [403, 404].includes(error.status)) && count < 1,
  });
}

export function useAttestationSettingsHistory(yearId: number | null, subjectId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.attestationSettingsHistory(yearId, subjectId),
    enabled: enabled && yearId != null && subjectId != null,
    queryFn: ({ signal }) => attestationSettingsApi.history(yearId as number, subjectId as number, signal),
  });
}

/**
 * Предпросмотр сохранения на каждое изменение формы. Ответ прежнего тела держится, пока едет
 * новый: иначе предупреждения под формой мигали бы на каждом щелчке.
 */
export function useAttestationPreview(body: import('@/lib/attestationSettingsApi').AttestationSettingRequest | null) {
  return useQuery<import('@/lib/attestationSettingsApi').AttestationPreview>({
    queryKey: keys.attestationPreview(body),
    enabled: body != null,
    placeholderData: (previous) => previous,
    staleTime: 0,
    queryFn: ({ signal }) => attestationSettingsApi.preview(body!, signal),
    retry: false,
  });
}

/**
 * Сохранение и отмена меняют и список версий, и то, что видит журнал (формат, полугодие, СОЧ),
 * поэтому сбрасываются все три дерева.
 */
function useAttestationSettingCommand<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['attestation-settings'] }),
      qc.invalidateQueries({ queryKey: ['attestation-periods'] }),
      qc.invalidateQueries({ queryKey: ['gradebook'] }),
    ]),
  });
}

export function useSaveAttestationSetting() {
  return useAttestationSettingCommand((body: import('@/lib/attestationSettingsApi').AttestationSettingRequest) =>
    attestationSettingsApi.save(body));
}

export function useCancelAttestationSetting() {
  return useAttestationSettingCommand((settingId: number) => attestationSettingsApi.cancel(settingId));
}

/** Периоды аттестации класса по предмету: «1 четверть» или «1 полугодие» в фильтре экрана итогов. */
export function useAttestationPeriods(classId: number | null, subjectId: number | null) {
  return useQuery({
    queryKey: keys.attestationPeriods(classId, subjectId),
    enabled: classId != null && subjectId != null,
    staleTime: 60_000,
    queryFn: ({ signal }) => attestationSettingsApi.periods(classId as number, subjectId as number, signal),
    retry: (count, error) => !(error instanceof ApiError && [403, 404].includes(error.status)) && count < 1,
  });
}

export function useArchiveSchoolSubject() {
  const client = useQueryClient();
  return useMutation({mutationFn:archiveSchoolSubject,onSuccess:() => {
    void client.invalidateQueries({queryKey:['school-subjects']}); void client.invalidateQueries({queryKey:keys.testSubjectContext});
  }});
}

export function useStartTestAiGeneration() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: TestAiRequest; key: string }) => testTemplateApi.startAi(body, key),
    onSuccess: (job) => {
      client.setQueryData<TestAiOverview>(keys.testAiOverview,
        (old) => old ? { ...old, latestJob: job } : old);
      void client.invalidateQueries({ queryKey: keys.testAiOverview });
      void client.invalidateQueries({ queryKey: keys.homeworkAiQuota });
    },
  });
}

export function useUploadHomeworkQuestionImage() {
  return useMutation({ mutationFn: testTemplateApi.uploadImage });
}

export function useTestTemplate(id: number | null) {
  return useQuery({
    queryKey: keys.testTemplate(id ?? 0),
    queryFn: ({ signal }) => testTemplateApi.current(id!, signal),
    enabled: id != null,
  });
}

export function useTestTemplateTarget(homeworkId: number | null) {
  return useQuery({
    queryKey: keys.testTemplateTarget(homeworkId ?? 0),
    queryFn: ({ signal }) => testTemplateApi.target(homeworkId!, signal),
    enabled: homeworkId != null,
  });
}

export function useCreateTestTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: Schema<'HomeworkTestTemplateSaveRequest'>; key: string }) =>
      testTemplateApi.create(body, key),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function useCreateTestTemplateFromQuestions() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: Schema<'HomeworkTestTemplateCreateFromQuestionsRequest'>; key: string }) =>
      testTemplateApi.createFromQuestions(body, key),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function useVersionTestTemplateFromQuestions(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: Schema<'HomeworkTestTemplateVersionFromQuestionsRequest'>; key: string }) =>
      testTemplateApi.versionFromQuestions(id, body, key),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function useRenameTestTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: number; title: string }) => testTemplateApi.rename(id, { title }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function useTestTemplateDependencies(id: number | null) {
  return useQuery({
    queryKey: keys.testTemplateDependencies(id ?? 0),
    queryFn: ({ signal }) => testTemplateApi.dependencies(id!, signal),
    enabled: id != null,
  });
}

export function useDeleteTestTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dependencies }: { id: number; dependencies: Awaited<ReturnType<typeof testTemplateApi.dependencies>> }) =>
      testTemplateApi.delete(id, dependencies),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function useApplyTestTemplate(homeworkId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: Schema<'HomeworkTestTemplateApplyRequest'>; key: string }) =>
      testTemplateApi.apply(homeworkId, body, key),
    onSuccess: () => client.invalidateQueries({ queryKey: ['homework'] }),
  });
}

export function useLessonPreparation(id: number | null) {
  return useQuery({
    queryKey: keys.lessonPreparation(id ?? 0),
    queryFn: ({ signal }) => lessonPreparationApi.current(id!, signal),
    enabled: id != null,
  });
}

export function useLessonPreparationTarget(lessonId: number | null) {
  return useQuery({
    queryKey: keys.lessonPreparationTarget(lessonId ?? 0),
    queryFn: ({ signal }) => lessonPreparationApi.target(lessonId!, signal),
    enabled: lessonId != null,
  });
}

/** «Следующий урок этого класса» для «Использовать повторно»: без кэша — расписание идёт. */
export function useNextTaughtLesson(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.nextTaughtLesson(lessonId ?? 0),
    queryFn: ({ signal }) => lessonsApi.nextTaught(lessonId!, signal),
    enabled: enabled && lessonId != null,
    staleTime: 0,
  });
}

/**
 * Перенос подготовки урока. Предпросмотр без кэша: по нему подтверждают замену чужого
 * состояния цели, и его ревизия обязана быть свежей — иначе сохранение ответит 409.
 */
export function useLessonPreparationCopyPreview(sourceLessonId: number, targetLessonId: number | null) {
  return useQuery({
    queryKey: keys.lessonPreparationCopyPreview(sourceLessonId, targetLessonId ?? 0),
    queryFn: ({ signal }) => lessonPreparationApi.copyPreview(sourceLessonId, targetLessonId!, signal),
    enabled: targetLessonId != null,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useCopyLessonPreparation(sourceLessonId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Schema<'LessonPreparationCopyRequest'>) => lessonPreparationApi.copy(sourceLessonId, body),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['lessons'] }),
  });
}

export function useCreateLessonPreparation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: lessonPreparationApi.create,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
  });
}

export function usePreparationAiOverview(enabled = true) {
  return useQuery({
    queryKey: keys.preparationAiOverview,
    queryFn: ({ signal }) => lessonPreparationApi.aiOverview(signal),
    enabled,
    refetchInterval: (query) => {
      const status = query.state.data?.latestJob?.status;
      return status === 'PENDING' || status === 'RUNNING' ? 2000 : false;
    },
    refetchIntervalInBackground: true,
  });
}

export function usePreparationAiSource(type: NonNullable<PreparationAiRequest['sourceType']>, source: AiSourceRef | null) {
  return useQuery({
    queryKey: keys.preparationAiSource(type, source),
    queryFn: ({ signal }) => lessonPreparationApi.aiSource(type, source!, signal),
    enabled: source != null,
    retry: false,
    staleTime: 60_000,
  });
}

export function useStartPreparationAiGeneration() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: PreparationAiRequest; key: string }) => lessonPreparationApi.startAi(body, key),
    onSuccess: (job) => {
      client.setQueryData<PreparationAiOverview>(keys.preparationAiOverview,
        (old) => old ? { ...old, latestJob: job } : old);
      void client.invalidateQueries({ queryKey: keys.preparationAiOverview });
    },
  });
}

export function useApplyLessonPreparation(lessonId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Schema<'LessonPreparationApplyRequest'>) => lessonPreparationApi.apply(lessonId, body),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['lessons'] });
      void client.invalidateQueries({ queryKey: keys.teacherWorkspace });
    },
  });
}

// ---- Техника и инвентарь: раздел Super Admin (ТЗ «Техника и инвентарь») ----

/**
 * Свой профиль. Живёт до конца сессии: ни имя, ни роль, ни состав классов за время
 * работы не меняются, а спрашивают его и экран профиля, и карточка заявки — ей нужен
 * только `accountId`, чтобы понять, автор ли смотрящий.
 */
export function useMyProfile() {
  return useQuery({
    queryKey: keys.myProfile,
    queryFn: ({ signal }) => profileApi.me(signal),
    staleTime: Infinity,
  });
}

// ---- Центр уведомлений: лента учителя (ТЗ «Внутренние уведомления — Teacher») ----

/**
 * Карточки ленты учителя живут и пропадают сами — «урок через 10 минут» к звонку, «работы на проверку» после
 * проверки, — поэтому счётчик спрашивается раз в минуту, а не один раз за сессию.
 */
const CENTER_REFRESH_MS = 60_000;

export function useNotificationUnread(enabled: boolean) {
  return useQuery({
    queryKey: keys.notificationUnread,
    queryFn: ({ signal }) => notificationCenterApi.unread(signal),
    enabled,
    refetchInterval: CENTER_REFRESH_MS,
  });
}

/** Лента читается, пока панель открыта: закрытой ей обновляться незачем. `collection` — одна подборка. */
export function useNotificationCenter(enabled: boolean, collection: string | null = null) {
  return useQuery({
    queryKey: keys.notificationCenter(collection),
    queryFn: ({ signal }) => notificationCenterApi.page(signal, collection),
    enabled,
    staleTime: 0,
    refetchInterval: enabled ? CENTER_REFRESH_MS : false,
  });
}

/** Подборки колокольчика — первый экран панели. */
export function useNotificationCollections(enabled: boolean) {
  return useQuery({
    queryKey: keys.notificationCollections,
    queryFn: ({ signal }) => notificationCenterApi.collections(signal),
    enabled,
    staleTime: 0,
    refetchInterval: enabled ? CENTER_REFRESH_MS : false,
  });
}

export function useMarkCenterRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationCenterApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useMarkCenterAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ upTo, collection }: { upTo?: string; collection?: string | null } = {}) =>
      notificationCenterApi.markAllRead(upTo, collection),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useEquipmentDashboard(filters: EquipmentDashboardFilters) {
  return useQuery({
    queryKey: keys.equipmentDashboard(filters),
    queryFn: ({ signal }) => equipmentApi.dashboard(filters, signal),
    // Поиск и фильтры не мигают пустой таблицей, но между «В наличии» и «Выдано»
    // старые строки не переезжают: это разные состояния вещи, и показать их не на той
    // вкладке — соврать про то, где она сейчас.
    placeholderData: (previous, previousQuery) =>
      (previousQuery?.queryKey[2] as EquipmentDashboardFilters | undefined)?.state === filters.state
        ? previous
        : undefined,
  });
}

/** Справочник позиций: фильтр таблицы и выбор «добавить экземпляры в существующую». */
export function useEquipmentItems(query = '') {
  return useQuery({
    queryKey: keys.equipmentItems(query),
    queryFn: ({ signal }) => equipmentApi.items(query || undefined, signal),
  });
}

/** Карточка экземпляра. Открывается по клику в строке, поэтому запрос идёт по требованию. */
export function useEquipmentUnit(unitId: number | null) {
  return useQuery({
    queryKey: keys.equipmentUnit(unitId ?? 0),
    queryFn: ({ signal }) => equipmentApi.unit(unitId!, signal),
    enabled: unitId != null,
  });
}

export function useEquipmentHistory(filters: EquipmentHistoryFilters) {
  return useQuery({
    queryKey: keys.equipmentHistory(filters),
    queryFn: ({ signal }) => equipmentApi.history(filters, signal),
    // При листании держим страницу до ответа; смена фильтра показывает своё
    // loading-состояние, а не журнал от прошлого отбора.
    placeholderData: (previous, previousQuery) => {
      const before = previousQuery?.queryKey[2] as EquipmentHistoryFilters | undefined;
      return before?.action === filters.action && before?.itemId === filters.itemId
        ? previous
        : undefined;
    },
  });
}

/** Получатели: активные сотрудники школы. Пустой поиск — «покажи первых», а не ошибка. */
export function useEquipmentRecipients(query: string, enabled = true) {
  return useQuery({
    queryKey: keys.equipmentRecipients(query),
    queryFn: ({ signal }) => equipmentApi.recipients(query || undefined, signal),
    enabled,
  });
}

/**
 * Любая команда модуля сбрасывает раздел целиком.
 *
 * Точечная инвалидация здесь была бы ложной экономией: выдача меняет обе вкладки (строка
 * уходит из «В наличии» и появляется в «Выдано»), карточку, счётчики и журнал — событие
 * пишется на каждое действие. Раздел — это сотни строк, а не миллионы.
 */
function useEquipmentCommand<TArgs, TResult>(command: (args: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: command,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.equipment });
    },
  });
}

export function useCreateEquipmentItem() {
  return useEquipmentCommand(equipmentApi.createItem);
}

export function useUpdateEquipmentItem() {
  return useEquipmentCommand(
    ({ itemId, body }: { itemId: number; body: Schema<'UpdateEquipmentItemRequest'> }) =>
      equipmentApi.updateItem(itemId, body),
  );
}

export function useAddEquipmentUnits() {
  return useEquipmentCommand(
    ({ itemId, body }: { itemId: number; body: Schema<'AddEquipmentUnitsRequest'> }) =>
      equipmentApi.addUnits(itemId, body),
  );
}

export function useUpdateEquipmentUnit() {
  return useEquipmentCommand(
    ({ unitId, body }: { unitId: number; body: Schema<'UpdateEquipmentUnitRequest'> }) =>
      equipmentApi.updateUnit(unitId, body),
  );
}

export function useWriteOffEquipmentUnit() {
  return useEquipmentCommand(
    ({ unitId, body }: { unitId: number; body: Schema<'WriteOffEquipmentRequest'> }) =>
      equipmentApi.writeOff(unitId, body),
  );
}

export function useIssueEquipment() {
  return useEquipmentCommand(equipmentApi.issue);
}

export function useReturnEquipment() {
  return useEquipmentCommand(equipmentApi.returnUnits);
}

export function useTransferEquipment() {
  return useEquipmentCommand(equipmentApi.transfer);
}

export function useSetEquipmentProblem() {
  return useEquipmentCommand(
    ({ unitId, body }: { unitId: number; body: Schema<'SetEquipmentProblemRequest'> }) =>
      equipmentApi.setProblem(unitId, body),
  );
}

export function useResolveEquipmentProblem() {
  return useEquipmentCommand(
    ({ unitId, body }: { unitId: number; body: Schema<'ResolveEquipmentProblemRequest'> }) =>
      equipmentApi.resolveProblem(unitId, body),
  );
}

// ---- Physical keys: read-only Super Admin screen (KEYS-FE) ----

export function usePhysicalKeyDashboard(filters: KeyDashboardFilters) {
  return useQuery({
    queryKey: keys.physicalKeyDashboard(filters),
    queryFn: ({ signal }) => keysApi.dashboard(filters, signal),
    // Поиск/фильтр не мигает пустой таблицей, но между «На посту» и «Выданы»
    // старые строки не переезжают: это разные физические состояния ключа.
    placeholderData: (previous, previousQuery) =>
      (previousQuery?.queryKey[2] as KeyDashboardFilters | undefined)?.state === filters.state
        ? previous
        : undefined,
  });
}

export function usePhysicalKeyHistory(filters: KeyHistoryFilters) {
  return useQuery({
    queryKey: keys.physicalKeyHistory(filters),
    queryFn: ({ signal }) => keysApi.history(filters, signal),
    // При листании держим страницу до ответа; новый тип события сначала показывает
    // собственное loading-состояние, а не журнал от старого фильтра.
    placeholderData: (previous, previousQuery) =>
      (previousQuery?.queryKey[2] as KeyHistoryFilters | undefined)?.action === filters.action
        ? previous
        : undefined,
  });
}

// ---- Заявки на доступ (AUTH-BE-001) ----
export function useAccessRequests(filters: AccessRequestFilters) {
  return useQuery({
    queryKey: keys.accessRequestList(filters),
    queryFn: ({ signal }) => accessRequestsApi.list(filters, signal),
    // Поиск и роль не мигают пустой таблицей, а переход между полосами показывает
    // собственное loading: «Новые» и «Отклонены» — разные списки, а не фильтр одного.
    placeholderData: (previous, previousQuery) =>
      (previousQuery?.queryKey[2] as AccessRequestFilters | undefined)?.stage === filters.stage
        ? previous
        : undefined,
  });
}

export function useAccessRequestStats() {
  return useQuery({
    queryKey: keys.accessRequestStats,
    queryFn: ({ signal }) => accessRequestsApi.stats(signal),
  });
}

export function useAccessRequest(requestId: number) {
  return useQuery({
    queryKey: keys.accessRequest(requestId),
    enabled: Number.isSafeInteger(requestId) && requestId > 0,
    queryFn: ({ signal }) => accessRequestsApi.detail(requestId, signal),
  });
}

/** Подсказки нужны только на нерешённой заявке — решённую они уже ни на что не меняют. */
export function useAccessRequestSuggestions(requestId: number, enabled: boolean) {
  return useQuery({
    queryKey: keys.accessRequestSuggestions(requestId),
    enabled: enabled && Number.isSafeInteger(requestId) && requestId > 0,
    queryFn: ({ signal }) => accessRequestsApi.suggestions(requestId, signal),
  });
}

/**
 * Решение меняет не только карточку: этап заявки вычисляемый, и от него зависят и список,
 * и счётчик вкладки. Поэтому ответ кладётся в карточку, а реестр со статистикой
 * перечитываются — досчитывать их здесь значило бы завести вторую версию правила этапа.
 */
function useAccessRequestDecision<B>(
  requestId: number,
  decide: (body: B) => Promise<Schema<'AccessRequestDetailView'>>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: decide,
    onSuccess: (detail) => {
      client.setQueryData(keys.accessRequest(requestId), detail);
      void client.invalidateQueries({ queryKey: keys.accessRequestLists });
      void client.invalidateQueries({ queryKey: keys.accessRequestStats });
    },
  });
}

export function useApproveAccessRequest(requestId: number) {
  return useAccessRequestDecision(requestId, (body: Schema<'ApproveAccessRequestRequest'>) =>
    accessRequestsApi.approve(requestId, body));
}

export function useRejectAccessRequest(requestId: number) {
  return useAccessRequestDecision(requestId, (body: Schema<'RejectAccessRequestRequest'>) =>
    accessRequestsApi.reject(requestId, body));
}

/**
 * Журнал действий с доступом. Свежее сверху считает сервер — страница не пересортировывается,
 * иначе порядок внутри страницы разошёлся бы с порядком между страницами.
 */
export function useAccessJournal(filters: AccessJournalFilters) {
  return useQuery({
    queryKey: keys.accessJournal(filters),
    queryFn: ({ signal }) => accessJournalApi.list(filters, signal),
    placeholderData: (previous) => previous,
  });
}

/**
 * Разрешения учителям выпускать код — по ученику за запрос (AUTH-BE-001 §7.1).
 *
 * Запроса «разрешения всего класса» на сервере нет, поэтому список класса собирается
 * `useQueries`: у каждого ученика свой ключ, и выдача разрешения перечитывает строку
 * одного ученика, а не таблицу. Своего свода на клиенте не держим — он разошёлся бы с
 * сервером на первом же истёкшем сроке.
 */
export function useStudentCodeGrants(studentProfileIds: number[]) {
  return useQueries({
    queries: studentProfileIds.map((studentProfileId) => ({
      queryKey: keys.studentCodeGrant(studentProfileId),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        studentCodeGrantsApi.list(studentProfileId, signal),
    })),
  });
}

export function useGrantStudentCodeAccess() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ studentProfileId, teacherProfileId, expiresAt }: {
      studentProfileId: number;
      teacherProfileId: number;
      expiresAt?: string;
    }) => studentCodeGrantsApi.grant(studentProfileId, { teacherProfileId, expiresAt }),
    onSuccess: (_grant, variables) => {
      void client.invalidateQueries({ queryKey: keys.studentCodeGrant(variables.studentProfileId) });
      // Список учеников у учителя строится по разрешениям: пока он открыт в соседней
      // вкладке, выдача обязана его догнать.
      void client.invalidateQueries({ queryKey: keys.teacherStudentAccess });
    },
  });
}

export function useRevokeStudentCodeAccess() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ studentProfileId, grantId }: { studentProfileId: number; grantId: number }) =>
      studentCodeGrantsApi.revoke(studentProfileId, grantId),
    onSuccess: (_void, variables) => {
      void client.invalidateQueries({ queryKey: keys.studentCodeGrant(variables.studentProfileId) });
      void client.invalidateQueries({ queryKey: keys.teacherStudentAccess });
    },
  });
}

// ---- Дополнительные права учителя на учебные данные (STUDY-ACCESS-002) ----

/** Права учителя для карточки: действующие и истёкшие/отозванные отдельно. */
export function useTeacherStudyAccess(teacherProfileId: number | null | undefined) {
  return useQuery({
    queryKey: keys.studyAccessTeacher(teacherProfileId ?? 0),
    enabled: teacherProfileId != null,
    queryFn: ({ signal }) => studyAccessApi.teacherGrants(teacherProfileId as number, signal),
  });
}

/** Годы с классами, параллелями и счётчиками — справочник формы, открывается вместе с ней. */
export function useStudyAccessOptions(enabled = true) {
  return useQuery({
    queryKey: keys.studyAccessOptions,
    enabled,
    queryFn: ({ signal }) => studyAccessApi.options(signal),
  });
}

export function useStudyAccessHistory(grantId: number | null) {
  return useQuery({
    queryKey: keys.studyAccessHistory(grantId ?? 0),
    enabled: grantId != null,
    queryFn: ({ signal }) => studyAccessApi.history(grantId as number, signal),
  });
}

/**
 * Свои права учителя. Без кэша между заходами: отзыв и истечение должны быть видны при
 * следующем открытии журнала (ТЗ §7), а не через пять минут.
 */
export function useMyStudyAccess(enabled = true) {
  return useQuery({
    queryKey: keys.studyAccessMine,
    enabled,
    staleTime: 0,
    queryFn: ({ signal }) => studyAccessApi.mine(signal),
  });
}

/**
 * Любая команда меняет и карточку учителя, и реестр, и сводку «что останется после отзыва» у
 * соседних прав (`retainedElsewhere`), поэтому перечитывается весь раздел, а не одна строка.
 */
function useInvalidateStudyAccess() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: keys.studyAccess });
    void client.invalidateQueries({ queryKey: keys.accessJournals });
  };
}

/** Выдача: ключ выбирает экран — новый на новую отправку, тот же на «Повторить». */
export function useCreateStudyAccessGrant(teacherProfileId: number) {
  const invalidate = useInvalidateStudyAccess();
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: CreateStudyAccessGrant; idempotencyKey: string }) =>
      studyAccessApi.create(teacherProfileId, body, idempotencyKey),
    onSuccess: invalidate,
  });
}

export function useUpdateStudyAccessGrant() {
  const invalidate = useInvalidateStudyAccess();
  return useMutation({
    mutationFn: ({ grantId, body }: { grantId: number; body: UpdateStudyAccessGrant }) =>
      studyAccessApi.update(grantId, body),
    onSuccess: invalidate,
  });
}

export function useRevokeStudyAccessGrant() {
  const invalidate = useInvalidateStudyAccess();
  return useMutation({
    mutationFn: (grantId: number) => studyAccessApi.revoke(grantId),
    onSuccess: invalidate,
  });
}

// ---- Персональные коды учеников у учителя ----
export function useTeacherStudentAccess(enabled = true) {
  return useQuery({
    queryKey: keys.teacherStudentAccess,
    enabled,
    queryFn: ({ signal }) => teacherAccessCodesApi.list(signal),
  });
}

/**
 * Выпуск кода меняет состояние доступа ученика (`codeIssuedAt`), поэтому список
 * перечитывается. Сам выданный код в кэш не кладётся: он живёт только в компоненте,
 * который его показал, и повторно его взять неоткуда.
 */
export function useIssueStudentAccessCode() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ studentProfileId, confirmReissue }: { studentProfileId: number; confirmReissue: boolean }) =>
      teacherAccessCodesApi.issue(studentProfileId, confirmReissue),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.teacherStudentAccess });
    },
  });
}

const ADMISSIONS_POLL_MS = 30_000;

// ---- Subjects (read-only; sourced from unified school subjects) ----
export function useSubjects() {
  return useQuery({ queryKey: keys.subjects, queryFn: ({ signal }) => api.listSubjects(signal) });
}

// ---- Tests ----
export function useTests(useAiGeneration?: boolean) {
  return useQuery({
    queryKey: keys.tests(useAiGeneration),
    queryFn: ({ signal }) => api.listTests(useAiGeneration, signal),
  });
}

export function useTest(id: number | null) {
  return useQuery({
    queryKey: id ? keys.test(id) : ['tests', 'none'],
    queryFn: ({ signal }) => api.getTest(id as number, signal),
    enabled: id != null,
  });
}

/** Тесты выбранного класса — шаг «выбор теста» в окне «Добавить из другого теста». */
export function useTestsByGrade(grade: string | null) {
  return useQuery({
    queryKey: grade ? keys.testsByGrade(grade) : ['tests', 'grade', 'none'],
    queryFn: ({ signal }) => api.listTests(undefined, signal, grade as string),
    enabled: Boolean(grade),
  });
}

export function useTestQuestions(testId: number | null) {
  return useQuery({
    queryKey: testId != null ? keys.testQuestions(testId) : ['tests', 'questions', 'none'],
    queryFn: ({ signal }) => api.listTestQuestions(testId as number, signal),
    enabled: testId != null,
  });
}

export function useCreateTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TestRequest) => api.createTest(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      qc.invalidateQueries({ queryKey: keys.subjects });
    },
  });
}

/** Копия AI-теста во вступительные. Списки обеих вкладок живут под ключом `tests` — сбрасываем оба. */
export function useCopyTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: CopyTestRequest }) => api.copyTest(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tests'] });
    },
  });
}

export function useUpdateTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: TestRequest }) => api.updateTest(id, body),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      qc.invalidateQueries({ queryKey: keys.test(vars.id) });
    },
  });
}

export function useDeleteTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteTest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      qc.invalidateQueries({ queryKey: keys.subjects });
    },
  });
}

export function useAssignTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, applicantIds }: { id: number; applicantIds: number[] }) =>
      api.assignTest(id, applicantIds),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      qc.invalidateQueries({ queryKey: keys.test(vars.id) });
      qc.invalidateQueries({ queryKey: keys.applicants });
    },
  });
}

export function useChangeAssignmentVersion(testId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, versionNumber }: { assignmentId: number; versionNumber: number }) =>
      api.changeAssignmentVersion(testId, assignmentId, versionNumber),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      qc.invalidateQueries({ queryKey: keys.test(testId) });
      qc.invalidateQueries({ queryKey: keys.applicants });
    },
  });
}

// ---- Review / results ----
export function useResultsPage(status: string, search: string, page: number, size: number) {
  return useQuery({
    queryKey: keys.resultsPage(status, search, page, size),
    queryFn: ({ signal }) =>
      api.listResultsPage(
        {
          status: status === 'ALL' ? undefined : status,
          search: search.trim() || undefined,
          page,
          size,
        },
        signal,
      ),
  });
}

// ---- Applicants ----
export function useApplicants() {
  return useQuery({ queryKey: keys.applicants, queryFn: ({ signal }) => api.listApplicants(signal) });
}

export function useCreateApplicant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ApplicantRequest) => api.createApplicant(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.applicants }),
  });
}

export function useUpdateApplicant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ApplicantRequest }) => api.updateApplicant(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.applicants }),
  });
}

// ---- Materials ----
export function useMaterials(subjectId: number) {
  return useQuery({
    queryKey: keys.materials(subjectId),
    queryFn: ({ signal }) => api.listMaterials(subjectId, signal),
    refetchInterval: (query) => {
      const materials = query.state.data;
      if (materials?.some((m) => m.status === 'EXTRACTING' || m.status === 'UPLOADED')) {
        return 3000;
      }
      return false;
    },
  });
}

/**
 * Рисунок вопроса. Инвалидируется карточка теста: `imageUrl` живёт в вопросе, и без этого
 * редактор показывал бы старую картинку до перезагрузки страницы.
 */
export function useUploadQuestionImage(testId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, formData }: { questionId: number; formData: FormData }) =>
      api.uploadQuestionImage(questionId, formData),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.test(testId) }),
  });
}

export function useDeleteQuestionImage(testId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (questionId: number) => api.deleteQuestionImage(questionId),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.test(testId) }),
  });
}

export function useUploadMaterial(subjectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => api.uploadMaterial(formData),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.materials(subjectId) }),
  });
}

export function useUpdateMaterial(subjectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: MaterialUpdateRequest }) =>
      api.updateMaterial(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.materials(subjectId) }),
  });
}

export function useDeleteMaterial(subjectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteMaterial(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.materials(subjectId) }),
  });
}

export function useRetryMaterialExtract(subjectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.retryMaterialExtract(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.materials(subjectId) }),
  });
}

// ---- Test generation ----
export function useGenerateTest() {
  return useMutation({
    mutationFn: ({ testId, body }: { testId: number; body: GenerateTestRequest }) =>
      api.generateTest(testId, body),
  });
}

export function useImportQuestions() {
  return useMutation({
    mutationFn: ({
      testId,
      formData,
      useAiReader,
    }: {
      testId: number;
      formData: FormData;
      useAiReader: boolean;
    }) => api.importQuestions(testId, formData, useAiReader),
  });
}

export function useImportQuestionText() {
  return useMutation({ mutationFn: ({ testId, sourceText }: { testId: number; sourceText: string }) =>
    api.importQuestionText(testId, sourceText) });
}

/** Вариант вопроса с AI. Ничего не сохраняет — результат уходит в предпросмотр. */
export function useAiQuestionVariant() {
  return useMutation({
    mutationFn: ({ question, testId }: { question: QuestionRequest; testId?: number }) => api.aiQuestionVariant(question, testId),
  });
}

export function useGenerationJob(jobId: number | null) {
  return useQuery({
    queryKey: jobId ? keys.generationJob(jobId) : ['generation-jobs', 'none'],
    queryFn: ({ signal }) => api.getGenerationJob(jobId as number, signal),
    enabled: jobId != null,
    refetchInterval: (query) => {
      const job = query.state.data;
      if (!job) return 4000;
      if (job.status === 'PENDING' || job.status === 'RUNNING') return 4000;
      return false;
    },
  });
}

export function useGenerationJobs(testId: number | null) {
  return useQuery({
    queryKey: testId != null ? keys.generationJobs(testId) : ['generation-jobs', 'list', 'none'],
    queryFn: ({ signal }) => api.listGenerationJobs(testId as number, signal),
    enabled: testId != null,
  });
}

// ---- Admissions admin (monitoring & notifications) ----

export function useAdmissionsUnreadCount() {
  return useQuery({
    queryKey: keys.admissionsUnreadCount,
    queryFn: ({ signal }) => api.getAdmissionsUnreadCount(signal),
    refetchInterval: ADMISSIONS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useAdmissionsNotifications(unread?: boolean) {
  return useQuery({
    queryKey: keys.admissionsNotifications(unread),
    queryFn: ({ signal }) => api.listAdmissionsNotifications({ unread, page: 0, size: 15 }, signal),
    refetchInterval: ADMISSIONS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.markAdmissionsNotificationRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions', 'notifications'] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.markAllAdmissionsNotificationsRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions', 'notifications'] });
    },
  });
}

export function useMonitoringAttempts(status?: string) {
  return useInfiniteQuery({
    queryKey: keys.monitoringAttempts(status),
    queryFn: ({ pageParam = 0, signal }) =>
      api.listMonitoringAttempts(
        { status: status === 'ALL' ? undefined : status, page: pageParam, size: 50 },
        signal,
      ),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.number + 1 < last.totalPages ? last.number + 1 : undefined,
    refetchInterval: ADMISSIONS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useAttemptLogs(attemptId: number | null) {
  return useInfiniteQuery({
    queryKey: keys.attemptLogs(attemptId ?? 0),
    queryFn: ({ pageParam = 0, signal }) =>
      api.getAttemptLogs(attemptId as number, pageParam, 20, signal),
    enabled: attemptId != null,
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.number + 1 < last.totalPages ? last.number + 1 : undefined,
  });
}

export function useAllowRetake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: number) => api.allowRetake(assignmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions', 'attempts'] });
    },
  });
}

// ---- Уроки (карточка урока) ----

/** 404 здесь — это «нет доступа к уроку» (ТЗ §6.12), а не сбой: повторять нечего. */
function isMissingLesson(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function useLesson(lessonId: number | null) {
  return useQuery({
    queryKey: keys.lesson(lessonId ?? 0),
    queryFn: ({ signal }) => lessonsApi.card(lessonId as number, signal),
    enabled: lessonId != null,
    retry: (failureCount, error) => !isMissingLesson(error) && failureCount < 2,
  });
}

export function useWorkspaceLessonTargets(dateFrom: string, dateTo: string, page: number) {
  return useQuery({
    queryKey: keys.workspaceLessonTargets(dateFrom, dateTo, page),
    queryFn: ({ signal }) => lessonsApi.list({ dateFrom, dateTo, status: 'ACTIVE', page, size: 20 }, signal),
  });
}

/**
 * Урок для пункта «Текущий урок».
 *
 * `staleTime: 0` и перезапрос при каждом входе — не перестраховка, а требование ТЗ §4:
 * урок, на который ведёт пункт меню, обязан меняться по времени сам, и каждое нажатие
 * определяет актуальный урок заново. Кэшированный ответ означал бы, что после звонка
 * пункт ещё какое-то время ведёт в закончившийся урок.
 *
 * Открытую карточку это не трогает: она живёт своим `useLesson(id)` и по времени не
 * переключается — начавшийся следующий урок не должен выдёргивать учителя из работы.
 */
export function useCurrentLesson(enabled = true) {
  return useQuery({
    queryKey: keys.currentLesson,
    queryFn: ({ signal }) => lessonsApi.current(undefined, signal),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    enabled,
  });
}

/**
 * Журнал урока. Права на него бэкенд считает сам, поэтому запрос включается
 * только там, где карточка уже вернула соответствующую capability — иначе экран
 * ходил бы за гарантированным 403.
 */
export function useLessonHistory(lessonId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.lessonHistory(lessonId ?? 0),
    queryFn: ({ signal }) => lessonsApi.history(lessonId as number, { size: 50 }, signal),
    enabled: lessonId != null && enabled,
  });
}

/**
 * Домашние задания урока — обе вкладки сразу.
 *
 * Вкладок у карточки урока нет и быть не должно: завершённое и отменённое задание для
 * урока такая же часть картины «что было задано», как актуальное. Вкладки принадлежат
 * ленте учителя (HOMEWORK-005.1 §4.1), а здесь список короткий и целиком про один урок.
 *
 * Включается там, где карточка урока уже вернула `VIEW_STUDENTS`: этим правом бэкенд
 * отличает того, кто видит урок «изнутри» (администратор и оба учителя), от участника —
 * у ученика и родителя своя лента заданий, и здесь их ждал бы гарантированный 403.
 */
export function useLessonHomework(lessonId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.lessonHomework(lessonId ?? 0),
    queryFn: async ({ signal }): Promise<Homework[]> => {
      const [actual, history] = await Promise.all([
        homeworkApi.list({ scope: 'ACTUAL', lessonId: lessonId as number, size: 100 }, signal),
        homeworkApi.list({ scope: 'HISTORY', lessonId: lessonId as number, size: 100 }, signal),
      ]);
      return [...(actual.content ?? []), ...(history.content ?? [])];
    },
    enabled: lessonId != null && enabled,
  });
}

export function useLessonStudents(lessonId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.lessonStudents(lessonId ?? 0),
    queryFn: ({ signal }) => lessonsApi.students(lessonId as number, signal),
    enabled: lessonId != null && enabled,
  });
}

/**
 * Разовые изменения урока: замена и отмена.
 *
 * Ответ каждой команды — карточка целиком, поэтому она кладётся в кэш напрямую.
 * Инвалидировать `keys.lesson` при этом нельзя: он префикс ключей посещаемости,
 * истории и разрешения, и общий сброс тут же перезапросил бы то, что мы положили.
 * Поэтому зависимые ключи перечислены поимённо — каждый со своей причиной.
 */
function useLessonCommand<TVars>(
  lessonId: number,
  mutationFn: (vars: TVars) => Promise<Lesson>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (lesson) => {
      qc.setQueryData(keys.lesson(lessonId), lesson);
      // Отмена гасит витрину посещаемости, восстановление возвращает её черновиком.
      qc.invalidateQueries({ queryKey: keys.attendanceSheet(lessonId) });
      // Смена ведущего меняет `writeState` листа оценок — кнопки должны погаснуть.
      qc.invalidateQueries({ queryKey: keys.lessonGradeSheet(lessonId) });
      // Новое назначение всегда начинается без права на оценки (GRADES-002 §12).
      qc.invalidateQueries({ queryKey: keys.lessonGradePermission(lessonId) });
      qc.invalidateQueries({ queryKey: keys.lessonHistory(lessonId) });
    },
  });
}

export function useCancelLesson(lessonId: number) {
  return useLessonCommand(lessonId, (vars: { comment?: string }) =>
    lessonAdminApi.cancel(lessonId, vars),
  );
}

export function useRestoreLesson(lessonId: number) {
  return useLessonCommand(lessonId, () => lessonAdminApi.restore(lessonId));
}

export function useAssignSubstitute(lessonId: number) {
  return useLessonCommand(lessonId, (vars: { teacherProfileId: number; reason?: string }) =>
    lessonAdminApi.assignSubstitute(lessonId, vars),
  );
}

export function useRemoveSubstitute(lessonId: number) {
  return useLessonCommand(lessonId, () => lessonAdminApi.removeSubstitute(lessonId));
}

/**
 * Разрешение замещающему работать с оценками. Спрашивается только при действующей
 * замене: без неё бэкенд отвечает 409 `GRADE_PERMISSION_NO_SUBSTITUTION`, и ходить
 * за гарантированной ошибкой ради выключенного переключателя незачем.
 */
/**
 * Тема и комментарий урока. Ответ темы — карточка целиком, ответ комментария — только
 * он сам, поэтому карточку после него перезапрашиваем: в ней лежит `comment` с автором
 * и временем правки, собирать который на клиенте значило бы разойтись с сервером.
 */
export function useSaveLessonTopic(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (topic: string) =>
      topic.trim()
        ? lessonTeachingApi.setTopic(lessonId, topic.trim())
        : lessonTeachingApi.clearTopic(lessonId),
    onSuccess: (lesson) => {
      qc.setQueryData(keys.lesson(lessonId), lesson);
      qc.invalidateQueries({ queryKey: keys.lessonHistory(lessonId) });
    },
  });
}

export function useSaveLessonComment(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      if (body.trim()) await lessonTeachingApi.setComment(lessonId, body.trim());
      else await lessonTeachingApi.clearComment(lessonId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.lesson(lessonId) });
      qc.invalidateQueries({ queryKey: keys.lessonHistory(lessonId) });
    },
  });
}

/**
 * Отметка «ДЗ не задано» и её отмена.
 *
 * Ответ — карточка целиком, поэтому она кладётся в кэш, а не перезапрашивается: в ней
 * лежит `homeworkState`, посчитанный по всем заданиям урока.
 *
 * Список заданий урока при этом сбрасывается: отметку снимает публикация задания, и
 * после неё блок обязан показать и новое состояние, и само задание. `keys.lesson`
 * общим сбросом не трогаем — он префикс ключей посещаемости, истории и оценок.
 */
export function useSetHomeworkNotAssigned(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notAssigned: boolean) =>
      notAssigned
        ? lessonTeachingApi.markHomeworkNotAssigned(lessonId)
        : lessonTeachingApi.clearHomeworkNotAssigned(lessonId),
    onSuccess: (lesson) => {
      qc.setQueryData(keys.lesson(lessonId), lesson);
      qc.invalidateQueries({ queryKey: keys.lessonHomework(lessonId) });
      qc.invalidateQueries({ queryKey: keys.lessonHistory(lessonId) });
    },
  });
}

export function useGradePermission(lessonId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.lessonGradePermission(lessonId ?? 0),
    queryFn: ({ signal }) => substitutionApi.gradePermission(lessonId as number, signal),
    enabled: lessonId != null && enabled,
  });
}

export function useSetGradePermission(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (canManageGrades: boolean) =>
      substitutionApi.setGradePermission(lessonId, canManageGrades),
    onSuccess: (permission) => {
      qc.setQueryData(keys.lessonGradePermission(lessonId), permission);
      // Право писать оценки у замещающего меняется — лист урока об этом знает.
      qc.invalidateQueries({ queryKey: keys.lessonGradeSheet(lessonId) });
      qc.invalidateQueries({ queryKey: keys.lessonHistory(lessonId) });
    },
  });
}

/**
 * Все даты одного занятия — уроки, порождённые тем же слотом расписания.
 *
 * Без диапазона дат: горизонт генерации и учебный год ограничивают выборку сами, а
 * любое окно вроде «±два месяца» пришлось бы придумывать — и оно всё равно обрезало
 * бы кому-нибудь нужную дату. Отбор идёт по физическому слоту (класс, подгруппа,
 * день недели, время), поэтому переживает переиздание расписания с новыми id строк.
 */
export function useLessonOccurrences(scheduleLessonId: number | null | undefined) {
  return useQuery({
    queryKey: keys.lessonOccurrences(scheduleLessonId ?? 0),
    queryFn: ({ signal }) =>
      lessonsApi.list({ scheduleLessonId: scheduleLessonId as number, size: 200 }, signal),
    enabled: scheduleLessonId != null,
  });
}

// ---- Посещаемость урока ----

/**
 * Лист посещаемости. Включается только там, где карточка урока уже вернула
 * `VIEW_ATTENDANCE`: без неё бэкенд ответит 403, и ходить за гарантированной
 * ошибкой ради выключенной плитки незачем.
 *
 * Не переспрашивается при возврате фокуса: лист правят несколько человек, но
 * подменять его под руками у того, кто сейчас расставляет отметки, — худшее из
 * возможных решений. Расхождение ловит `expectedVersion`, и о нём говорят прямо.
 */
export function useAttendanceSheet(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.attendanceSheet(lessonId ?? 0),
    queryFn: ({ signal }) => attendanceApi.sheet(lessonId as number, signal),
    enabled: lessonId != null && enabled,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) &&
      failureCount < 2,
  });
}

/**
 * Состояние QR-кода урока: можно ли открыть, показан ли сейчас и кто уже отсканировал.
 *
 * <b>Ошибка этого запроса не должна ломать посещаемость</b> (ТЗ FE-001 §6): QR —
 * надстройка над листом, и недоступный код означает лишь отсутствие кнопки, а не
 * сломанный журнал. Поэтому вызывающий читает `data`, а не `error`.
 *
 * Как и лист, не переспрашивается при возврате фокуса: подменять показанный классу код
 * из-за переключения вкладки нельзя.
 */
export function useAttendanceQr(lessonId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.attendanceQr(lessonId ?? 0),
    queryFn: ({ signal }) => attendanceQrApi.state(lessonId as number, signal),
    enabled: lessonId != null && enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

/**
 * Открыть, перевыпустить и закрыть код. Ответ команды — то же представление, что отдаёт
 * `GET`, поэтому он кладётся в кэш напрямую: второй запрос показал бы на секунду
 * прежнее состояние.
 *
 * Лист при этом <b>не</b> сбрасывается. Открытие кода отметок не меняет, а сканы ученик
 * приносит сам — и версию листа они намеренно не двигают
 * (`fiztex-back/docs/attendance-qr-contract.md` §6).
 */
function useAttendanceQrCommand(
  lessonId: number,
  mutationFn: (id: number) => Promise<AttendanceQrSession>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mutationFn(lessonId),
    onSuccess: (session) => {
      qc.setQueryData(keys.attendanceQr(lessonId), session);
    },
  });
}

export function useOpenAttendanceQr(lessonId: number) {
  return useAttendanceQrCommand(lessonId, attendanceQrApi.open);
}

export function useCloseAttendanceQr(lessonId: number) {
  return useAttendanceQrCommand(lessonId, attendanceQrApi.close);
}

/**
 * Период опроса открытого кода. Скан **не двигает** версию листа (контракт QR §6.2), поэтому
 * узнать о новом отсканировавшем можно только спросив снова; 4 с — середина окна 3–5 с.
 */
const QR_POLL_MS = 4_000;

/**
 * Код урока на отдельной странице «Посещаемость (QR)»: то же состояние, что у
 * {@link useAttendanceQr}, но с опросом — ради двух вещей:
 *
 * <ul>
 *   <li>счётчика «Отсканировали: N / M», пока код действует;</li>
 *   <li>момента звонка, если учитель открыл страницу до начала урока: `canOpen` станет
 *       `true`, и страница откроет код сама — «Показать QR» уже было нажато.</li>
 * </ul>
 *
 * После конца урока опрос встаёт: код просрочен, открыть новый нельзя, меняться нечему.
 * Сравнение с часами клиента здесь — экономия запросов, а не правило: решает по-прежнему
 * `canOpen` из ответа.
 *
 * Фокус окна не перезапрашивает — ровно как у плаката в листе урока: подменять показанный
 * классу код из-за переключения вкладки нельзя.
 */
export function useLiveAttendanceQr(lessonId: number | null) {
  return useQuery({
    queryKey: keys.attendanceQr(lessonId ?? 0),
    queryFn: ({ signal }) => attendanceQrApi.state(lessonId as number, signal),
    enabled: lessonId != null,
    refetchOnWindowFocus: false,
    retry: false,
    refetchInterval: (query) => {
      const session = query.state.data;
      if (!session || session.status === 'EXPIRED') return false;
      const endsAt = session.lessonEndsAt ? Date.parse(session.lessonEndsAt) : NaN;
      return Number.isFinite(endsAt) && endsAt < Date.now() ? false : QR_POLL_MS;
    },
  });
}

/** Свои уроки на сегодня — список раздела «Посещаемость (QR)». */
export function useMyTodayLessons() {
  return useQuery({
    queryKey: keys.myToday,
    queryFn: ({ signal }) => lessonsApi.myToday(signal),
  });
}

/** Фильтры журнала посещаемости: учебный год и пары «класс + подгруппа» учителя. */
export function useTeacherJournalOptions() {
  return useQuery({
    queryKey: keys.teacherJournalOptions,
    queryFn: ({ signal }) => attendanceApi.teacherJournalOptions(signal),
  });
}

/**
 * Журнал учителя за месяц. `null` — класс ещё не выбран, и запрос не уходит: экран
 * показывает приглашение выбрать класс, а не пустую таблицу.
 */
export function useTeacherJournal(query: TeacherJournalQuery | null) {
  return useQuery({
    queryKey: query ? keys.teacherJournal(query) : ['attendance', 'teacher-journal', 'none'],
    queryFn: ({ signal }) => attendanceApi.teacherJournal(query as TeacherJournalQuery, signal),
    enabled: query != null,
  });
}

export function useAttendanceHistory(lessonId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.attendanceHistory(lessonId ?? 0),
    queryFn: ({ signal }) => attendanceApi.history(lessonId as number, { size: 50 }, signal),
    enabled: lessonId != null && enabled,
  });
}

/**
 * Команды листа. Ответ каждой — лист целиком с новой версией, счётчиками и флагами,
 * поэтому он кладётся в кэш напрямую: перезапрашивать состояние, которое только что
 * прислали, значит на секунду показать старую версию и дать отправить её обратно.
 *
 * История растёт от любой из трёх команд, но приходит отдельным запросом — её
 * сбрасываем.
 */
function useAttendanceCommand<TVars>(
  lessonId: number,
  mutationFn: (vars: TVars) => Promise<AttendanceSheet>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (sheet) => {
      // Плитка на карточке урока читает тот же ключ, поэтому обновляется вместе с
      // экраном. Сбрасывать `keys.lesson` нельзя: он префикс ключа листа, и
      // инвалидация тут же перезапросила бы то, что мы только что положили.
      qc.setQueryData(keys.attendanceSheet(lessonId), sheet);
      qc.invalidateQueries({ queryKey: keys.attendanceHistory(lessonId) });
      // Список «Незаполненное» и его счётчики считает сервер — перечитываем после любой записи листа.
      qc.invalidateQueries({ queryKey: ['fill-control'] });
    },
  });
}

export function useSaveAttendanceDraft(lessonId: number) {
  return useAttendanceCommand(
    lessonId,
    (vars: { entries: AttendanceEntryChange[]; expectedVersion: number | null }) =>
      attendanceApi.saveDraft(lessonId, vars),
  );
}

export function useMarkAllPresent(lessonId: number) {
  return useAttendanceCommand(
    lessonId,
    (vars: { expectedVersion: number | null; confirmOverwrite: boolean }) =>
      attendanceApi.markAllPresent(lessonId, vars),
  );
}

export function usePublishAttendance(lessonId: number) {
  return useAttendanceCommand(lessonId, (vars: { expectedVersion: number | null }) =>
    attendanceApi.publish(lessonId, vars),
  );
}

// ---- Оценки урока (GRADES-001, GRADES-002) ----

/**
 * Шкала оценок — справочник, а не состояние: за сессию она не меняется, и
 * перезапрашивать её на каждом уроке незачем.
 */
export function useGradeScale() {
  return useQuery({
    queryKey: keys.gradeScale,
    queryFn: ({ signal }) => gradesApi.scale(signal),
    staleTime: Infinity,
  });
}

export function useGradeHistory(gradeId: number) {
  return useQuery({
    queryKey: keys.gradeHistory(gradeId),
    queryFn: ({ signal }) => gradesApi.history(gradeId, signal),
    enabled: gradeId > 0,
    staleTime: 0,
    refetchOnMount: 'always',
    retry: (count, error) => !(error instanceof ApiError && [403, 404].includes(error.status)) && count < 1,
  });
}

/**
 * Лист оценок урока. Как и лист посещаемости, запрашивается только при праве на него
 * (`VIEW_GRADES`): без него бэкенд ответит 403, и ходить за гарантированной ошибкой
 * ради выключенной плитки незачем.
 */
export function useLessonGradeSheet(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.lessonGradeSheet(lessonId ?? 0),
    queryFn: ({ signal }) => gradesApi.lessonSheet(lessonId as number, signal),
    enabled: lessonId != null && enabled,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) &&
      failureCount < 2,
  });
}

export function useLessonParentComments(lessonId: number, enabled = true) {
  return useQuery({ queryKey: keys.lessonParentComments(lessonId),
    queryFn: ({ signal }) => parentCommentsApi.sheet(lessonId, signal), enabled });
}

export function usePublishParentComment(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, ...body }: PublishParentComment & { studentId: number }) =>
      parentCommentsApi.publish(lessonId, studentId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lessonParentComments(lessonId) }),
  });
}

export function useImproveParentComment(lessonId: number) {
  return useMutation({ mutationFn: ({ studentId, text }: { studentId: number; text: string }) =>
    parentCommentsApi.improve(lessonId, studentId, text), retry: false });
}

/**
 * Команды оценок. Ответ команды — сама оценка, а не лист, поэтому лист
 * перезапрашивается: в нём считаются права на каждую строку и лимит на ученика, и
 * собирать это состояние на клиенте значило бы повторять серверные правила.
 *
 * Журнал сбрасывается тем же действием: та же оценка стоит и в нём.
 */
function useGradeCommand<TVars>(lessonId: number, mutationFn: (vars: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['grade-history'] });
      qc.invalidateQueries({ queryKey: keys.lessonGradeSheet(lessonId) });
      qc.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });
}

export function useCreateGrade(lessonId: number) {
  return useGradeCommand(
    lessonId,
    (vars: { studentProfileId: number; gradeType?: GradeType | null } & GradeValueInput) =>
      gradesApi.create({
        ...valueOf(vars),
        studentProfileId: vars.studentProfileId,
        sourceType: 'LESSON',
        sourceId: lessonId,
        gradeType: vars.gradeType ?? null,
      }),
  );
}

/**
 * Оценка за домашнее задание. Ключ отдельный от урока: у задания своя область
 * («ровно одна актуальная оценка на ученика»), и сбрасывать вместе с ним лист урока
 * незачем — там оценок за этот источник нет.
 */
export function useHomeworkGrades(homeworkId: number | null) {
  return useQuery({
    queryKey: keys.homeworkGrades(homeworkId ?? 0),
    queryFn: ({ signal }) => homeworkApi.grades(homeworkId as number, signal),
    enabled: homeworkId != null,
  });
}

function useHomeworkGradeCommand<TVars>(
  homeworkId: number,
  mutationFn: (vars: TVars) => Promise<unknown>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.homeworkGrades(homeworkId) });
      // Та же оценка стоит в журнале и входит в средний балл ученика.
      qc.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });
}

export function useSetHomeworkGrade(homeworkId: number) {
  return useHomeworkGradeCommand(
    homeworkId,
    (vars: {
      studentProfileId: number;
      gradeType?: GradeType | null;
      gradeId?: number | null;
    } & GradeValueInput) =>
      // Вторая оценка за задание отклоняется (GRADE_HOMEWORK_ALREADY_GRADED):
      // исправляют существующую, а не создают ещё одну.
      vars.gradeId
        ? gradesApi.update(vars.gradeId, { ...valueOf(vars), gradeType: vars.gradeType ?? null })
        : gradesApi.create({
            ...valueOf(vars),
            studentProfileId: vars.studentProfileId,
            sourceType: 'HOMEWORK',
            sourceId: homeworkId,
            gradeType: vars.gradeType ?? null,
          }),
  );
}

export function useRemoveHomeworkGrade(homeworkId: number) {
  return useHomeworkGradeCommand(homeworkId, (vars: { gradeId: number }) =>
    gradesApi.remove(vars.gradeId));
}

export function useUpdateGrade(lessonId: number) {
  return useGradeCommand(
    lessonId,
    (vars: { gradeId: number; gradeType?: GradeType | null } & GradeValueInput) =>
      gradesApi.update(vars.gradeId, { ...valueOf(vars), gradeType: vars.gradeType ?? null }),
  );
}

export function useDeleteGrade(lessonId: number) {
  return useGradeCommand(lessonId, (vars: { gradeId: number }) => gradesApi.remove(vars.gradeId));
}

/**
 * Исправления урока (контракт `grade-correction-contract.md`). Запрашиваются вместе с листом
 * и при том же праве (`VIEW_GRADES`): без него сервер ответит 403.
 */
export function useLessonCorrections(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.lessonCorrections(lessonId ?? 0),
    queryFn: ({ signal }) => gradeCorrectionsApi.byLesson(lessonId as number, signal),
    enabled: lessonId != null && enabled,
    refetchOnWindowFocus: false,
  });
}

export function useLessonCorrectionHistory(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.lessonCorrectionHistory(lessonId ?? 0),
    queryFn: ({ signal }) => gradeCorrectionsApi.lessonHistory(lessonId as number, signal),
    enabled: lessonId != null && enabled,
    refetchOnWindowFocus: false,
  });
}

/** Дата «До следующего урока» нужна только открытой форме — отсюда `enabled`. */
export function useCorrectionNextLesson(lessonId: number, enabled: boolean) {
  return useQuery({
    queryKey: keys.lessonCorrectionNextLesson(lessonId),
    queryFn: ({ signal }) => gradeCorrectionsApi.nextLesson(lessonId, signal),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Команды исправления. Сбрасывают и лист: завершение пишет обычную оценку урока, и строка
 * ученика должна показать её без повторного открытия урока (ТЗ FE §3, §6).
 */
function useCorrectionCommand<TVars>(lessonId: number, mutationFn: (vars: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.lessonCorrections(lessonId) });
      qc.invalidateQueries({ queryKey: ['grade-history'] });
      qc.invalidateQueries({ queryKey: keys.lessonGradeSheet(lessonId) });
      qc.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });
}

export function useCreateCorrection(lessonId: number) {
  return useCorrectionCommand(
    lessonId,
    (vars: {
      studentProfileId: number;
      comment: string;
      deadline: string;
      temporaryGrade?: CorrectionGradeValue | null;
    }) => gradeCorrectionsApi.create(lessonId, vars),
  );
}

export function useUpdateCorrection(lessonId: number) {
  return useCorrectionCommand(
    lessonId,
    (vars: {
      correctionId: number;
      comment?: string;
      deadline?: string;
      temporaryGrade?: CorrectionGradeValue;
      removeTemporaryGrade?: boolean;
    }) => {
      const { correctionId, ...body } = vars;
      return gradeCorrectionsApi.update(correctionId, body);
    },
  );
}

export function useCompleteCorrection(lessonId: number) {
  return useCorrectionCommand(
    lessonId,
    (vars: { correctionId: number } & CorrectionGradeValue) =>
      gradeCorrectionsApi.complete(vars.correctionId, { ...valueOf(vars), gradeType: vars.gradeType ?? null }),
  );
}

/**
 * Значение оценки из переменных команды — ровно одна форма (GRADES-003). Лишние поля
 * (`studentProfileId`, `gradeId`) в тело не попадают: сервер отклоняет `scaleCode` рядом с
 * баллом, и «забытое» поле превратилось бы в 400.
 */
function valueOf(vars: GradeValueInput): GradeValueInput {
  return vars.scaleCode != null
    ? { scaleCode: vars.scaleCode }
    : { score: vars.score as number, maxScore: vars.maxScore ?? null };
}

/** Форма оценки за задание: шкала или баллы (GRADES-003). Меняется только активацией политики. */
export function useHomeworkValueMode(homeworkId: number | null) {
  return useQuery({
    queryKey: ['homework', homeworkId ?? 0, 'grades', 'value-mode'],
    queryFn: ({ signal }) => gradesApi.homeworkValueMode(homeworkId as number, signal),
    enabled: homeworkId != null,
    staleTime: 5 * 60 * 1000,
  });
}

// ---- Журнал и итоги четверти (GRADEBOOK-001, GRADEBOOK-002) ----

/**
 * Шапка журнала: год, периоды и доступные пары «класс + предмет».
 *
 * Меняется не чаще, чем расписание назначений, поэтому живёт долго: перезапрашивать
 * список классов при каждом переключении четверти незачем.
 */
export function useGradebookContext(enabled = true, academicYearId?: number | null) {
  return useQuery({
    queryKey: [...keys.gradebookContext, academicYearId ?? null],
    queryFn: ({ signal }) => gradebookApi.context(signal, academicYearId),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) &&
      failureCount < 2,
  });
}

export function useJournal(query: JournalQuery | null) {
  return useQuery({
    queryKey: keys.journal(query ?? ({ classId: 0, subjectId: 0, academicPeriodId: 0 } as JournalQuery)),
    queryFn: ({ signal }) => gradebookApi.journal(query as JournalQuery, signal),
    enabled: query != null,
    placeholderData: (previous) => previous,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) &&
      failureCount < 2,
  });
}

/**
 * Итоги класса за период. Нужны и журналу (колонка «Итог. четв.»), и вкладке итогов —
 * ключ у них общий, поэтому вторая вкладка открывается уже с данными.
 */
export function useClassFinals(
  query: Omit<JournalQuery, 'dateFrom' | 'dateTo'> | null,
  enabled = true,
) {
  return useQuery({
    queryKey: keys.classFinals(
      query ?? ({ classId: 0, subjectId: 0, academicPeriodId: 0 } as JournalQuery),
    ),
    queryFn: ({ signal }) => finalGradesApi.ofClass(query as JournalQuery, signal),
    enabled: query != null && enabled,
    placeholderData: (previous) => previous,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) &&
      failureCount < 2,
  });
}

/**
 * Команды итоговых оценок. Сбрасывают всё дерево журнала: выставленный итог виден и в
 * колонке «Итог. четв.», а публикация меняет статус сразу у всего набора.
 *
 * Отказ 409 тоже перечитывает журнал: это «строку изменили, пока она была открыта» или
 * «так уже нельзя» — в обоих случаях экран показывает устаревшее состояние, и окно, которое
 * сообщает об отказе, не должно оставлять под собой старые данные (ATTESTATION-001).
 */
function useFinalGradeCommand<TVars>(mutationFn: (vars: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gradebook'] }),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void qc.invalidateQueries({ queryKey: ['gradebook'] });
      }
    },
  });
}

export function useSetFinalGrade() {
  return useFinalGradeCommand(
    (vars: {
      finalGradeId: number | null;
      studentProfileId: number;
      subjectId: number;
      academicPeriodId?: number;
      academicYearId?: number;
      scope?: import('@/lib/gradebookApi').FinalGrade['scope'];
      value: number | null;
      resultKind?: import('@/lib/gradebookApi').FinalGrade['resultKind'];
      resultReason?: string;
      /** Версия строки, которую видел учитель: устаревшую сервер отклонит 409. */
      expectedVersion?: number;
      /**
       * «Итоговая аттестация по предметам»: выбор и есть подтверждение к публикации — одной
       * транзакцией с основанием отличия от рекомендации. У предмета без настройки ничего не делает.
       */
      confirm?: boolean;
      confirmationReason?: string;
    }) => vars.finalGradeId != null
      ? finalGradesApi.changeValue(vars.finalGradeId, vars.value, vars.resultKind, vars.resultReason, vars.expectedVersion,
          vars.confirm ? { confirm: true, confirmationReason: vars.confirmationReason } : undefined)
      : finalGradesApi.create({ studentProfileId: vars.studentProfileId, subjectId: vars.subjectId,
          academicPeriodId: vars.academicPeriodId, academicYearId: vars.academicYearId, scope: vars.scope ?? 'PERIOD', value: vars.value,
          resultKind: vars.resultKind, resultReason: vars.resultReason,
          confirm: vars.confirm || undefined, confirmationReason: vars.confirm ? vars.confirmationReason : undefined }),
  );
}

export function usePublishClassFinals() {
  return useFinalGradeCommand(
    (vars: {
      classId: number;
      subjectId: number;
      academicPeriodId: number;
      subgroupId?: number | null;
    }) => finalGradesApi.publishClass(vars),
  );
}

// ---- Критериальное оценивание (GRADES-003) ----

/**
 * Расшифровка процента периода. Ключ под деревом `gradebook`: правка оценки и выставление
 * итога сбрасывают его вместе с журналом — расшифровка обязана совпадать со строкой.
 */
export function usePeriodBreakdown(
  query: { studentProfileId: number; subjectId: number; academicPeriodId: number } | null,
) {
  return useQuery({
    queryKey: ['gradebook', 'breakdown', query?.studentProfileId ?? 0, query?.subjectId ?? 0, query?.academicPeriodId ?? 0],
    queryFn: ({ signal }) => breakdownApi.forStudent(query!, signal),
    enabled: query != null,
  });
}

export function useActiveGradingPolicy(academicYearId: number | null) {
  return useQuery({
    queryKey: ['grading-policy', 'active', academicYearId ?? 0],
    queryFn: ({ signal }) => gradingPolicyApi.active(academicYearId as number, signal),
    enabled: academicYearId != null,
    staleTime: 5 * 60 * 1000,
  });
}

export function useGradingPolicies(academicYearId: number | null) {
  return useQuery({
    queryKey: ['grading-policy', 'list', academicYearId ?? 0],
    queryFn: ({ signal }) => gradingPolicyApi.list(academicYearId as number, signal),
    enabled: academicYearId != null,
  });
}

export function useGradingPolicyTemplates() {
  return useQuery({
    queryKey: ['grading-policy', 'templates'],
    queryFn: ({ signal }) => gradingPolicyApi.templates(signal),
    staleTime: Infinity,
  });
}

export function useGradingPolicyHistory(policyId: number | null) {
  return useQuery({
    queryKey: ['grading-policy', 'history', policyId ?? 0],
    queryFn: ({ signal }) => gradingPolicyApi.history(policyId as number, signal),
    enabled: policyId != null,
  });
}

/**
 * Команды политики. Активация меняет расчёт всего года — сбрасывается и журнал: строки,
 * которые были средним, становятся процентом.
 */
function useGradingPolicyCommand<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['grading-policy'] });
      qc.invalidateQueries({ queryKey: ['gradebook'] });
      qc.invalidateQueries({ queryKey: ['lessons'] });
    },
  });
}

export function useCreateGradingPolicy() {
  return useGradingPolicyCommand(gradingPolicyApi.create);
}

export function useUpdateGradingPolicy() {
  return useGradingPolicyCommand((vars: { policyId: number; content: GradingPolicyContent }) =>
    gradingPolicyApi.update(vars.policyId, vars.content));
}

export function useDeleteGradingPolicy() {
  return useGradingPolicyCommand((policyId: number) => gradingPolicyApi.remove(policyId));
}

export function useActivateGradingPolicy() {
  return useGradingPolicyCommand(({ policyId, keepScaleGrades }: { policyId: number; keepScaleGrades?: boolean }) =>
    gradingPolicyApi.activate(policyId, { keepScaleGrades }));
}

// ---- Анонсы вступительных тестов ----

/**
 * Любая запись обесценивает и админский список, и публичную витрину: скрытый
 * анонс должен пропасть из публичного списка сразу, а не после перезагрузки.
 * Общий префикс `['announcements']` сбрасывает оба дерева одним вызовом.
 */
function invalidateAnnouncements(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['announcements'] });
}

export function useAnnouncements(filters: AnnouncementFilters) {
  return useQuery({
    queryKey: keys.announcements(filters),
    queryFn: ({ signal }) => announcementsApi.list(filters, signal),
    placeholderData: (previous) => previous,
  });
}

export function useAnnouncement(id: number | null) {
  return useQuery({
    queryKey: keys.announcement(id ?? 0),
    queryFn: ({ signal }) => announcementsApi.get(id as number, signal),
    enabled: id != null,
  });
}

/**
 * «Сохранить черновик» и «Сохранить и опубликовать» — одна мутация.
 *
 * Бэкенд держит создание и публикацию раздельно (у перехода свои правила), но
 * администратору это не интересно: он нажал одну кнопку. Последовательность
 * живёт здесь, а не в компоненте формы, чтобы её не пришлось повторять в каждом
 * месте, откуда анонс можно сохранить.
 */
export function useSaveAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      body,
      publish,
    }: {
      id?: number;
      body: AnnouncementRequest;
      publish?: boolean;
    }) => {
      const saved = id
        ? await announcementsApi.update(id, body)
        : await announcementsApi.create(body);
      // Повторная публикация опубликованного вернула бы 409 — это не ошибка
      // администратора, а просто «уже опубликован».
      if (publish && saved.status !== 'PUBLISHED') {
        return announcementsApi.publish(saved.id as number);
      }
      return saved;
    },
    onSuccess: () => invalidateAnnouncements(qc),
  });
}

export function usePublishAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => announcementsApi.publish(id),
    onSuccess: () => invalidateAnnouncements(qc),
  });
}

export function useHideAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => announcementsApi.hide(id),
    onSuccess: () => invalidateAnnouncements(qc),
  });
}

// ---- Публичная витрина анонсов (без авторизации) ----

export function usePublicAnnouncements(grade: string) {
  return useQuery({
    queryKey: keys.publicAnnouncements(grade),
    queryFn: ({ signal }) => announcementsApi.listPublic(grade || undefined, signal),
  });
}

export function usePublicAnnouncementGrades() {
  return useQuery({
    queryKey: keys.publicAnnouncementGrades,
    queryFn: ({ signal }) => announcementsApi.publicGrades(signal),
  });
}

/** 404 — «анонс скрыт или не существует» (§7), а не сбой сети: повторять нечего. */
export function usePublicAnnouncement(id: number | null) {
  return useQuery({
    queryKey: keys.publicAnnouncement(id ?? 0),
    queryFn: ({ signal }) => announcementsApi.getPublic(id as number, signal),
    enabled: id != null,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 2,
  });
}

// ─── Сервисные заявки: сценарий автора (ТЗ SERVICE-FE-001) ────────────────────

/**
 * Свой `accountId` — из того же профиля, что рисует экран «Мой профиль»: запрос один
 * и кэш один, иначе два места спрашивали бы `/me/profile` с разной свежестью.
 */
export function useMyAccountId(): number | undefined {
  return useMyProfile().data?.accountId;
}

const SERVICE_PAGE_SIZE = 50;

/**
 * Раздел списка заявок (§3).
 *
 * Каждый статусный поток загружается до последней страницы, затем заявки объединяются
 * по времени события и стабильному ID. Частичную выдачу не показываем как полный список:
 * «Мои» и «История» должны давать честную общую пагинацию даже при разных объёмах статусов.
 */
export function useServiceRequests(section: ServiceSection) {
  return useQuery({
    queryKey: keys.serviceRequests(section),
    queryFn: async ({ signal }) => {
      const controller = new AbortController();
      const cancel = () => controller.abort(signal.reason);
      if (signal.aborted) cancel();
      else signal.addEventListener('abort', cancel, { once: true });
      const streams = await Promise.all(SECTION_STATUSES[section].map(async (status) => {
        const pages = [];
        for (let page = 0; ; page++) {
          controller.signal.throwIfAborted();
          const result = await serviceRequestsApi.my({ status, page, size: SERVICE_PAGE_SIZE }, controller.signal);
          pages.push(result);
          if (result.last === true || (result.totalPages != null && page + 1 >= result.totalPages)) break;
          if (result.last == null && result.totalPages == null) {
            throw new Error('Сервер не вернул метаданные пагинации сервисных заявок');
          }
        }
        return { status, pages };
      })).catch((error: unknown) => {
        controller.abort(error);
        throw error;
      }).finally(() => signal.removeEventListener('abort', cancel));
      const byId = new Map<number, ServiceRequest>();
      for (const stream of streams) {
        for (const page of stream.pages) {
          for (const request of page.content ?? []) {
            if (request.id != null) byId.set(request.id, request);
          }
        }
      }
      const content = [...byId.values()].sort(byRecency);
      return {
        content,
        totalElements: streams.reduce((sum, stream) => sum + (stream.pages[0]?.totalElements ?? 0), 0),
        totalPages: Math.ceil(streams.reduce((sum, stream) => sum + (stream.pages[0]?.totalElements ?? 0), 0) / SERVICE_PAGE_SIZE),
        size: SERVICE_PAGE_SIZE,
        number: 0,
        streams: streams.map((stream) => ({
          status: stream.status,
          totalElements: stream.pages[0]?.totalElements ?? 0,
          pagesFetched: stream.pages.length,
          complete: stream.pages.at(-1)?.last === true
            || (stream.pages[0]?.totalPages != null && stream.pages.length >= stream.pages[0].totalPages),
        })),
      };
    },
  });
}

export function useServiceRequest(id: number | null) {
  return useQuery({
    queryKey: keys.serviceRequest(id ?? 0),
    queryFn: ({ signal }) => serviceRequestsApi.one(id as number, signal),
    enabled: id != null,
  });
}

/**
 * Лента событий заявки (§9).
 *
 * Своим запросом, а не полем карточки: у неё свой отказ, и недоступная хронология не
 * должна прятать статус, местоположение и описание.
 */
export function useServiceRequestHistory(id: number | null) {
  return useQuery({
    queryKey: keys.serviceRequestHistory(id ?? 0),
    queryFn: ({ signal }) => serviceRequestsApi.history(id as number, signal),
    enabled: id != null,
  });
}

/** Общий сброс раздела: после любого действия оба списка и карточка перечитываются. */
function useServiceRequestCommand<TVars, TData>(mutationFn: (vars: TVars) => Promise<TData>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['service-requests'] });
    },
  });
}

export function useCreateServiceRequest() {
  return useServiceRequestCommand((input: CreateServiceRequestInput) =>
    serviceRequestsApi.create(input),
  );
}

/** §7: отмена новой заявки. Она не исчезает, а переезжает в «Историю» как «Отменена». */
export function useCancelServiceRequest() {
  return useServiceRequestCommand((id: number) => serviceRequestsApi.cancel(id));
}

/**
 * §8: возврат выполненной заявки в работу.
 *
 * Экран показывает то состояние, которое вернул бэкенд: он же решает, достанется ли
 * заявка прежнему исполнителю (`IN_PROGRESS`) или уйдёт в очередь службы (`NEW`).
 */
export function useReopenServiceRequest() {
  return useServiceRequestCommand(({ id, comment }: { id: number; comment: string }) =>
    serviceRequestsApi.reopen(id, comment),
  );
}

const TEACHER_ACTIVE_STATUSES: TeacherRequestStatus[] = ['PENDING', 'APPROVED'];
const TEACHER_HISTORY_STATUSES: TeacherRequestStatus[] = ['REJECTED', 'CANCELLED'];
const TEACHER_REQUEST_STATUSES: TeacherRequestStatus[] = [...TEACHER_ACTIVE_STATUSES, ...TEACHER_HISTORY_STATUSES];

async function fetchAllTeacherRequestPages(
  scope: 'teacher' | 'admin',
  status: TeacherRequestStatus,
  signal: AbortSignal,
) {
  const pages = [];
  for (let page = 0; ; page += 1) {
    signal.throwIfAborted();
    const response = scope === 'teacher'
      ? await teacherRequestsApi.teacherList(status, page, signal)
      : await teacherRequestsApi.adminList(status, page, signal);
    pages.push(response);
    if (response.last === true || (response.totalPages != null && page + 1 >= response.totalPages)) break;
    if (response.last == null && response.totalPages == null) {
      throw new Error('Сервер не вернул метаданные пагинации заявок учителей');
    }
  }
  return pages.flatMap((page) => page.content ?? []);
}

function useTeacherRequestList(scope: 'teacher' | 'admin', statuses: TeacherRequestStatus[], filter: string) {
  return useQuery({
    queryKey: keys.teacherRequests(scope, filter),
    queryFn: async ({ signal }) => {
      const content = (await Promise.all(statuses.map((status) =>
        fetchAllTeacherRequestPages(scope, status, signal),
      ))).flat();
      content.sort((left, right) =>
        (right.createdAt ?? '').localeCompare(left.createdAt ?? '') || (right.id ?? 0) - (left.id ?? 0),
      );
      return {
        content,
        totalElements: content.length,
        totalPages: Math.ceil(content.length / TEACHER_REQUEST_PAGE_SIZE),
        size: TEACHER_REQUEST_PAGE_SIZE,
        number: 0,
      };
    },
  });
}

export function useTeacherRequests(section: 'ACTIVE' | 'HISTORY') {
  return useTeacherRequestList(
    'teacher',
    section === 'ACTIVE' ? TEACHER_ACTIVE_STATUSES : TEACHER_HISTORY_STATUSES,
    section,
  );
}

export function useAdminTeacherRequests(status: TeacherRequestStatus | 'ALL') {
  return useTeacherRequestList(
    'admin',
    status === 'ALL' ? TEACHER_REQUEST_STATUSES : [status],
    status,
  );
}

export function useTeacherRequestOccupiedRanges(enabled: boolean) {
  return useQuery({
    queryKey: ['teacher-requests', 'teacher', 'occupied-ranges'],
    queryFn: async ({ signal }) => {
      const [pending, approved] = await Promise.all([
        fetchAllTeacherRequestPages('teacher', 'PENDING', signal),
        fetchAllTeacherRequestPages('teacher', 'APPROVED', signal),
      ]);
      return [...pending, ...approved].flatMap((request) =>
        request.dateFrom && request.dateTo ? [{ id: request.id, from: request.dateFrom, to: request.dateTo }] : [],
      );
    },
    enabled,
  });
}

export function useTeacherRequest(id: number | null, scope: 'teacher' | 'admin' = 'teacher') {
  return useQuery({
    queryKey: keys.teacherRequest(scope, id ?? 0),
    queryFn: ({ signal }) => scope === 'teacher'
      ? teacherRequestsApi.teacherOne(id as number, signal)
      : teacherRequestsApi.adminOne(id as number, signal),
    enabled: id != null,
  });
}

function useTeacherRequestCommand<TVars, TData>(mutationFn: (variables: TVars) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['teacher-requests'] }); },
  });
}

export function useCreateTeacherRequest() {
  return useTeacherRequestCommand((input: TeacherRequestInput) => teacherRequestsApi.create(input));
}
export function useUpdateTeacherRequest() {
  return useTeacherRequestCommand(({ id, input }: { id: number; input: TeacherRequestInput }) =>
    teacherRequestsApi.update(id, input));
}
export function useCancelTeacherRequest() {
  return useTeacherRequestCommand((id: number) => teacherRequestsApi.cancel(id));
}
export function useApproveTeacherRequest() {
  return useTeacherRequestCommand((id: number) => teacherRequestsApi.approve(id));
}
export function useRejectTeacherRequest() {
  return useTeacherRequestCommand(({ id, reason }: { id: number; reason: string }) =>
    teacherRequestsApi.reject(id, reason));
}
export function useUploadTeacherRequestDocument() {
  return useTeacherRequestCommand(({ id, file }: { id: number; file: File }) =>
    teacherRequestsApi.upload(id, file));
}
export function useDeleteTeacherRequestDocument() {
  return useTeacherRequestCommand(({ requestId, documentId }: { requestId: number; documentId: number }) =>
    teacherRequestsApi.removeDocument(requestId, documentId));
}

// ─── Сервисные заявки: разделы Super Admin (ТЗ SERVICE-FE-004) ────────────────

/**
 * §5–§7: все заявки школы с фильтрами и поиском.
 *
 * Страница и порядок целиком серверные: «последняя активность сверху» — это сортировка
 * запроса (SERVICE-BE-007 §2), и пересортировать пришедшие двадцать строк значило бы
 * навести порядок внутри чужого среза.
 *
 * `placeholderData` держит прежнюю страницу, пока грузится следующая: иначе таблица
 * схлопывалась бы в скелет на каждое нажатие в поиске.
 */
export function useAllServiceRequests(filter: AllRequestsFilter, page: number) {
  return useQuery({
    queryKey: keys.allServiceRequests(filter, page),
    queryFn: ({ signal }) => serviceRequestsAdminApi.all(filter, page, ADMIN_PAGE_SIZE, signal),
    placeholderData: (previous) => previous,
  });
}

/** §9: глобальный журнал событий. Read-only, поэтому мутаций рядом нет вовсе. */
export function useServiceAudit(filter: AuditFilter, page: number) {
  return useQuery({
    queryKey: keys.serviceAudit(filter, page),
    queryFn: ({ signal }) => serviceRequestsAdminApi.audit(filter, page, AUDIT_PAGE_SIZE, signal),
    placeholderData: (previous) => previous,
  });
}

/**
 * Заявки, которые сейчас числятся за сотрудником (§4).
 *
 * Только `IN_PROGRESS`: именно их блокировка и несовместимая смена роли возвращают в
 * очередь, а новые, выполненные и отменённые не трогают. Показывать рядом с кнопкой
 * заявки, на которые она не влияет, значило бы обещать не то.
 */
export function useAssignedServiceRequests(accountId: number | null) {
  return useQuery({
    queryKey: keys.assignedServiceRequests(accountId ?? 0),
    queryFn: ({ signal }) =>
      serviceRequestsAdminApi.all(
        { ...EMPTY_REQUESTS_FILTER, assigneeId: accountId, status: 'IN_PROGRESS' },
        0,
        20,
        signal,
      ),
    enabled: accountId != null,
  });
}

// ---- Конспект урока ----

export function useLessonSummary(id: number | null, childId?: number) {
  return useQuery({
    queryKey: keys.lessonSummary(id ?? 0, childId),
    queryFn: ({ signal }) => lessonSummaryApi.get(id as number, childId, signal),
    enabled: id != null,
    refetchInterval: (query) => summaryRunning(query.state.data?.latestJob) ? 2000 : false,
    refetchIntervalInBackground: true,
  });
}

export function useSummaryCommands(id: number) {
  const qc = useQueryClient();
  const update = (data: LessonSummary) => {
    qc.setQueryData(keys.lessonSummary(id), data);
    void qc.invalidateQueries({ queryKey: ['lessons', id, 'summary'] });
  };
  const save = useMutation({
    mutationFn: (body: SummarySave) => lessonSummaryApi.save(id, body), onSuccess: update,
  });
  const publish = useMutation({
    mutationFn: (revision: number) => lessonSummaryApi.publish(id, revision), onSuccess: update,
  });
  const unpublish = useMutation({
    mutationFn: (revision: number) => lessonSummaryApi.unpublish(id, revision), onSuccess: update,
  });
  const start = useMutation({
    mutationFn: ({ key, body }: { key: string; body: SummaryGeneration }) => lessonSummaryApi.start(id, key, body),
    onSuccess: (job) => {
      qc.setQueryData<LessonSummary>(keys.lessonSummary(id), (old) => old ? { ...old, latestJob: job } : old);
      void qc.invalidateQueries({ queryKey: ['lessons', id, 'summary'] });
    },
  });
  return { save, publish, unpublish, start };
}

export function useSummarySource(id: number, type: SummaryGeneration['sourceType'], sourceId: number | null) {
  return useQuery({
    queryKey: keys.summarySource(id, type, sourceId ?? 0),
    queryFn: ({ signal }) => lessonSummaryApi.source(id, type, sourceId as number, signal),
    enabled: sourceId != null,
    retry: false,
    staleTime: 60_000,
  });
}

export function useSummaryLibrary(subjectId: number | undefined, query: string) {
  return useInfiniteQuery({
    queryKey: keys.summaryLibrary(subjectId ?? 0, query),
    queryFn: ({ signal, pageParam }) => lessonSummaryApi.library(subjectId as number, query, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => last.last === false ? (last.number ?? 0) + 1 : undefined,
    enabled: subjectId != null,
  });
}

export function useUploadSummarySource(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => lessonSummaryApi.upload(id, file),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['lessons', id, 'materials'] });
      void qc.invalidateQueries({ queryKey: keys.lesson(id) });
    },
  });
}

// ---- КСП урока (KSP-FE-001) ----

/**
 * Контекст КСП: реквизиты урока, источники темы и состояние карточки (`entryState`). Пока
 * идёт генерация, перечитывается сам — карточка урока переходит «ИИ составляет план…» →
 * «Результат готов» без перезагрузки.
 */
export function useKspContext(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.kspContext(lessonId ?? 0),
    queryFn: ({ signal }) => kspApi.context(lessonId as number, signal),
    enabled: lessonId != null && enabled,
    refetchInterval: (query) => query.state.data?.entryState === 'GENERATING' ? 4000 : false,
  });
}

export function useKspDocument(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.kspDocument(lessonId ?? 0),
    queryFn: ({ signal }) => kspApi.get(lessonId as number, signal),
    enabled: lessonId != null && enabled,
  });
}

/** Задача генерации: опрос раз в 2 с, пока она идёт (контракт §4, шаг 4). */
export function useKspJob(lessonId: number, jobId: number | null) {
  return useQuery({
    queryKey: keys.kspJob(lessonId, jobId ?? 0),
    queryFn: ({ signal }) => kspApi.job(lessonId, jobId as number, signal),
    enabled: jobId != null,
    refetchInterval: (query) => kspJobRunning(query.state.data) ? 2000 : false,
    refetchIntervalInBackground: true,
  });
}

export function useKspCommands(lessonId: number) {
  const qc = useQueryClient();
  const putJob = (job: KspJob) => {
    if (job.id != null) qc.setQueryData(keys.kspJob(lessonId, job.id), job);
    void qc.invalidateQueries({ queryKey: keys.kspContext(lessonId) });
  };
  const start = useMutation({
    mutationFn: ({ key, body }: { key: string; body: KspGenerateRequest }) => kspApi.start(lessonId, key, body),
    onSuccess: putJob,
  });
  const dismiss = useMutation({
    mutationFn: (jobId: number) => kspApi.dismiss(lessonId, jobId),
    onSuccess: putJob,
  });
  const save = useMutation({
    mutationFn: ({ key, body }: { key: string; body: KspSaveRequest }) => kspApi.save(lessonId, key, body),
    onSuccess: (view: KspView, { body }) => {
      qc.setQueryData(keys.kspDocument(lessonId), view);
      if (body.generationId != null) void qc.invalidateQueries({ queryKey: keys.kspJob(lessonId, body.generationId) });
      void qc.invalidateQueries({ queryKey: keys.kspContext(lessonId) });
    },
  });
  /** Файл всегда по последней сохранённой версии — экспорт читает только сохранённое. */
  const exportFile = useMutation({
    mutationFn: (format: KspExportFormat) => kspApi.export(lessonId, format),
  });
  return { start, dismiss, save, exportFile };
}

// ---- Материалы урока и AI-задание (HOMEWORK-BE-006) ----

export function useLessonMaterials(lessonId: number | null, childId?: number) {
  return useQuery({
    queryKey: keys.lessonMaterials(lessonId ?? 0, childId),
    queryFn: ({ signal }) => lessonMaterialsApi.list(lessonId as number, childId, signal),
    enabled: lessonId != null,
  });
}

/**
 * Общий хвост правок материала: список и счётчик в карточке урока обязаны сходиться.
 * Забыть про второй ключ — значит показать «Материалы · 3» над списком из двух.
 */
function useLessonMaterialCommand<TVars>(
  lessonId: number,
  mutationFn: (vars: TVars) => Promise<unknown>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['lessons', lessonId, 'materials'] });
      void qc.invalidateQueries({ queryKey: keys.lesson(lessonId) });
    },
  });
}

export function useAddLessonMaterialFile(lessonId: number) {
  return useLessonMaterialCommand(lessonId, (file: File) =>
    lessonMaterialsApi.addFile(lessonId, file),
  );
}

export function useAddLessonMaterialLink(lessonId: number) {
  return useLessonMaterialCommand(lessonId, (url: string) =>
    lessonMaterialsApi.addLink(lessonId, url),
  );
}

export function useSetLessonMaterialVisibility(lessonId: number) {
  return useLessonMaterialCommand(
    lessonId,
    (vars: { materialId: number; visibleToStudents: boolean }) =>
      lessonMaterialsApi.setVisibility(lessonId, vars.materialId, vars.visibleToStudents),
  );
}

export function useDeleteLessonMaterial(lessonId: number) {
  return useLessonMaterialCommand(lessonId, (materialId: number) =>
    lessonMaterialsApi.remove(lessonId, materialId),
  );
}

export function useHomeworkAiQuota(enabled = true) {
  return useQuery({
    queryKey: keys.homeworkAiQuota,
    queryFn: ({ signal }) => homeworkAiApi.quota(signal),
    enabled,
    // Квота меняется только нашими же генерациями, и каждая из них её инвалидирует.
    staleTime: 60_000,
  });
}

/**
 * Опрос задачи генерации.
 *
 * <p>Интервал 1.5 с и остановка на терминальном статусе — как у {@link useGenerationJob}
 * вступительных тестов. Опрос, а не push: в React Native нет нативного EventSource, и
 * держать два разных механизма доставки одного и того же результата незачем.
 */
export function useHomeworkAiJob(jobId: number | null) {
  return useQuery({
    queryKey: keys.homeworkAiJob(jobId ?? 0),
    queryFn: ({ signal }) => homeworkAiApi.job(jobId as number, signal),
    enabled: jobId != null,
    refetchInterval: (query) => {
      const job = query.state.data;
      if (!job) return 1500;
      return job.status === 'PENDING' || job.status === 'RUNNING' ? 1500 : false;
    },
    // Генерация идёт секунды и стоит денег, и ждать её учитель уходит в соседнюю
    // вкладку. По умолчанию опрос в скрытой вкладке встаёт, и вернувшийся видит
    // замерший индикатор — ровно то «приложение зависло», против которого этот
    // индикатор и сделан. Лишний запрос раз в 1.5 с живёт только пока задача идёт.
    refetchIntervalInBackground: true,
  });
}

export function useHomeworkAiJobs(homeworkId: number | null) {
  return useQuery({
    queryKey: keys.homeworkAiJobs(homeworkId ?? 0),
    queryFn: ({ signal }) => homeworkAiApi.jobs(homeworkId as number, signal),
    enabled: homeworkId != null,
    // Окно генерации закрывают и уходят: карточка — второе место, где учитель
    // узнаёт, что задача ещё идёт и что результат уже ждёт решения. Пока
    // незаконченных задач нет, опроса тоже нет.
    refetchInterval: (query) =>
      (query.state.data ?? []).some(
        (job) => job.status === 'PENDING' || job.status === 'RUNNING',
      )
        ? 2000
        : false,
    refetchIntervalInBackground: true,
  });
}

export function useStartHomeworkAiGeneration(homeworkId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { key: string; input: StartGenerationRequest }) =>
      homeworkAiApi.startGeneration(homeworkId, vars.key, vars.input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.homeworkAiJobs(homeworkId) });
      void qc.invalidateQueries({ queryKey: keys.homeworkAiQuota });
    },
  });
}

/** Применение и возврат меняют содержимое задания — сбрасываем и его, и вопросы. */
function useHomeworkAiResultCommand<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      // Раздел целиком: карточка задания лежит под ['homework', 'card', id], список —
      // под своим ключом, а применение результата меняет и описание, и вопросы.
      // Так и задумано в этом файле — «любое действие с заданием сбрасывает раздел».
      void qc.invalidateQueries({ queryKey: ['homework'] });
    },
  });
}

export function useApplyHomeworkAiResult(homeworkId: number) {
  return useHomeworkAiResultCommand((input: {
    jobId: number; mode?: import('@/lib/homeworkAiApi').HomeworkAiApplyMode;
  }) => homeworkAiApi.apply(homeworkId, input.jobId, input.mode));
}

/**
 * Что предлагает модель. Спрашивается только когда предпросмотр открыт: содержимое
 * результата больше самой задачи, и тянуть его вместе со списком незачем.
 */
export function useHomeworkAiResult(homeworkId: number, jobId: number | null) {
  return useQuery({
    queryKey: [...keys.homeworkAiJobs(homeworkId), 'result', jobId ?? 0],
    queryFn: ({ signal }) => homeworkAiApi.result(homeworkId, jobId as number, signal),
    enabled: jobId != null,
  });
}

/** «Оставить как есть»: вариант модели отклонён, задание не тронуто. */
export function useDiscardHomeworkAiResult(homeworkId: number) {
  return useHomeworkAiResultCommand((jobId: number) => homeworkAiApi.discard(homeworkId, jobId));
}

export function useRevertHomeworkAiResult(homeworkId: number) {
  return useHomeworkAiResultCommand((jobId: number) => homeworkAiApi.revert(homeworkId, jobId));
}

export function useSuggestGrades(homeworkId: number, studentProfileId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      homeworkAiApi.suggestGrades(homeworkId, studentProfileId, key),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.homeworkAiQuota });
    },
  });
}

// ---- Вопросы задания ----

export function useHomeworkQuestions(homeworkId: number | null) {
  return useQuery({
    queryKey: keys.homeworkQuestions(homeworkId ?? 0),
    queryFn: ({ signal }) => homeworkQuestionsApi.list(homeworkId as number, signal),
    enabled: homeworkId != null,
  });
}

export function useSaveHomeworkQuestions(homeworkId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveQuestionsRequest) => homeworkQuestionsApi.save(homeworkId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.homeworkQuestions(homeworkId) });
      // questionCount в карточке задания меняется вместе с составом вопросов, а её
      // ключ живёт в самой странице — сбрасываем раздел, как принято в этом файле.
      void qc.invalidateQueries({ queryKey: ['homework'] });
    },
  });
}

/**
 * Последняя подсказка по работе ученика — то, с чего экран проверки начинает.
 *
 * Опрашивается, пока задача идёт, и замолкает на терминальном статусе — как
 * {@link useHomeworkAiJob}. Отдельный хук нужен потому, что при открытии экрана
 * идентификатора задачи ещё нет: его и отдаёт этот запрос.
 */
export function useLastGradeSuggestion(homeworkId: number | null, studentProfileId: number | null) {
  return useQuery({
    queryKey: keys.homeworkAiGradeSuggestion(homeworkId ?? 0, studentProfileId ?? 0),
    queryFn: ({ signal }) =>
      homeworkAiApi.lastGradeSuggestion(homeworkId as number, studentProfileId as number, signal),
    enabled: homeworkId != null && studentProfileId != null,
    refetchInterval: (query) => {
      const job = query.state.data;
      if (!job) return false;
      return job.status === 'PENDING' || job.status === 'RUNNING' ? 1500 : false;
    },
  });
}

/**
 * Рекомендованная оценка за работу целиком.
 *
 * Не опрашивается: она появляется в конце проверки, и экран перечитывает её тогда же,
 * когда обновляет ответы, — по завершении задачи. Лишний интервал здесь означал бы запрос
 * раз в полторы секунды всё время, что учитель читает работу.
 */
export function useAiRecommendation(homeworkId: number | null, studentProfileId: number | null) {
  return useQuery({
    queryKey: keys.homeworkAiRecommendation(homeworkId ?? 0, studentProfileId ?? 0),
    queryFn: ({ signal }) =>
      homeworkAiApi.recommendation(homeworkId as number, studentProfileId as number, signal),
    enabled: homeworkId != null && studentProfileId != null,
  });
}

/** Ответ правки — та же рекомендация целиком: кладём её в кэш, второго запроса не нужно. */
export function useCorrectAiRecognition(homeworkId: number, studentProfileId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (pages: { photo: number; text: string }[]) =>
      homeworkAiApi.correctRecognition(homeworkId, studentProfileId, pages),
    onSuccess: (view) => {
      qc.setQueryData(keys.homeworkAiRecommendation(homeworkId, studentProfileId), view);
    },
  });
}

export function useRegenerateQuestion(homeworkId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { questionId: number; key: string; teacherPrompt?: string }) =>
      homeworkQuestionsApi.regenerate(
        homeworkId, vars.questionId, vars.key, vars.teacherPrompt,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.homeworkAiQuota });
    },
  });
}

// ---- Ответы на тест ----

export function useMyHomeworkQuestions(homeworkId: number | null) {
  return useQuery({
    queryKey: keys.homeworkMyQuestions(homeworkId ?? 0),
    queryFn: ({ signal }) => homeworkAnswersApi.myQuestions(homeworkId as number, signal),
    enabled: homeworkId != null,
  });
}

export function useStudentAnswers(homeworkId: number | null, studentProfileId: number | null) {
  return useQuery({
    queryKey: keys.homeworkAnswers(homeworkId ?? 0, studentProfileId ?? 0),
    queryFn: ({ signal }) =>
      homeworkAnswersApi.ofStudent(homeworkId as number, studentProfileId as number, signal),
    enabled: homeworkId != null && studentProfileId != null,
  });
}

/**
 * Журнал античита по работе ученика (ANTICHEAT-001 §6).
 *
 * Отдельный запрос, а не поле работы: журнал нужен на одном экране из всех, а тянуть его
 * в каждую карточку и каждый список значило бы платить за него везде.
 */
export function useAntiCheatLog(homeworkId: number | null, studentProfileId: number | null) {
  return useQuery({
    queryKey: keys.homeworkAntiCheat(homeworkId ?? 0, studentProfileId ?? 0),
    queryFn: ({ signal }) =>
      homeworkAntiCheatApi.log(homeworkId as number, studentProfileId as number, signal),
    enabled: homeworkId != null && studentProfileId != null,
  });
}

export function useSetAnswerScores(homeworkId: number, studentProfileId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SetAnswerScoresRequest) =>
      homeworkAnswersApi.setScores(homeworkId, studentProfileId, input),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: keys.homeworkAnswers(homeworkId, studentProfileId),
      });
    },
  });
}

// ---- Textbooks (LIBRARY-BE-001, docs/textbook-library-contract.md) ----

export function useTeacherTextbookCard(id: number | null) {
  return useQuery({
    queryKey: keys.teacherTextbookCard(id ?? 0),
    queryFn: ({ signal }) => teacherTextbooksApi.card(id as number, signal),
    enabled: id != null,
  });
}

export function useTextbookBindingOptions(enabled = true) {
  return useQuery({
    queryKey: keys.textbookBindingOptions,
    queryFn: ({ signal }) => textbookBindingsApi.options(signal),
    enabled,
    // Годы, периоды и назначения учителя меняет администратор, а не этот экран.
    staleTime: 5 * 60 * 1000,
  });
}

export function useTextbookBindings(filters: BindingFilters | null) {
  return useQuery({
    queryKey: keys.textbookBindings(filters),
    queryFn: ({ signal }) => textbookBindingsApi.list(filters as BindingFilters, signal),
    enabled: filters != null,
    placeholderData: (previous) => previous,
  });
}

/**
 * Учебники, назначенные классам учителя (по предмету или все), — источник генерации и вложение
 * задания. Год — текущий из `/options`: назначения прошлого года к сегодняшней работе не относятся.
 */
export function useClassTextbooks(subjectId?: number) {
  const options = useTextbookBindingOptions();
  const yearId = defaultYear(options.data)?.id;
  const bindings = useTextbookBindings(yearId != null ? { academicYearId: yearId, subjectId } : null);
  const choices = useMemo(() => classTextbookChoices(bindings.data, todayIso()), [bindings.data]);
  return {
    choices,
    isPending: options.isPending || (yearId != null && bindings.isPending),
    isError: options.isError || bindings.isError,
    refetch: () => { void (options.isError ? options.refetch() : bindings.refetch()); },
  };
}

export function useAttachClassTextbookToHomework() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ homeworkId, bindingId }: { homeworkId: number; bindingId: number }) =>
      textbookBindingsApi.attachToHomework(homeworkId, bindingId),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['homework'] }); },
  });
}

/**
 * Общий хвост команд над учебниками школы. Назначение меняет не только таблицу: у уроков класса
 * меняется список доступных учебников и `LessonView.textbookCount`, поэтому сбрасываются и
 * уроки — они перечитаются при следующем открытии карточки.
 */
function useTextbookCommand<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['textbooks'] });
      void qc.invalidateQueries({ queryKey: ['lessons'] });
    },
  });
}

/**
 * Загрузка в личную библиотеку («Рабочее пространство → Учебники»). Учебник становится
 * материалом рабочего пространства, поэтому перечитываются его списки.
 */
export function useUploadTextbook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teacherTextbooksApi.upload,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teacher-workspace'] });
    },
  });
}

export function useCheckTextbookDuplicate() {
  return useMutation({ mutationFn: (sha256: string) => teacherTextbooksApi.duplicateCheck(sha256) });
}

// ---- Школьный каталог учебников (V179) ----

export function useSchoolTextbookOptions(enabled = true) {
  return useQuery({
    queryKey: keys.schoolTextbookOptions,
    queryFn: ({ signal }) => schoolTextbookBindingsApi.options(signal),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSchoolTextbookBindings(filters: BindingFilters | null) {
  return useQuery({
    queryKey: keys.schoolTextbookBindings(filters),
    queryFn: ({ signal }) => schoolTextbookBindingsApi.list(filters as BindingFilters, signal),
    enabled: filters != null,
    placeholderData: (previous) => previous,
  });
}

export function useSchoolTextbookCatalog(filters: CatalogFilters, enabled = true) {
  return useQuery({
    queryKey: keys.schoolTextbookCatalog(filters),
    queryFn: ({ signal }) => schoolTextbooksApi.list(filters, signal),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useUploadSchoolTextbook() {
  return useTextbookCommand(schoolTextbooksApi.upload);
}

export function useCheckSchoolTextbookDuplicate() {
  return useMutation({ mutationFn: (sha256: string) => schoolTextbooksApi.duplicateCheck(sha256) });
}

export function useArchiveSchoolTextbook() {
  return useTextbookCommand((textbookId: number) => schoolTextbooksApi.archive(textbookId));
}

export function useRestoreSchoolTextbook() {
  return useTextbookCommand((textbookId: number) => schoolTextbooksApi.restore(textbookId));
}

export function useDeleteSchoolTextbook() {
  return useTextbookCommand((textbookId: number) => schoolTextbooksApi.remove(textbookId));
}

export function useCreateTextbookBindings() {
  return useTextbookCommand(schoolTextbookBindingsApi.create);
}

export function useTerminateTextbookBinding() {
  return useTextbookCommand((bindingId: number) => schoolTextbookBindingsApi.terminate(bindingId));
}

export function useDeleteTextbookBinding() {
  return useTextbookCommand((bindingId: number) => schoolTextbookBindingsApi.remove(bindingId));
}

export function useLessonTextbooks(lessonId: number | null, enabled = true) {
  return useQuery({
    queryKey: keys.lessonTextbooks(lessonId ?? 0),
    queryFn: ({ signal }) => lessonTextbooksApi.get(lessonId as number, signal),
    enabled: lessonId != null && enabled,
  });
}

/**
 * Выбор учебника урока. Ответ — блок целиком, он и кладётся в кэш; журнал урока
 * перечитывается отдельно: выбор пишет в него событие.
 */
function useLessonTextbookCommand<TVars>(
  lessonId: number,
  mutationFn: (vars: TVars) => ReturnType<typeof lessonTextbooksApi.get>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      qc.setQueryData(keys.lessonTextbooks(lessonId), data);
      void qc.invalidateQueries({ queryKey: keys.lessonHistory(lessonId) });
    },
  });
}

export function useSelectLessonTextbook(lessonId: number) {
  return useLessonTextbookCommand(lessonId, (body: SelectLessonTextbookRequest) =>
    lessonTextbooksApi.select(lessonId, body),
  );
}

export function useClearLessonTextbook(lessonId: number) {
  return useLessonTextbookCommand(lessonId, () => lessonTextbooksApi.clear(lessonId));
}

// ---- Ежемесячная обратная связь учителя (MONTHLY-FEEDBACK-001, docs/monthly-feedback-contract.md) ----

export function useFeedbackMonths() {
  return useQuery({
    queryKey: keys.monthlyFeedbackMonths,
    queryFn: ({ signal }) => monthlyFeedbackApi.months(signal),
  });
}

/** Ради месяцев прошлых лет в выборе месяца — см. `monthlyFeedbackApi.historyFilters`. */
export function useFeedbackHistoryFilters() {
  return useQuery({
    queryKey: keys.monthlyFeedbackHistoryFilters,
    queryFn: ({ signal }) => monthlyFeedbackApi.historyFilters(signal),
  });
}

export function useFeedbackMonth(month: string | null) {
  return useQuery({
    queryKey: keys.monthlyFeedbackMonth(month ?? ''),
    queryFn: ({ signal }) => monthlyFeedbackApi.month(month as string, signal),
    enabled: month != null,
  });
}

export function useFeedbackSheet(key: FeedbackSheetKey | null) {
  return useQuery({
    queryKey: keys.monthlyFeedbackSheet(key ?? { month: '', classId: 0, subjectId: 0 }),
    queryFn: ({ signal }) => monthlyFeedbackApi.sheet(key as FeedbackSheetKey, signal),
    enabled: key != null,
  });
}

/**
 * Автосохранение отзыва. Ответ кладётся в кэш листа точечно — строка и прогресс, без
 * перезапроса (контракт T4). Исключение — переход через «заполнены все»: `canPublish` считает
 * сервер, и лист на этом переходе перечитывается, а не досчитывается на клиенте.
 */
export function useSaveFeedbackEntry(key: FeedbackSheetKey) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { studentProfileId: number; text: string; version: number | null }) =>
      monthlyFeedbackApi.saveEntry(
        { ...key, studentProfileId: vars.studentProfileId },
        { text: vars.text, version: vars.version },
      ),
    onSuccess: (result, vars) => {
      const sheetKey = keys.monthlyFeedbackSheet(key);
      const before = qc.getQueryData<FeedbackSheet>(sheetKey);
      qc.setQueryData<FeedbackSheet>(sheetKey, (sheet) => applySavedEntry(sheet, vars.studentProfileId, result));
      if (completionChanged(before?.progress, result.progress)) {
        void qc.invalidateQueries({ queryKey: sheetKey });
      }
      // Экран месяца показывает только статусы листов, прогресс в нём перечитывать незачем
      // сразу — достаточно пометить устаревшим.
      void qc.invalidateQueries({ queryKey: keys.monthlyFeedbackMonth(key.month), refetchType: 'none' });
    },
  });
}

/** Лист перечитать целиком: 409 «опубликован / закрыт / состав изменился». */
export function useRefreshFeedbackSheet() {
  const qc = useQueryClient();
  return (key: FeedbackSheetKey) => qc.invalidateQueries({ queryKey: keys.monthlyFeedbackSheet(key) });
}

/**
 * Публикация. Ответ — лист после публикации; месяц меняет `canClose`, а в истории появляется
 * опубликованный месяц — оба перечитываются.
 */
export function usePublishFeedbackSheet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: FeedbackSheetKey) => monthlyFeedbackApi.publish(key),
    onSuccess: (sheet, key) => {
      qc.setQueryData(keys.monthlyFeedbackSheet(key), sheet);
      void qc.invalidateQueries({ queryKey: keys.monthlyFeedbackMonth(key.month) });
      void qc.invalidateQueries({ queryKey: keys.monthlyFeedbackMonths });
      void qc.invalidateQueries({ queryKey: keys.monthlyFeedbackHistoryFilters });
    },
  });
}

/** Закрытие месяца: у всех его листов пропадает `editable`, поэтому они сбрасываются целиком. */
export function useCloseFeedbackMonth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (month: string) => monthlyFeedbackApi.closeMonth(month),
    onSuccess: (view, month) => {
      qc.setQueryData(keys.monthlyFeedbackMonth(month), view);
      void qc.invalidateQueries({ queryKey: keys.monthlyFeedbackMonths });
      void qc.invalidateQueries({ queryKey: keys.monthlyFeedbackSheets(month) });
    },
  });
}

export function useHomeworkCard(id: number | null) {
  return useQuery({
    queryKey: keys.homeworkCard(id ?? 0),
    queryFn: ({ signal }) => homeworkApi.card(id!, signal),
    enabled: id != null && Number.isSafeInteger(id) && id > 0,
  });
}

export function useCopyHomeworkToLesson(sourceId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: Schema<'CopyHomeworkToLessonRequest'>; key: string }) =>
      homeworkApi.copyToLesson(sourceId, body, key),
    onSuccess: (copy) => {
      if (copy.id != null) client.setQueryData(keys.homeworkCard(copy.id), copy);
      void client.invalidateQueries({ queryKey: ['homework'] });
      void client.invalidateQueries({ queryKey: ['lessons'] });
      void client.invalidateQueries({ queryKey: keys.teacherWorkspace });
    },
  });
}

/** Все фильтры и страница входят в ключ; соседние страницы не подменяют друг друга. */
export function useHomeworkList(params: HomeworkListParams, enabled = true) {
  return useQuery({
    queryKey: keys.homeworkList(params),
    queryFn: ({ signal }) => homeworkApi.list(params, signal),
    enabled,
  });
}

/** Действующие назначения не содержат архивные классы. Дополняем справочник при
 * открытии фильтра ограниченными страницами обеих вкладок, сохраняя только подписи. */
export function useHomeworkFilterOptions(enabled: boolean) {
  return useQuery({
    queryKey: keys.homeworkFilterOptions,
    enabled,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const classes = new Map<number, string>();
      const subjects = new Map<number, string>();
      for (const scope of ['ACTUAL', 'HISTORY'] as const) {
        for (let page = 0; ; page++) {
          signal.throwIfAborted();
          const result = await homeworkApi.list({ scope, page, size: 50 }, signal);
          for (const row of result.content ?? []) {
            if (row.classId != null && row.className) classes.set(row.classId, row.className);
            if (row.subjectId != null && row.subjectName) subjects.set(row.subjectId, row.subjectName);
          }
          if (result.last === true || page + 1 >= (result.totalPages ?? 1)) break;
        }
      }
      return {
        classes: [...classes].map(([id, name]) => ({ id, name })),
        subjects: [...subjects].map(([id, name]) => ({ id, name })),
      };
    },
  });
}

export function useMyClassContext() {
  return useQuery({
    queryKey: keys.myClassContext,
    queryFn: ({ signal }) => request<Schema<'MyClassContextView'>>('/my-class/context', { signal }),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function useMyClassRoster(classId: number | null) {
  return useInfiniteQuery({
    queryKey: classId == null ? ['my-class', 'classes', 'none', 'students'] : keys.myClassRoster(classId),
    enabled: classId != null,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => request<Schema<'MyClassRosterView'>>(
      `/my-class/classes/${classId}/students?page=${pageParam}&size=24`,
      { signal },
    ),
    getNextPageParam: (lastPage) => lastPage.hasMore ? (lastPage.page ?? 0) + 1 : undefined,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function useMyClassSubjects(classId: number | null, periodId: number | null) {
  return useQuery({
    queryKey: classId == null || periodId == null
      ? ['my-class', 'subjects', 'none']
      : keys.myClassSubjects(classId, periodId),
    enabled: classId != null && periodId != null,
    queryFn: ({ signal }) => request<Schema<'MyClassSubjectsView'>>(
      `/my-class/classes/${classId}/subjects?periodId=${periodId}`,
      { signal },
    ),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

/** Every page of a MyClass list: the journal grid is wrong with only its first page. */
async function allMyClassPages<T>(
  path: string,
  signal: AbortSignal,
): Promise<T[]> {
  const items: T[] = [];
  const separator = path.includes('?') ? '&' : '?';
  for (let page = 0; ; page++) {
    signal.throwIfAborted();
    const result = await request<{ items?: T[]; hasMore?: boolean }>(
      `${path}${separator}page=${page}&size=100`,
      { signal },
    );
    items.push(...(result.items ?? []));
    if (!result.hasMore) return items;
  }
}

/**
 * Журнал вкладки «Оценки» одним снимком: состав, оценки, опубликованные итоги и средние по
 * предмету. Четыре ответа складываются в одну таблицу, поэтому и грузятся, и падают вместе —
 * сетка из оценок одного момента и средних другого разошлась бы на глазах.
 */
export function useMyClassSubjectJournal(
  classId: number | null,
  periodId: number | null,
  subjectId: number | null,
) {
  return useQuery({
    queryKey: classId == null || periodId == null || subjectId == null
      ? ['my-class', 'journal', 'none']
      : keys.myClassSubjectJournal(classId, periodId, subjectId),
    enabled: classId != null && periodId != null && subjectId != null,
    queryFn: async ({ signal }) => {
      const root = `/my-class/classes/${classId}`;
      const scope = `periodId=${periodId}&subjectId=${subjectId}`;
      // Баллы СОР/СОЧ с V142 — результаты работ, а не оценки: без пятого запроса классный руководитель
      // видел бы меньше, чем учитель, который их поставил.
      const [students, grades, finals, results, assessment] = await Promise.all([
        allMyClassPages<Schema<'MyClassStudentView'>>(`${root}/students`, signal),
        allMyClassPages<Schema<'MyClassGradeItemView'>>(`${root}/grades?${scope}`, signal),
        allMyClassPages<Schema<'MyClassFinalGradeItemView'>>(`${root}/final-grades?${scope}`, signal),
        request<Schema<'MyClassGradeResultsView'>>(`${root}/grade-results?${scope}`, { signal }),
        request<Schema<'MyClassAssessmentResultsView'>>(`${root}/assessment-results?${scope}`, { signal }),
      ]);
      return { students, grades, finals, results, assessment };
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

/** Журнал посещаемости предмета: клетки считает сервер, черновики он не раскрывает. */
export function useMyClassAttendanceJournal(
  classId: number | null,
  periodId: number | null,
  subjectId: number | null,
) {
  return useQuery({
    queryKey: classId == null || periodId == null || subjectId == null
      ? ['my-class', 'attendance-journal', 'none']
      : keys.myClassAttendanceJournal(classId, periodId, subjectId),
    enabled: classId != null && periodId != null && subjectId != null,
    queryFn: ({ signal }) => request<Schema<'MyClassAttendanceJournalView'>>(
      `/my-class/classes/${classId}/attendance-journal?periodId=${periodId}&subjectId=${subjectId}`,
      { signal },
    ),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

/**
 * Неделя расписания класса. `/schedule` принимает даты одного периода, поэтому неделя на
 * стыке четвертей — это несколько запросов, и они грузятся и падают вместе.
 */
export function useMyClassWeekSchedule(
  classId: number | null,
  weekStart: string | null,
  parts: ReadonlyArray<{ periodId: number; from: string; to: string }>,
) {
  return useQuery({
    queryKey: classId == null || weekStart == null
      ? ['my-class', 'schedule', 'none']
      : [...keys.myClassWeekSchedule(classId, weekStart), parts.map((part) => part.periodId).join(',')],
    enabled: classId != null && weekStart != null,
    queryFn: ({ signal }) => Promise.all(parts.map((part) => request<Schema<'MyClassScheduleView'>>(
      `/my-class/classes/${classId}/schedule?periodId=${part.periodId}&from=${part.from}&to=${part.to}`,
      { signal },
    ))),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function useMyClassSummary(classId: number | null, periodId: number | null) {
  return useQuery({
    queryKey: classId == null || periodId == null
      ? ['my-class', 'summary', 'none']
      : keys.myClassSummary(classId, periodId),
    enabled: classId != null && periodId != null,
    queryFn: ({ signal }) => request<Schema<'MyClassSummaryView'>>(
      `/my-class/classes/${classId}/summary?periodId=${periodId}`,
      { signal },
    ),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

// KTP commands retain their key for retries of the same payload. Revisions and
// fingerprints are checked by the server; a conflict must be reviewed again.
export function useKtpCommand<T, V>(action: (variables: V, key: string) => Promise<T>, invalidates = true) {
  const client = useQueryClient();
  const attempt = useRef<{ signature: string; file?: File; key: string }>();
  return useMutation({
    mutationFn: (variables: V) => {
      const signature = JSON.stringify(variables);
      const file = variables && typeof variables === 'object' && 'file' in variables ? variables.file as File : undefined;
      if (!attempt.current || attempt.current.signature !== signature || attempt.current.file !== file) {
        attempt.current = { signature, file, key: crypto.randomUUID() };
      }
      return action(variables, attempt.current.key);
    },
    retry: false,
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) {
        await Promise.all([client.invalidateQueries({ queryKey: keys.ktp, predicate: query => !['activation', 'initial-preview', 'transition', 'removal-preview'].includes(String(query.queryKey[1])) }), client.invalidateQueries({ queryKey: ['lessons'] })]);
      }
    },
    onSuccess: async () => {
      attempt.current = undefined;
      if (!invalidates) return;
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.ktp, predicate: query => !['activation', 'initial-preview', 'transition', 'removal-preview'].includes(String(query.queryKey[1])) }),
        client.invalidateQueries({ queryKey: ['lessons'] }),
        client.invalidateQueries({ queryKey: keys.teacherWorkspace }),
      ]);
    },
  });
}
export function useKtpContext(enabled = true) {
  return useQuery({ queryKey: keys.ktpResource('context'), queryFn: ({ signal }) => ktpApi.context(signal), enabled });
}
export function useKtpImports(filters: KtpListFilters = {}, enabled = true) {
  return useInfiniteQuery({ queryKey: keys.ktpList('imports', filters), initialPageParam: undefined as number | undefined, enabled,
    queryFn: ({ pageParam, signal }) => ktpApi.imports(pageParam, signal, filters), getNextPageParam: page => page.nextCursor ?? undefined,
    refetchInterval: query => query.state.data?.pages.some(page => page.items?.some(item => runningKtp(item.status))) ? 4000 : false });
}
export function useKtpBindings(enabled = true, filters: KtpListFilters = {}) {
  return useInfiniteQuery({ queryKey: keys.ktpList('bindings', filters), initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => ktpApi.bindings(pageParam, signal, filters), getNextPageParam: page => page.nextCursor ?? undefined, enabled });
}
// Цели копии меняют другие учителя (занятый класс, новый черновик) — каждый раз свежие.
export function useKtpCopyTargets(bindingId: number, versionId: number, enabled = true) {
  return useQuery({ queryKey: keys.ktpResource('copy-targets', bindingId, versionId), queryFn: ({ signal }) => ktpApi.copyTargets(bindingId, versionId, signal),
    enabled: enabled && bindingId > 0 && versionId > 0, staleTime: 0, retry: false });
}
export function useKtpRemovalPreview(target: KtpRemovalTarget) {
  return useQuery({ queryKey: keys.ktpRemovalPreview(target), queryFn: ({ signal }) => ktpApi.removalPreview(target, signal), staleTime: 0, refetchOnWindowFocus: false, retry: false });
}
export function useKtpImport(id: number) {
  return useQuery({ queryKey: keys.ktpResource('import', id), queryFn: ({ signal }) => ktpApi.import(id, signal), enabled: id > 0,
    refetchInterval: query => runningKtp(query.state.data?.status) ? 3000 : false });
}
export function useKtpJob(id?: number) {
  return useQuery({ queryKey: keys.ktpResource('job', id), queryFn: ({ signal }) => ktpApi.job(id!, signal), enabled: !!id,
    refetchInterval: query => runningKtp(query.state.data?.status) ? 3000 : false });
}
export function useKtpDiagnostics(id?: number) {
  return useInfiniteQuery({ queryKey: keys.ktpResource('diagnostics', id), initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => ktpApi.diagnostics(id!, pageParam, signal), getNextPageParam: page => page.nextCursor ?? undefined, enabled: !!id });
}
export function useKtpDraft(id: number) {
  return useQuery({ queryKey: keys.ktpResource('draft', id), queryFn: ({ signal }) => ktpApi.draft(id, signal), enabled: id > 0 });
}
export function useKtpParsePreview(id: number, jobId?: number, enabled = true) {
  return useQuery({ queryKey: keys.ktpResource('parse-preview', id, jobId), queryFn: ({ signal }) => ktpApi.parsePreview(id, jobId!, signal), enabled: enabled && id > 0 && !!jobId, retry: false, staleTime: 0, refetchOnWindowFocus: false });
}
export function useKtpActivation(id: number, enabled: boolean) {
  return useQuery({ queryKey: keys.ktpResource('activation', id), queryFn: ({ signal }) => ktpApi.activation(id, signal), enabled: enabled && id > 0, staleTime: 0 });
}
export function useKtpBinding(id?: number) {
  return useQuery({ queryKey: keys.ktpResource('binding', id), queryFn: ({ signal }) => ktpApi.binding(id!, signal), enabled: !!id });
}
export function useKtpProgress(id?: number) {
  return useQuery({ queryKey: keys.ktpResource('progress', id), queryFn: ({ signal }) => ktpApi.progress(id!, signal), enabled: !!id });
}
export function useKtpHistoricalLessons(classId: number, subjectId: number, date: string) {
  return useInfiniteQuery({
    queryKey: keys.ktpHistoricalLessons(classId, subjectId, date), enabled: classId > 0 && subjectId > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => lessonsApi.list({ classId, dateFrom: date, dateTo: date, status: 'ACTIVE', page: pageParam, size: 50 }, signal),
    getNextPageParam: page => (page.number ?? 0) + 1 < (page.totalPages ?? 0) ? (page.number ?? 0) + 1 : undefined,
    staleTime: 0,
  });
}
export function useKtpDistribution(id?: number) {
  return useQuery({ queryKey: keys.ktpResource('distribution', id), queryFn: ({ signal }) => ktpApi.distribution(id!, signal), enabled: !!id });
}
export function useKtpInitialPreview(id: number, enabled: boolean) {
  return useQuery({ queryKey: keys.ktpResource('initial-preview', id), queryFn: ({ signal }) => ktpApi.initialPreview(id, signal), enabled, staleTime: 0, refetchOnMount: 'always' });
}
export function useKtpHistory(id: number) {
  return useInfiniteQuery({ queryKey: keys.ktpResource('history', id), initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => ktpApi.history(id, pageParam, signal), getNextPageParam: page => page.nextCursor ?? undefined, enabled: Number.isSafeInteger(id) && id > 0 });
}
export function useKtpVersion(id?: number, versionId?: number) {
  return useQuery({ queryKey: keys.ktpResource('version', id, versionId), queryFn: ({ signal }) => ktpApi.version(id!, versionId!, signal), enabled: !!id && !!versionId });
}
export function useKtpTransition(id: number, enabled: boolean) {
  return useQuery({ queryKey: keys.ktpResource('transition', id), queryFn: ({ signal }) => ktpApi.transition(id, signal), enabled, staleTime: 0, refetchOnMount: 'always' });
}
export function useKtpTeaching(id: number, enabled = true, scope: KtpReadScope = 'teacher') {
  return useQuery({ queryKey: keys.ktpTeaching(id, scope), queryFn: ({ signal }) => ktpApi.teaching(id, signal, scope), enabled: enabled && id > 0 });
}
export function useKtpTeachingHistory(id: number, enabled: boolean, scope: KtpReadScope = 'teacher') {
  return useInfiniteQuery({ queryKey: keys.ktpResource(`teaching-history-${scope}`, id), initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => ktpApi.teachingHistory(id, pageParam, signal, scope), getNextPageParam: page => page.nextCursor ?? undefined, enabled });
}

/** Школьный календарь выбранной недели, включая все страницы событий. */
export function useScheduleWeekCalendar(yearId: number | null, classId: number | null, from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.scheduleWeekCalendar(yearId, classId, from, to),
    enabled: enabled && yearId != null && classId != null,
    queryFn: async ({ signal }) => {
      const result: CalendarEvent[] = [];
      for (let page = 0; ; page += 1) {
        const response = await scheduleSettingsApi.listCalendarEvents(yearId!, {
          classId: classId!, dateFrom: from, dateTo: to, status: 'ACTIVE', page, size: 100,
        }, signal);
        result.push(...response.content);
        if (page + 1 >= response.totalPages) return result;
      }
    },
  });
}

export function useResolveScheduleLesson() {
  return useMutation({
    mutationFn: async ({ scheduleLessonId, date }: { scheduleLessonId: number; date: string }) =>
      (await lessonsApi.list({ scheduleLessonId, dateFrom: date, dateTo: date, size: 1 })).content?.[0],
  });
}

export function useAcademicYearReadiness(id: string | null) {
  return useQuery({ queryKey: keys.yearReadiness(id), enabled: id != null,
    queryFn: ({ signal }) => schoolYearLifecycleApi.readiness(id!, signal), staleTime: 0 });
}
export function useAcademicYearLifecycleHistory(id: string | null) {
  return useQuery({ queryKey: keys.yearLifecycleHistory(id), enabled: id != null,
    queryFn: ({ signal }) => schoolYearLifecycleApi.history(id!, signal) });
}
export function useAcademicYearLifecycleCommand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; restore?: import('@/lib/apiSchemas').Schema<'RestoreAcademicYearRequest'> }) => {
      if (vars.restore) await schoolYearLifecycleApi.restore(vars.id, vars.restore);
      else await schoolYearLifecycleApi.complete(vars.id);
    },
    onSuccess: async () => { await Promise.all([
      qc.invalidateQueries({ queryKey: ['academic-years'] }), qc.invalidateQueries({ queryKey: ['gradebook'] }),
      qc.invalidateQueries({ queryKey: ['my-class'] }),
    ]); },
  });
}

export function useFinalGradeHistory(id: number | null) {
  return useQuery({ queryKey: keys.finalGradeHistory(id), enabled: id != null,
    queryFn: ({ signal }) => finalGradesApi.history(id!, signal) });
}
/** «Подтвердить и опубликовать»: опубликованное число после правки баллов (ТЗ №9). */
export function useRepublishFinalGrade() {
  return useFinalGradeCommand((vars: { id: number; value: number; expectedVersion: number; reason?: string }) =>
    finalGradesApi.republish(vars.id, { value: vars.value, expectedVersion: vars.expectedVersion, reason: vars.reason }));
}

export function useAssessmentResults(workId: number | null) {
  return useQuery({
    queryKey: keys.assessmentResults(workId),
    enabled: workId != null,
    queryFn: ({ signal }) => assessmentWorksApi.results(workId!, signal),
    retry: (count, error) => !(error instanceof ApiError && [403, 404].includes(error.status)) && count < 1,
  });
}

export function useAssessmentLimits(
  query: { classId: number; subjectId: number; academicPeriodId: number; subgroupId?: number | null } | null,
) {
  return useQuery({
    queryKey: ['assessment-works', 'limits', query] as const,
    enabled: query != null,
    staleTime: 0,
    queryFn: ({ signal }) => assessmentWorksApi.limits(query!, signal),
  });
}

/**
 * Любая команда над работой меняет сразу несколько экранов: карточку урока, расписание
 * (плашка «СОР 1»), журнал (колонка) и итоги. Сбрасываем их деревья целиком — работа живёт
 * на всех четырёх, и вторая копия состояния расходилась бы с сервером.
 */
function useAssessmentWorkCommand<TVars>(mutationFn: (vars: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['assessment-works'] });
      void qc.invalidateQueries({ queryKey: ['lessons'] });
      void qc.invalidateQueries({ queryKey: ['schedule'] });
      void qc.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });
}

/**
 * Уроки, на которые можно перенести работу: тот же класс, подгруппа, предмет и четверть.
 * Список — урока `classId` в окне дат вокруг работы; отбор по связке делается здесь, а
 * окончательно допустимость проверяет сервер (`ASSESSMENT_TARGET_LESSON_INVALID`).
 */
export function useRescheduleCandidates(
  lesson: { id?: number; classId?: number; date?: string } | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['assessment-works', 'candidates', lesson?.id ?? 0] as const,
    enabled: enabled && lesson?.classId != null && lesson?.date != null,
    staleTime: 0,
    queryFn: ({ signal }) => {
      const base = new Date(`${lesson!.date}T00:00:00`);
      const iso = (shift: number) => {
        const d = new Date(base);
        d.setDate(d.getDate() + shift);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      };
      return lessonsApi.list({ classId: lesson!.classId, dateFrom: iso(-60), dateTo: iso(120), size: 200 }, signal);
    },
  });
}

export function useCreateAssessmentWork() {
  return useAssessmentWorkCommand((vars: { lessonId: number; kind: 'SOR' | 'SOCH'; maxScore: number; reminderDaysBefore: number }) =>
    assessmentWorksApi.create(vars.lessonId, {
      kind: vars.kind, maxScore: vars.maxScore, reminderDaysBefore: vars.reminderDaysBefore,
    }));
}

export function useUpdateAssessmentWork() {
  return useAssessmentWorkCommand((vars: { workId: number; maxScore?: number; reminderDaysBefore?: number; expectedVersion?: number }) =>
    assessmentWorksApi.update(vars.workId, {
      maxScore: vars.maxScore, reminderDaysBefore: vars.reminderDaysBefore, expectedVersion: vars.expectedVersion,
    }));
}

export function useConductAssessmentWork() {
  return useAssessmentWorkCommand((workId: number) => assessmentWorksApi.conduct(workId));
}

export function useCancelAssessmentWork() {
  return useAssessmentWorkCommand((vars: { workId: number; reason?: string; expectedVersion?: number }) =>
    assessmentWorksApi.cancel(vars.workId, { reason: vars.reason, expectedVersion: vars.expectedVersion }));
}

export function useRescheduleAssessmentWork() {
  return useAssessmentWorkCommand((vars: { workId: number; lessonId: number; expectedVersion?: number }) =>
    assessmentWorksApi.reschedule(vars.workId, { lessonId: vars.lessonId, expectedVersion: vars.expectedVersion }));
}

/**
 * Листы результатов работ, видимых в журнале: из них журнал берёт право править (`canManage`),
 * версии строк и состав. Сам журнал балл правки не знает — зеркало; поэтому спрашиваем лист.
 */
export function useAssessmentSheets(workIds: number[]) {
  return useQueries({
    queries: workIds.map((workId) => ({
      queryKey: keys.assessmentResults(workId),
      queryFn: ({ signal }: { signal: AbortSignal }) => assessmentWorksApi.results(workId, signal),
      retry: (count: number, error: unknown) =>
        !(error instanceof ApiError && [403, 404].includes(error.status)) && count < 1,
    })),
  });
}

export type SaveScoresResult = {
  saved: string[];
  failed: Array<{ key: string; message: string }>;
};

/**
 * «Сохранить баллы»: правки уходят по одной и последовательно — у каждой своя версия строки и
 * свой отказ, а `Promise.all` оставил бы итог пачки неизвестным. Успешные не откатываются;
 * неуспешные возвращаются с текстом, чтобы журнал не показал ложного успеха. Исправление
 * выставленного СОЧ идёт командой с причиной, остальное — обычным сохранением.
 */
export function useSaveAssessmentScores() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: {
      changes: import('@/lib/journalScoresModel').ScoreChange[];
      reason?: string;
    }): Promise<SaveScoresResult> => {
      const result: SaveScoresResult = { saved: [], failed: [] };
      for (const change of vars.changes) {
        try {
          if (change.kind === 'SOCH' && change.before != null) {
            await assessmentWorksApi.correct(change.workId, change.studentProfileId, {
              score: change.score,
              reason: vars.reason ?? '',
              expectedVersion: change.version ?? undefined,
            });
          } else {
            await assessmentWorksApi.saveResult(change.workId, change.studentProfileId, {
              score: change.score,
              expectedVersion: change.version ?? undefined,
            });
          }
          result.saved.push(change.key);
        } catch (error) {
          result.failed.push({
            key: change.key,
            message: error instanceof ApiError ? error.message : 'Не удалось сохранить балл',
          });
        }
      }
      return result;
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['assessment-works'] });
      void qc.invalidateQueries({ queryKey: ['gradebook'] });
      // Проблемный список и счётчики считает сервер: после записи их перечитывают, а не досчитывают.
      void qc.invalidateQueries({ queryKey: ['fill-control'] });
    },
  });
}

/** «Не выполнял работу»: отдельная команда, а не балл — после неё перечитываются лист, журнал и контроль. */
export function useMarkNotTaken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { workId: number; studentProfileId: number }) =>
      assessmentWorksApi.markNotTaken(vars.workId, vars.studentProfileId),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['assessment-works'] });
      void qc.invalidateQueries({ queryKey: ['gradebook'] });
      void qc.invalidateQueries({ queryKey: ['fill-control'] });
    },
  });
}

export function useAssessmentHistory(workId: number | null) {
  return useQuery({
    queryKey: keys.assessmentHistory(workId),
    enabled: workId != null,
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: ({ signal }) => assessmentWorksApi.history(workId!, signal),
  });
}

/**
 * Исправление балла СОЧ. Меняется расчёт четверти, поэтому сбрасывается журнал и итоги
 * (`gradebook`), но не опубликованный итог: он остаётся прежним до повторного подтверждения.
 */
export function useCorrectAssessmentResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { workId: number; studentProfileId: number; score: number; reason: string; expectedVersion?: number }) =>
      assessmentWorksApi.correct(vars.workId, vars.studentProfileId, {
        score: vars.score, reason: vars.reason, expectedVersion: vars.expectedVersion,
      }),
    onSuccess: (_result, vars) => {
      void qc.invalidateQueries({ queryKey: ['assessment-works', vars.workId] });
      void qc.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });
}

export function useCorrectFinalGrade() {
  return useFinalGradeCommand((vars: { id: number; body: import('@/lib/apiSchemas').Schema<'CorrectFinalGradeRequest'> }) =>
    finalGradesApi.correctTechnicalError(vars.id, vars.body));
}

export function useClassYearFinals(query: import('@/lib/gradebookApi').YearFinalsQuery | null) {
  return useQuery({ queryKey: keys.classYearFinals(query), enabled: query != null,
    queryFn: ({ signal }) => finalGradesApi.ofYearClass(query!, signal) });
}
export function usePublishClassYearFinals() {
  return useFinalGradeCommand((query: import('@/lib/gradebookApi').YearFinalsQuery) => finalGradesApi.publishYearClass(query));
}

export function useStudentYearTransition(classId: string | null) {
 return useQuery({ queryKey: keys.studentYearTransition(classId), enabled: classId != null,
  queryFn: ({signal}) => studentYearTransitionApi.preview(classId!,signal) });
}
export function useStudentYearDecisions(studentId: string | null) {
 return useQuery({ queryKey: keys.studentYearDecisions(studentId), enabled: studentId != null,
  queryFn: ({signal}) => studentYearTransitionApi.history(studentId!,signal) });
}
export function useApplyStudentYearTransition() {
 const qc=useQueryClient();
 return useMutation({ mutationFn: (v: {classId: string; body: import('@/lib/apiSchemas').Schema<'StudentYearDecisionRequest'>}) => studentYearTransitionApi.apply(v.classId,v.body),
  onSuccess: async () => { await Promise.all([qc.invalidateQueries({queryKey:['student-year-transition']}), qc.invalidateQueries({queryKey:['student-year-decisions']}), qc.invalidateQueries({queryKey:['my-class']}), qc.invalidateQueries({queryKey:['gradebook']}), qc.invalidateQueries({queryKey:['academic-years']})]); } });
}

export function useStudentYearDecisionCancellation(decisionId: number | null) {
  return useQuery({ queryKey: keys.studentYearDecisionCancellation(decisionId), enabled: decisionId != null,
    staleTime: 0, queryFn: ({ signal }) => studentYearTransitionApi.cancellationPreview(decisionId!, signal) });
}

export function useCancelStudentYearDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value: { decisionId: number; body: Schema<'StudentYearDecisionCancellationRequest'> }) =>
      studentYearTransitionApi.cancel(value.decisionId, value.body),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['student-year-transition'] }),
        qc.invalidateQueries({ queryKey: ['student-year-decisions'] }),
        qc.invalidateQueries({ queryKey: ['my-class'] }),
        qc.invalidateQueries({ queryKey: ['gradebook'] }),
        qc.invalidateQueries({ queryKey: ['academic-years'] }),
      ]);
    },
  });
}

export function useMyClassYearDecisions(classId: number) {
  return useQuery({ queryKey: keys.myClassYearDecisions(classId), staleTime: 0,
    queryFn: ({ signal }) => studentYearTransitionApi.classHistory(classId, signal) });
}

export function useSaveAcademicPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value: { periodId: string; input: UpdatePeriodInput } | { periodId?: never; input: CreatePeriodInput }) =>
      value.periodId === undefined ? createPeriod(value.input) : updatePeriod(value.periodId, value.input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['academic-periods'] }),
        qc.invalidateQueries({ queryKey: ['gradebook'] }),
        qc.invalidateQueries({ queryKey: ['my-class'] }),
        qc.invalidateQueries({ queryKey: ['academic-years'] }),
      ]);
    },
  });
}
