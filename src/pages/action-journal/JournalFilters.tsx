import { useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  JournalApi,
  JournalCatalog,
  JournalFilter,
  JournalOption,
  JournalQuery,
  JournalSaved,
  JournalState,
} from "@/lib/actionJournalApi";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { ErrorBlock, LoadingBlock } from "@/components/ui/StateBlock";
import { GROUPS, MODULE_LABELS, PERIODS } from "./journalModel";

const REFERENCE_KEYS: Record<string, keyof JournalFilter> = {
  ACADEMIC_YEAR_ID: "academicYearId",
  CLASS_ID: "classId",
  SUBGROUP_ID: "subgroupId",
  SUBJECT_ID: "subjectId",
  STUDENT_PROFILE_ID: "studentProfileId",
  ACTOR_ID: "actorId",
  LESSON_ID: "lessonId",
  HOMEWORK_ID: "homeworkId",
  EVENT_TYPE: "eventType",
  OBJECT_TYPE: "objectType",
  OBJECT_ID: "objectId",
};
function optionKey(option: JournalOption) {
  return JSON.stringify([
    option.value,
    option.actorKind ?? option.namespace ?? option.objectType ?? "",
  ]);
}
export function ValueFilter({
  field,
  api,
  owner,
  state,
  value,
  namespace,
  label,
  onChange,
}: {
  field: string;
  api: JournalApi;
  owner: string;
  state: JournalState;
  value?: string | number;
  namespace?: string;
  label: string;
  onChange: (option?: JournalOption) => void;
}) {
  const filter = { ...state.filter };
  const key = REFERENCE_KEYS[field];
  if (key) delete filter[key];
  if (field === "OBJECT_TYPE") delete filter.objectId;
  const extra = { ...state.extra };
  if (field === "ATTEMPT_ID") {
    delete extra.attemptId;
    delete extra.attemptNamespace;
  }
  const query: JournalQuery = {
    ...filter,
    ...extra,
    provenance: state.provenance,
    view: state.view,
    size: 100,
  };
  const options = useInfiniteQuery({
    queryKey: ["action-journal", owner, "options", field, query],
    queryFn: ({ signal, pageParam }) =>
      api.options(field, { ...query, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => (p.hasMore ? p.nextCursor : undefined),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const items = options.isError
    ? []
    : (options.data?.pages.flatMap((p) => p.items ?? []) ?? []).sort((a, b) =>
        (a.label ?? "").localeCompare(b.label ?? "", "ru"),
      );
  const selected = items.find(
    (o) =>
      o.value === String(value) &&
      (!namespace ||
        (o.actorKind ?? o.namespace ?? o.objectType) === namespace),
  );
  const selectedKey = selected
    ? optionKey(selected)
    : value != null
      ? "unavailable"
      : "";
  return (
    <Field
      label={label}
      hint={
        options.isError
          ? "Не удалось загрузить имена. Повторите загрузку."
          : undefined
      }
    >
      <Select
        value={selectedKey}
        disabled={options.isPending || options.isError}
        onChange={(e) =>
          onChange(items.find((o) => optionKey(o) === e.target.value))
        }
      >
        <option value="">Все доступные</option>
        {value != null && !selected && (
          <option value="unavailable">Выбранное значение недоступно</option>
        )}
        {items.map((o) => (
          <option key={optionKey(o)} value={optionKey(o)}>
            {o.label}
            {o.actorKind === "APPLICANT"
              ? " · Поступающий"
              : o.actorKind === "USER"
                ? " · Пользователь"
                : o.namespace === "homework"
                  ? " · ДЗ"
                  : o.namespace === "admissions"
                    ? " · Вступительный тест"
                    : ""}
          </option>
        ))}
      </Select>
      {options.hasNextPage && (
        <Button
          variant="link"
          size="text"
          className="mt-2"
          loading={options.isFetchingNextPage}
          onClick={() => void options.fetchNextPage()}
        >
          Показать ещё варианты: {label.toLowerCase()}
        </Button>
      )}
      {options.isError && (
        <Button
          variant="link"
          size="text"
          className="mt-2"
          onClick={() => void options.refetch()}
        >
          Повторить загрузку
        </Button>
      )}
    </Field>
  );
}
export function AdvancedFilters({
  state,
  api,
  owner,
  catalog,
  onApply,
  onClose,
}: {
  state: JournalState;
  api: JournalApi;
  owner: string;
  catalog: JournalCatalog[];
  onApply: (state: JournalState) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(state);
  const setFilter = (
    key: keyof JournalFilter,
    value: string | number | undefined,
  ) =>
    setDraft((s) => ({
      ...s,
      filter: {
        ...s.filter,
        [key]: value,
        ...(["academicYearId", "classId", "subjectId"].includes(key)
          ? {
              studentProfileId: undefined,
              lessonId: undefined,
              homeworkId: undefined,
              subgroupId: undefined,
            }
          : {}),
        ...(key === "academicYearId"
          ? { classId: undefined, subjectId: undefined }
          : {}),
        ...(key === "objectType" ? { objectId: undefined } : {}),
      },
    }));
  const setExtra = (key: string, value: unknown) =>
    setDraft((s) => ({ ...s, extra: { ...s.extra, [key]: value } }));
  const modules = [
    ...new Set(catalog.map((c) => c.module).filter((m): m is string => !!m)),
  ].sort();
  return (
    <Modal
      open
      onClose={onClose}
      title="Ещё фильтры"
      subtitle="Имена и названия только из доступных вам событий"
      size="lg"
      scrollable
      footer={
        <div className="flex justify-between gap-3">
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="navy" onClick={() => onApply(draft)}>
            Применить
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["ACADEMIC_YEAR_ID", "academicYearId", "Учебный год"],
            ["CLASS_ID", "classId", "Класс"],
            ["SUBGROUP_ID", "subgroupId", "Подгруппа"],
            ["SUBJECT_ID", "subjectId", "Предмет"],
            ["STUDENT_PROFILE_ID", "studentProfileId", "Ученик"],
            ["LESSON_ID", "lessonId", "Урок"],
            ["HOMEWORK_ID", "homeworkId", "Домашнее задание"],
          ] as const
        ).map(([field, key, label]) => (
          <ValueFilter
            key={key}
            field={field}
            api={api}
            owner={owner}
            state={draft}
            label={label}
            value={draft.filter?.[key]}
            onChange={(o) =>
              setFilter(key, o?.value ? Number(o.value) : undefined)
            }
          />
        ))}
        <ValueFilter
          field="ACTOR_ID"
          api={api}
          owner={owner}
          state={draft}
          label="Инициатор"
          value={draft.filter?.actorId}
          namespace={draft.filter?.actorKind}
          onChange={(o) =>
            setDraft((s) => ({
              ...s,
              filter: {
                ...s.filter,
                actorId: o?.value ? Number(o.value) : undefined,
                actorKind: o?.actorKind ?? s.filter?.actorKind,
              },
            }))
          }
        />
        <Field label="Роль инициатора">
          <Select
            value={draft.extra?.actorRole ?? ""}
            onChange={(e) => setExtra("actorRole", e.target.value || undefined)}
          >
            <option value="">Все роли</option>
            {[
              ["ADMIN", "Администратор"],
              ["SUPER_ADMIN", "Суперадминистратор"],
              ["TEACHER", "Учитель"],
              ["STUDENT", "Ученик"],
              ["PARENT", "Родитель"],
              ["APPLICANT", "Поступающий"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Тип инициатора">
          <Select
            value={draft.filter?.actorKind ?? ""}
            onChange={(e) =>
              setDraft((s) => ({
                ...s,
                filter: {
                  ...s.filter,
                  actorKind: e.target.value || undefined,
                  actorId: undefined,
                },
              }))
            }
          >
            <option value="">Все инициаторы</option>
            <option value="USER">Пользователь</option>
            <option value="SYSTEM">Система / AI</option>
            <option value="APPLICANT">Поступающий</option>
            <option value="UNKNOWN">Неизвестен</option>
          </Select>
        </Field>
        <ValueFilter
          field="EVENT_TYPE"
          api={api}
          owner={owner}
          state={draft}
          label="Действие"
          value={draft.filter?.eventType}
          onChange={(o) => setFilter("eventType", o?.value)}
        />
        <ValueFilter
          field="OBJECT_TYPE"
          api={api}
          owner={owner}
          state={draft}
          label="Тип объекта"
          value={draft.filter?.objectType}
          onChange={(o) => setFilter("objectType", o?.value)}
        />
        <ValueFilter
          field="OBJECT_ID"
          api={api}
          owner={owner}
          state={draft}
          label="Объект"
          value={draft.filter?.objectId}
          namespace={draft.filter?.objectType}
          onChange={(o) =>
            setDraft((s) => ({
              ...s,
              filter: {
                ...s.filter,
                objectId: o?.value,
                objectType: o?.objectType ?? s.filter?.objectType,
              },
            }))
          }
        />
        <ValueFilter
          field="ATTEMPT_ID"
          api={api}
          owner={owner}
          state={draft}
          label="Тест и попытка"
          value={draft.extra?.attemptId}
          namespace={draft.extra?.attemptNamespace}
          onChange={(o) =>
            setDraft((s) => ({
              ...s,
              extra: {
                ...s.extra,
                attemptId: o?.value ? Number(o.value) : undefined,
                attemptNamespace: o?.namespace,
              },
            }))
          }
        />
        <Field label="Источник">
          <Select
            value={draft.extra?.channel ?? ""}
            onChange={(e) => setExtra("channel", e.target.value || undefined)}
          >
            <option value="">Все источники</option>
            <option value="API">Приложение</option>
            <option value="SYSTEM">Система</option>
            <option value="UNKNOWN">Неизвестный источник</option>
          </Select>
        </Field>
        <Field label="Дата урока" hint="Отдельно от периода события">
          <TextInput
            type="date"
            value={draft.extra?.lessonDate ?? ""}
            onChange={(e) =>
              setExtra("lessonDate", e.target.value || undefined)
            }
          />
        </Field>
        <Field label="Происхождение истории">
          <Select
            value={draft.provenance ?? "OFFICIAL"}
            onChange={(e) =>
              setDraft((s) => ({
                ...s,
                provenance: e.target.value as JournalState["provenance"],
              }))
            }
          >
            <option value="OFFICIAL">Официальная история</option>
            <option value="DEMO">DEMO — демонстрационные события</option>
            <option value="UNKNOWN">Происхождение неизвестно</option>
          </Select>
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="label-base">Модули</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {modules.map((m) => (
              <label key={m} className="flex items-center gap-2 text-13">
                <input
                  type="checkbox"
                  className="size-4 accent-navy-700"
                  checked={draft.extra?.modules?.includes(m) ?? false}
                  onChange={(e) =>
                    setDraft((s) => {
                      const values = e.target.checked
                        ? [...(s.extra?.modules ?? []), m]
                        : s.extra?.modules?.filter((v) => v !== m);
                      return {
                        ...s,
                        filter: { ...s.filter, module: undefined },
                        extra: {
                          ...s.extra,
                          modules: values?.length ? values : undefined,
                        },
                      };
                    })
                  }
                />
                {MODULE_LABELS[m] ?? m}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
export function SavedFilters({
  api,
  owner,
  state,
  onApply,
  onClose,
}: {
  api: JournalApi;
  owner: string;
  state: JournalState;
  onApply: (s: JournalState) => void;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [request, setRequest] = useState<{
    id: string;
    name: string;
    state: JournalState;
  }>();
  const key = ["action-journal", owner, "saved"];
  const list = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.saved(signal),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  const changed = () => {
    void client.invalidateQueries({ queryKey: key });
  };
  const save = useMutation({
    mutationFn: (r: { id: string; name: string; state: JournalState }) =>
      api.save(r.id, { version: 0, name: r.name, state: r.state }),
    onSuccess: () => {
      setName("");
      setRequest(undefined);
      changed();
    },
    onError: changed,
  });
  const remove = useMutation({
    mutationFn: (s: JournalSaved) => api.remove(s.id!, s.version!),
    onSuccess: changed,
    onError: changed,
  });
  const error = save.error ?? remove.error;
  return (
    <Modal
      open
      title="Мои фильтры"
      subtitle="Личные наборы доступны только вам"
      onClose={onClose}
      size="md"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Закрыть
        </Button>
      }
    >
      <form
        className="mb-5 flex items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const next =
            request?.name === name.trim() &&
            JSON.stringify(request.state) === JSON.stringify(state)
              ? request
              : { id: crypto.randomUUID(), name: name.trim(), state };
          setRequest(next);
          save.mutate(next);
        }}
      >
        <Field label="Название набора" className="flex-1">
          <TextInput
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, оценки моего класса"
          />
        </Field>
        <Button
          variant="navy"
          type="submit"
          loading={save.isPending}
          disabled={!name.trim() || (list.data?.length ?? 0) >= 50}
        >
          Сохранить
        </Button>
      </form>
      {error && (
        <p role="alert" className="mb-4 text-13 text-red-600">
          {error instanceof ApiError && error.status === 409
            ? "Список изменился или такое название уже существует. Обновите набор и повторите."
            : "Не удалось сохранить изменение. Можно повторить."}
        </p>
      )}
      {list.isPending ? (
        <LoadingBlock />
      ) : list.isError ? (
        <ErrorBlock
          message="Не удалось загрузить наборы"
          onRetry={() => void list.refetch()}
        />
      ) : list.data.length ? (
        <ul className="divide-y divide-line">
          {list.data.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-sm font-medium text-ink">{s.name}</p>
                <p className="mt-1 text-xs text-muted">
                  {PERIODS.find(([v]) => v === s.state?.period)?.[1] ??
                    "Период не выбран"}{" "}
                  · {GROUPS.find(([v]) => v === (s.state?.groupBy ?? ""))?.[1]}
                </p>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="link"
                  size="text"
                  onClick={() => s.state && onApply(s.state)}
                >
                  Применить
                </Button>
                <Button
                  variant="danger-ghost"
                  size="text"
                  loading={remove.isPending && remove.variables?.id === s.id}
                  onClick={() => remove.mutate(s)}
                >
                  Удалить
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted">
          Сохранённых фильтров пока нет
        </p>
      )}
    </Modal>
  );
}
