import { request, requestBlob, requestMultipart } from '@/lib/api';
import type { Schema } from '@/lib/apiSchemas';

export type Textbook = Schema<'TextbookView'>;
export type TextbookCard = Schema<'TextbookCardView'>;
export type TextbookBinding = Schema<'TextbookBindingView'>;
export type BindingOptions = Schema<'BindingOptionsView'>;
export type BindingOptionsYear = Schema<'Year'>;
export type BindingOptionsPeriod = Schema<'PeriodOption'>;
export type BindingOptionsAssignment = Schema<'Assignment'>;
export type BindingBatch = Schema<'TextbookBindingBatchView'>;
export type SchoolBindingOptions = Schema<'SchoolBindingOptionsView'>;
export type SchoolYearOption = Schema<'SchoolYearOption'>;
export type SchoolClassOption = Schema<'SchoolClassOption'>;
export type TextbookPage = Schema<'PageTextbookView'>;
export type TextbookDependencies = Schema<'TextbookDependenciesView'>;
export type TextbookStatus = NonNullable<Textbook['status']>;
export type CreateBindingsRequest = Schema<'CreateTextbookBindingsRequest'>;
export type DuplicateCheck = Schema<'DuplicateCheckView'>;
export type LessonTextbooks = Schema<'LessonTextbooksView'>;
export type LessonTextbook = Schema<'LessonTextbookView'>;
export type SelectLessonTextbookRequest = Schema<'SelectLessonTextbookRequest'>;

/** Коды отказов, на которые у экранов есть свой ответ (контракт §8). */
export const TEXTBOOK_ERRORS = {
  duplicate: 'TEXTBOOK_DUPLICATE',
  blocked: 'TEXTBOOK_BLOCKED',
  bindingAlreadyEnded: 'TEXTBOOK_BINDING_ALREADY_ENDED',
  bindingNotStarted: 'TEXTBOOK_BINDING_NOT_STARTED',
  bindingStarted: 'TEXTBOOK_BINDING_STARTED',
  catalogManaged: 'TEXTBOOK_CATALOG_MANAGED',
  inUse: 'TEXTBOOK_IN_USE',
  notActiveForLesson: 'TEXTBOOK_NOT_ACTIVE_FOR_LESSON',
} as const;

/** Фильтры таблицы назначений. Пустое поле — «все». */
export type BindingFilters = {
  academicYearId: number;
  academicPeriodId?: number;
  subjectId?: number;
  classId?: number;
};

/** Фильтры каталога школы. */
export type CatalogFilters = {
  query?: string;
  subjectId?: number;
  status?: TextbookStatus;
  page: number;
  size: number;
};

/**
 * Личная библиотека учителя (LIBRARY-BE-001, `docs/textbook-library-contract.md` §1–§4).
 *
 * С школьным каталогом (V179) это рабочие файлы учителя для заданий и подготовки урока:
 * классам их больше не назначают. Учебник, перешедший в каталог, приходит с `catalog: true`
 * и правится только администрацией.
 */
export const teacherTextbooksApi = {
  card(textbookId: number, signal?: AbortSignal): Promise<TextbookCard> {
    return request<TextbookCard>(`/teacher/textbooks/${textbookId}`, { signal });
  },

  /**
   * Загрузка файла в библиотеку. Сервер сам определяет формат по сигнатуре и ещё раз
   * проверяет дубль по содержимому: на повтор отвечает 409 `TEXTBOOK_DUPLICATE` с уже
   * загруженным учебником в `details`, если не передан `allowDuplicate`.
   */
  upload(input: { file: File; title: string; subjectId: number; allowDuplicate?: boolean }): Promise<Textbook> {
    const formData = new FormData();
    formData.append('file', input.file);
    formData.append('title', input.title);
    formData.append('subjectId', String(input.subjectId));
    if (input.allowDuplicate) formData.append('allowDuplicate', 'true');
    return requestMultipart<Textbook>('/teacher/textbooks', formData);
  },

  /** Предупреждение о дубле **до** загрузки: 100-мегабайтный скан незачем гнать, чтобы узнать, что он уже есть. */
  duplicateCheck(sha256: string): Promise<DuplicateCheck> {
    return request<DuplicateCheck>('/teacher/textbooks/duplicate-check', {
      method: 'POST',
      body: { sha256 },
    });
  },

  /** Файл своего учебника. Под авторизацией, поэтому blob, а не ссылка. */
  content(textbookId: number, signal?: AbortSignal): Promise<Blob> {
    return requestBlob(`/teacher/textbooks/${textbookId}/content`, signal);
  },
};

/**
 * Учебники классов учителя — только чтение (школьный каталог, V179). Назначает их
 * администрация, учитель видит, по какому учебнику занимаются его классы, и открывает файл.
 *
 * Список всегда просится с `includeEnded=true`: экран показывает период целиком — и то, что
 * действует, и то, что начнётся или уже закончилось.
 */
export const textbookBindingsApi = {
  /** Годы → периоды → свои пары «класс + предмет» одним ответом — источник фильтров. */
  options(signal?: AbortSignal): Promise<BindingOptions> {
    return request<BindingOptions>('/teacher/textbook-bindings/options', { signal });
  },

  list(filters: BindingFilters, signal?: AbortSignal): Promise<TextbookBinding[]> {
    return request<TextbookBinding[]>(`/teacher/textbook-bindings?${bindingParams(filters)}`, { signal });
  },

  /** Файл учебника через назначение: учебник каталога в личной библиотеке не лежит. */
  content(bindingId: number, signal?: AbortSignal): Promise<Blob> {
    return requestBlob(`/teacher/textbook-bindings/${bindingId}/content`, signal);
  },

  /**
   * Учебник класса — к домашнему заданию. Повтор не создаёт вторую строку: сервер отвечает 200
   * с уже добавленным материалом. Предмет учебника обязан совпадать с предметом задания.
   */
  attachToHomework(homeworkId: number, bindingId: number): Promise<Schema<'HomeworkMaterialView'>> {
    return request<Schema<'HomeworkMaterialView'>>(
      `/homework/${homeworkId}/materials/textbook-bindings/${bindingId}`, { method: 'POST' });
  },
};

/**
 * Школьный каталог учебников (V179). Администрация загружает учебник один раз и
 * назначает его классам — у параллели больше нет пяти копий одного файла от разных учителей.
 */
export const schoolTextbooksApi = {
  list(filters: CatalogFilters, signal?: AbortSignal): Promise<TextbookPage> {
    const params = new URLSearchParams({ page: String(filters.page), size: String(filters.size) });
    if (filters.query?.trim()) params.set('query', filters.query.trim());
    if (filters.subjectId != null) params.set('subjectId', String(filters.subjectId));
    if (filters.status) params.set('status', filters.status);
    return request<TextbookPage>(`/admin/textbook-catalog?${params}`, { signal });
  },

  card(textbookId: number, signal?: AbortSignal): Promise<TextbookCard> {
    return request<TextbookCard>(`/admin/textbook-catalog/${textbookId}`, { signal });
  },

  /** Дубль ищется по всему каталогу, кто бы ни загрузил первую копию. */
  upload(input: { file: File; title: string; subjectId: number; allowDuplicate?: boolean }): Promise<Textbook> {
    const formData = new FormData();
    formData.append('file', input.file);
    formData.append('title', input.title);
    formData.append('subjectId', String(input.subjectId));
    if (input.allowDuplicate) formData.append('allowDuplicate', 'true');
    return requestMultipart<Textbook>('/admin/textbook-catalog', formData);
  },

  duplicateCheck(sha256: string): Promise<DuplicateCheck> {
    return request<DuplicateCheck>('/admin/textbook-catalog/duplicate-check', { method: 'POST', body: { sha256 } });
  },

  rename(textbookId: number, title: string): Promise<Textbook> {
    return request<Textbook>(`/admin/textbook-catalog/${textbookId}`, { method: 'PATCH', body: { title } });
  },

  /** Архив гасит действующие назначения у всех классов сегодняшним днём. */
  archive(textbookId: number): Promise<Textbook> {
    return request<Textbook>(`/admin/textbook-catalog/${textbookId}/archival`, { method: 'POST' });
  },

  restore(textbookId: number): Promise<Textbook> {
    return request<Textbook>(`/admin/textbook-catalog/${textbookId}/archival`, { method: 'DELETE' });
  },

  /** Удаляется только ни разу не назначенный учебник: у назначенного есть история. */
  remove(textbookId: number): Promise<void> {
    return request<void>(`/admin/textbook-catalog/${textbookId}`, { method: 'DELETE' });
  },

  content(textbookId: number, signal?: AbortSignal): Promise<Blob> {
    return requestBlob(`/admin/textbook-catalog/${textbookId}/content`, signal);
  },
};

/** Назначения учебников каталога классам — единственное место, где они создаются и меняются. */
export const schoolTextbookBindingsApi = {
  /** Годы → периоды → все классы года с подгруппами. */
  options(signal?: AbortSignal): Promise<SchoolBindingOptions> {
    return request<SchoolBindingOptions>('/admin/textbook-bindings/options', { signal });
  },

  list(filters: BindingFilters, signal?: AbortSignal): Promise<TextbookBinding[]> {
    return request<TextbookBinding[]>(`/admin/textbook-bindings?${bindingParams(filters)}`, { signal });
  },

  /** Сетка «периоды × классы» одним запросом. Уже покрытая клетка — не ошибка, а `skipped`. */
  create(body: CreateBindingsRequest): Promise<BindingBatch> {
    return request<BindingBatch>('/admin/textbook-bindings', { method: 'POST', body });
  },

  /** «Завершить использование» с сегодняшнего дня включительно: идущий сейчас урок учебник не теряет. */
  terminate(bindingId: number): Promise<TextbookBinding> {
    return request<TextbookBinding>(`/admin/textbook-bindings/${bindingId}/termination`, { method: 'POST', body: {} });
  },

  /** Удаляется только не начавшееся назначение — у него ещё нет истории. */
  remove(bindingId: number): Promise<void> {
    return request<void>(`/admin/textbook-bindings/${bindingId}`, { method: 'DELETE' });
  },
};

function bindingParams(filters: BindingFilters): URLSearchParams {
  const params = new URLSearchParams({ academicYearId: String(filters.academicYearId), includeEnded: 'true' });
  if (filters.academicPeriodId != null) params.set('academicPeriodId', String(filters.academicPeriodId));
  if (filters.subjectId != null) params.set('subjectId', String(filters.subjectId));
  if (filters.classId != null) params.set('classId', String(filters.classId));
  return params;
}

/**
 * Учебники урока (контракт §6). Один ответ на весь блок: выбор учителя, всё назначенное
 * классу на дату урока и право выбирать. Кто что может, решает сервер (`canSelect`).
 */
export const lessonTextbooksApi = {
  get(lessonId: number, signal?: AbortSignal): Promise<LessonTextbooks> {
    return request<LessonTextbooks>(`/lessons/${lessonId}/textbooks`, { signal });
  },

  /** Выбор принимает `bindingId`, а не учебник: учебник действует у класса через назначение. */
  select(lessonId: number, body: SelectLessonTextbookRequest): Promise<LessonTextbooks> {
    return request<LessonTextbooks>(`/lessons/${lessonId}/textbook`, { method: 'PUT', body });
  },

  clear(lessonId: number): Promise<LessonTextbooks> {
    return request<LessonTextbooks>(`/lessons/${lessonId}/textbook`, { method: 'DELETE' });
  },

  /** Файл через урок — второе основание доступа, для всех, кто видит карточку. */
  content(lessonId: number, textbookId: number, signal?: AbortSignal): Promise<Blob> {
    return requestBlob(`/lessons/${lessonId}/textbooks/${textbookId}/content`, signal);
  },
};
