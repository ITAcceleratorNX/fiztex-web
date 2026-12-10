import type { Schema } from './apiSchemas';

// Types mirror the Spring backend DTOs (Scope 1 contract).

// Unified with school subjects: admissions no longer has a separate subject entity/status.
export type SubjectStatus = 'ACTIVE' | 'ARCHIVED';
export type TestStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED';
export type VersionStrategy = 'KEEP_CURRENT' | 'NEW_VERSION';
export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'OPEN_TEXT' | 'PHOTO';
export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type AssignmentStatus =
  | 'ASSIGNED'
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'AWAITING_REVIEW'
  | 'REVIEWED'
  | 'OPEN_FOR_VIEWING';

export interface Admin {
  token: string;
  email: string;
  fullName: string;
  /**
   * Роль аккаунта с бэкенда. Панель админская, но входят в неё и учителя, а разделы
   * `/api/admin/*` учительскому токену отвечают 401 — и общий `request()` считает это
   * концом сессии. Поэтому роль нужна хотя бы для того, чтобы не привести учителя на
   * экран, который его тут же разлогинит.
   */
  role?: string;
  /**
   * Вход был по временному паролю: до смены пароля бэкенд отвечает 403
   * `PASSWORD_CHANGE_REQUIRED` на всё, кроме смены пароля и выхода. Поэтому отметка
   * хранится в профиле — после перезагрузки страницы панель обязана помнить, что
   * человека нужно увести на смену пароля, а не в раздел, где его ждут одни отказы.
   */
  mustChangePassword?: boolean;
}

/** A subject, sourced from the unified «Школьные предметы» (school_subjects). */
export interface Subject {
  id: number;
  name: string;
  status: SubjectStatus;
}

export interface TestVersionSummary {
  id: number;
  versionNumber: number;
  createdAt: string;
  updatedAt: string;
}

export interface TestAssignmentView {
  id: number;
  applicantId: number;
  applicantName: string;
  grade: string;
  accessCode: string | null;
  versionNumber: number | null;
  status: AssignmentStatus;
  assignedAt: string;
  assignedBy: string | null;
  canChangeVersion: boolean;
}

export interface AnswerOptionResponse {
  id: number;
  text: string;
  isCorrect: boolean;
  orderIndex: number;
}

export interface QuestionResponse {
  id: number;
  topic: string | null;
  difficulty: QuestionDifficulty | null;
  type: QuestionType;
  text: string;
  maxScore: number;
  allowPhoto: boolean;
  referenceAnswer: string | null;
  gradingCriteria: string | null;
  orderIndex: number;
  isDraft: boolean;
  options: AnswerOptionResponse[];
  /** Вопрос-источник, если этот вопрос скопирован из другого теста. */
  sourceQuestionId: number | null;
  /**
   * Замечания к формулам вопроса: считает бэк из текста при каждом чтении. `ERROR` закрывает
   * активацию теста — учитель обязан исправить фрагмент до публикации.
   */
  formulaIssues?: QuestionFormulaIssue[];
  /** Presigned-ссылка на прикреплённый рисунок вопроса, или `null`, если его нет. */
  imageUrl: string | null;
}

/** Замечание к формуле — форма из контракта (`Schema<'QuestionFormulaIssue'>`). */
export type QuestionFormulaIssue = Schema<'QuestionFormulaIssue'>;

export interface AnswerOptionRequest {
  text: string;
  isCorrect?: boolean;
  orderIndex?: number;
}

export interface QuestionRequest {
  topic?: string | null;
  difficulty?: QuestionDifficulty | null;
  type: QuestionType;
  text: string;
  maxScore: number;
  allowPhoto?: boolean;
  referenceAnswer?: string | null;
  gradingCriteria?: string | null;
  orderIndex?: number;
  options?: AnswerOptionRequest[];
  /**
   * Вопрос-источник при добавлении из другого теста. Возвращается на сервер при сохранении —
   * иначе связь потерялась бы, и защита от повторного добавления перестала бы работать.
   */
  sourceQuestionId?: number | null;
}

export interface Test {
  formulaProfile?: import('./formulaProfiles').FormulaProfile;
  id: number;
  title: string;
  subjectId: number;
  subjectName: string;
  grade: string;
  durationMinutes: number;
  minScore: number;
  maxScore: number | null;
  minPercent: number | null;
  questionCount: number;
  draftQuestionCount: number;
  rules: string | null;
  status: TestStatus;
  allowBackNavigation: boolean;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  useAiGeneration: boolean;
  showResultAfterReview: boolean;
  currentVersionNumber: number | null;
  currentVersionCreatedAt: string | null;
  assignmentCount: number;
  versions: TestVersionSummary[];
  assignments: TestAssignmentView[];
  questions?: QuestionResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface TestRequest {
  title: string;
  subjectId: number;
  grade: string;
  durationMinutes: number;
  minScore: number;
  rules?: string | null;
  status?: TestStatus;
  allowBackNavigation?: boolean;
  maxAttempts?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  useAiGeneration?: boolean;
  showResultAfterReview?: boolean;
  versionStrategy?: VersionStrategy;
  questions?: QuestionRequest[];
}

export interface AssignmentSummary {
  id: number;
  testId: number;
  testTitle: string;
  versionNumber: number | null;
  accessCode: string | null;
  status: AssignmentStatus;
  assignedAt: string;
}

export interface Applicant {
  id: number;
  childFullName: string;
  grade: string;
  parentFullName: string | null;
  parentPhone: string | null;
  comment: string | null;
  accessCode: string | null;
  assignments: AssignmentSummary[];
  createdAt: string;
}

export interface ApplicantRequest {
  childFullName: string;
  grade: string;
  parentFullName?: string | null;
  parentPhone?: string | null;
  comment?: string | null;
}

export interface SkippedAssignment {
  applicantId: number;
  applicantName: string | null;
  reason: string;
}

export interface AssignResult {
  created: AssignmentSummary[];
  skipped: SkippedAssignment[];
}

// ---- Admin answer review (проверка ответов) ----

export type ResultStatus = 'PENDING' | 'REVIEWED' | 'OPEN_FOR_VIEWING';

export interface ReviewOption {
  id: number;
  text: string;
  correct: boolean;
  selected: boolean;
}

export interface ReviewPhoto {
  id: number;
  url: string;
}

export interface AnswerReviewItem {
  questionId: number;
  topic: string | null;
  type: QuestionType;
  questionText: string;
  /** Рисунок к вопросу, если он был прикреплён. */
  imageUrl: string | null;
  applicantAnswer: string | null;
  options: ReviewOption[];
  referenceAnswer: string | null;
  photos: ReviewPhoto[];
  autoScore: number | null;
  aiScore: number | null;
  aiComment: string | null;
  aiConfidence: 'HIGH' | 'MEDIUM' | 'LOW' | null;
  aiWarning: string | null;
  finalScore: number | null;
  maxScore: number;
  adminComment: string | null;
}

export interface SuspiciousLogItem {
  type: string;
  details: string | null;
  occurredAt: string;
  questionId?: number | null;
  /** 1-based position of the question the applicant was on when the event fired (TZ §5). */
  questionOrder?: number | null;
}

export interface TopicScore {
  earned: number;
  max: number;
  percent: number;
}

export interface ResultListItem {
  attemptId: number;
  applicantName: string;
  testTitle: string;
  status: ResultStatus;
  totalScore: number;
  maxScore: number;
  minScore: number;
  finishedAt: string | null;
}

export interface ReviewDetail {
  resultId: number | null;
  attemptId: number;
  assignmentId: number;
  applicantName: string;
  testTitle: string;
  totalScore: number;
  percent: number;
  minScore: number;
  passed: boolean;
  status: ResultStatus;
  schoolComment: string | null;
  internalComment: string | null;
  attemptStatus: AssignmentStatus;
  answers: AnswerReviewItem[];
  suspiciousLogs: SuspiciousLogItem[];
  tabSwitchCount: number;
  violationCount: number;
  topicBreakdown: Record<string, TopicScore>;
  weakTopics: string[];
  finishedAt: string | null;
}

export interface ScoreAnswerRequest {
  finalScore: number;
  adminComment?: string | null;
}

export interface ConfirmReviewRequest {
  schoolComment?: string | null;
  internalComment?: string | null;
}

// ---- Subject materials library ----

export type MaterialStatus = 'UPLOADED' | 'EXTRACTING' | 'READY' | 'EXTRACTION_FAILED';

export interface Material {
  id: number;
  subjectId: number;
  title: string;
  description: string | null;
  topic: string | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  status: MaterialStatus;
  /**
   * Мёртвый флаг сервера: материалы предмета нигде не показываются ученикам
   * (`listVisibleToStudents` не вызывается), поэтому в интерфейсе его нет.
   */
  visibleToStudents: boolean;
  createdAt: string;
  errorMessage: string | null;
}

export interface MaterialUpdateRequest {
  title?: string;
  description?: string | null;
  topic?: string | null;
}

export interface MaterialDownloadResponse {
  url: string;
}

// ---- Test generation (AI) ----

export type GenerationJobStatus = 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';

/** GENERATE — сочинить вопросы по материалам; IMPORT — перенести готовые из файла. */
export type GenerationJobKind = 'GENERATE' | 'IMPORT';

export interface GenerateTestRequest {
  materialIds: number[];
  count: number;
  types: Array<'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'>;
  difficulty?: QuestionDifficulty | null;
  topic?: string | null;
}

export interface GenerationJobResponse {
  id: number;
  testId: number;
  kind: GenerationJobKind;
  status: GenerationJobStatus;
  errorMessage: string | null;
  createdAt: string;
  finishedAt: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  /** Имя загруженного файла — только для IMPORT. */
  sourceFileName: string | null;
  addedQuestionCount: number | null;
  /** Импорт прошёл, но прочиталось не всё: лимит страниц или нечитаемая страница. */
  warningMessage: string | null;
}

/** Вариант вопроса, созданный AI. В базу не сохраняется — сначала предпросмотр. */
export interface AiQuestionVariantResponse {
  question: QuestionRequest;
  /** Краткий ход вычисления: по нему администратор проверяет пересчитанный ответ. */
  solution: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
}

// ---- Admissions admin (monitoring & notifications) ----

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export type AdmissionNotificationType =
  | 'STARTED'
  | 'SUBMITTED'
  | 'TIME_EXPIRED'
  | 'FOCUS_LOST'
  | 'FOCUS_RETURNED'
  | 'RESUMED'
  | 'CONNECTION_ISSUE';

export interface NotificationItem {
  id: number;
  type: AdmissionNotificationType;
  applicantName: string;
  testTitle: string;
  attemptId: number;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface UnreadCountResponse {
  count: number;
}

export interface MonitoringAttemptItem {
  attemptId: number | null;
  assignmentId: number;
  applicantName: string;
  testTitle: string;
  status: AssignmentStatus | 'NOT_STARTED';
  startedAt: string | null;
  finishedAt: string | null;
  answeredCount: number;
  questionCount: number;
  focusLost: boolean;
  reentry: boolean;
  timeExpired: boolean;
  connectionIssue: boolean;
  retakeAllowed: boolean;
}
