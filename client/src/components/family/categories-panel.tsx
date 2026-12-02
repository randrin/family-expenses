"use client";

import { ChevronDown, ChevronRight, FolderPlus, LayoutGrid, List, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { CategoryView } from "@/api/categories";
import { toCategoryPayload } from "@/api/categories";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useCurrentFamily } from "@/hooks/use-family";
import { useCategories, useCreateCategory, useDeleteCategory, useUpdateCategory } from "@/hooks/use-categories";
import { useLocale, useTranslator } from "@/i18n/provider";
import { zodFieldErrors } from "@/lib/form-errors";
import { categorySchema, subcategorySchema } from "@/schemas/category.schema";
import { useUiStore } from "@/stores/ui.store";

const directionKey = { in: "categories.in", out: "categories.out" } as const;

export function CategoriesPanel() {
  const family = useCurrentFamily();
  const categories = useCategories();
  const t = useTranslator();
  const viewMode = useUiStore((state) => state.categoryView);
  const setViewMode = useUiStore((state) => state.setCategoryView);
  const [editing, setEditing] = useState<CategoryView | null>(null);
  const [parent, setParent] = useState<CategoryView | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  function openCreate() {
    setEditing(null);
    setParent(null);
    setFormOpen(true);
  }

  function openEdit(category: CategoryView) {
    setEditing(category);
    setParent(null);
    setFormOpen(true);
  }

  function openChild(category: CategoryView) {
    setEditing(null);
    setParent(category);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setParent(null);
  }

  if (family.isPending || categories.isPending) {
    return <p className="text-sm text-muted-foreground">{t("family.loading")}</p>;
  }
  if (family.isError || !family.data || categories.isError || !categories.data) {
    return <p className="text-sm text-destructive">{t("categories.loadError")}</p>;
  }

  const owner = family.data.role === "owner";
  const grouped = groupCategories(categories.data);
  const lockedParent = parent ?? (editing?.parentId ? grouped.byId.get(editing.parentId) ?? null : null);
  const childForm = Boolean(parent) || Boolean(editing?.parentId);
  const dialogTitle = parent
    ? t("categories.newChild")
    : editing?.parentId
      ? t("categories.editChild")
      : editing
        ? t("categories.editTitle")
        : t("categories.newTitle");

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t("categories.title")}</h1>
          <Link href="/family" className="text-sm underline">
            {t("members.back")}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {owner ? (
            <Button type="button" onClick={openCreate}>
              <Plus />
              {t("categories.newTitle")}
            </Button>
          ) : null}
          <div className="flex items-center gap-1 rounded-md border p-1">
            <Button
              type="button"
              variant={viewMode === "table" ? "default" : "ghost"}
              size="sm"
              className="h-7"
              aria-label={t("categories.viewTable")}
              aria-pressed={viewMode === "table"}
              onClick={() => setViewMode("table")}
            >
              <List />
            </Button>
            <Button
              type="button"
              variant={viewMode === "grid" ? "default" : "ghost"}
              size="sm"
              className="h-7"
              aria-label={t("categories.viewGrid")}
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid />
            </Button>
          </div>
        </div>
      </div>

      {categories.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("categories.empty")}</p>
      ) : viewMode === "table" ? (
        <CategoryTable
          roots={grouped.roots}
          childrenByParent={grouped.childrenByParent}
          owner={owner}
          onEdit={openEdit}
          onAddChild={openChild}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {grouped.roots.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              subcategories={grouped.childrenByParent.get(category.id) ?? []}
              owner={owner}
              onEdit={() => openEdit(category)}
              onEditChild={openEdit}
              onAddChild={() => openChild(category)}
            />
          ))}
        </div>
      )}

      {owner ? (
        <Dialog open={formOpen} onOpenChange={(open) => (open ? setFormOpen(true) : closeForm())}>
          <DialogContent className="gap-0 p-0 sm:max-w-md">
            <DialogHeader className="border-b px-6 py-5 pr-12">
              <DialogTitle>{dialogTitle}</DialogTitle>
              <DialogDescription>
                {childForm ? t("categories.childHint", { name: lockedParent?.name ?? "" }) : t("categories.formHint")}
              </DialogDescription>
            </DialogHeader>
            <CategoryForm
              key={`${editing?.id ?? "new"}-${parent?.id ?? "root"}`}
              editing={editing}
              parent={lockedParent}
              child={childForm}
              onDone={closeForm}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

function groupCategories(categories: CategoryView[]) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const childrenByParent = new Map<string, CategoryView[]>();
  const roots: CategoryView[] = [];
  for (const category of categories) {
    if (!category.parentId || !byId.has(category.parentId)) {
      roots.push(category);
      continue;
    }
    const children = childrenByParent.get(category.parentId) ?? [];
    children.push(category);
    childrenByParent.set(category.parentId, children);
  }
  return { roots, childrenByParent, byId };
}

function categoryMeta(category: CategoryView, t: (key: string) => string) {
  return { direction: t(directionKey[category.direction]) };
}

function formatStamp(value: string, locale: string) {
  const numberLocale = locale === "en" ? "en-GB" : "fr-FR";
  return new Intl.DateTimeFormat(numberLocale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function CategoryTable({
  roots,
  childrenByParent,
  owner,
  onEdit,
  onAddChild,
}: {
  roots: CategoryView[];
  childrenByParent: Map<string, CategoryView[]>;
  owner: boolean;
  onEdit: (category: CategoryView) => void;
  onAddChild: (category: CategoryView) => void;
}) {
  const t = useTranslator();
  const { locale } = useLocale();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  function toggle(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.color")}</th>
            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.name")}</th>
            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.direction")}</th>
            <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{t("categories.createdBy")}</th>
            <th className="hidden h-12 px-4 text-left align-middle font-medium text-muted-foreground md:table-cell">{t("categories.dates")}</th>
            {owner ? (
              <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">{t("categories.actions")}</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {roots.map((category) => {
            const children = childrenByParent.get(category.id) ?? [];
            const open = !collapsed.has(category.id);
            return (
              <CategoryRows
                key={category.id}
                category={category}
                subcategories={children}
                open={open}
                owner={owner}
                locale={locale}
                onToggle={() => toggle(category.id)}
                onEdit={onEdit}
                onAddChild={onAddChild}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CategoryRows({
  category,
  subcategories,
  open,
  owner,
  locale,
  onToggle,
  onEdit,
  onAddChild,
}: {
  category: CategoryView;
  subcategories: CategoryView[];
  open: boolean;
  owner: boolean;
  locale: string;
  onToggle: () => void;
  onEdit: (category: CategoryView) => void;
  onAddChild: (category: CategoryView) => void;
}) {
  const t = useTranslator();
  const visible = open ? [category, ...subcategories] : [category];

  return visible.map((row) => {
    const nested = row.id !== category.id;
    return (
      <tr key={row.id} className="border-b transition-colors last:border-b-0 hover:bg-muted/50">
        <td className="p-4 align-middle">
          {nested ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <span className="flex items-center gap-2">
              <span className="size-4 shrink-0 rounded-full border" style={{ backgroundColor: row.color }} />
              <span className="hidden font-mono text-muted-foreground md:inline">{row.color}</span>
            </span>
          )}
        </td>
        <td className={`p-4 align-middle font-medium ${nested ? "pl-12" : ""}`}>
          {nested ? (
            row.name
          ) : (
            <span className="flex items-center gap-1">
              {subcategories.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-expanded={open}
                  aria-label={t(open ? "categories.collapse" : "categories.expand")}
                  onClick={onToggle}
                >
                  {open ? <ChevronDown /> : <ChevronRight />}
                </Button>
              ) : (
                <span className="size-7" />
              )}
              <span>{row.name}</span>
              {subcategories.length > 0 ? <span className="text-xs font-normal text-muted-foreground">{subcategories.length}</span> : null}
            </span>
          )}
        </td>
        <td className="p-4 align-middle">{t(directionKey[row.direction])}</td>
        <td className="p-4 align-middle text-muted-foreground">{row.createdByName ?? "—"}</td>
        <td className="hidden p-4 align-middle text-muted-foreground md:table-cell">
          <span className="flex flex-col gap-1">
            <span>
              {t("categories.createdAt")} {formatStamp(row.createdAt, locale)}
            </span>
            <span>
              {t("categories.updatedAt")} {formatStamp(row.updatedAt, locale)}
            </span>
          </span>
        </td>
        {owner ? (
          <td className="p-4 align-middle">
            <CategoryActions
              category={row}
              onEdit={() => onEdit(row)}
              onAddChild={nested ? undefined : () => onAddChild(row)}
            />
          </td>
        ) : null}
      </tr>
    );
  });
}

function CategoryCard({
  category,
  subcategories,
  owner,
  onEdit,
  onEditChild,
  onAddChild,
}: {
  category: CategoryView;
  subcategories: CategoryView[];
  owner: boolean;
  onEdit: () => void;
  onEditChild: (category: CategoryView) => void;
  onAddChild: () => void;
}) {
  const t = useTranslator();
  const { locale } = useLocale();
  const meta = categoryMeta(category, t);
  const [open, setOpen] = useState(true);

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl border bg-card text-card-foreground">
      <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: category.color }} />
      <div className="flex items-center gap-2 px-5 pt-5 pb-4">
        <span className="size-4 shrink-0 rounded-full border" style={{ backgroundColor: category.color }} />
        <h2 className="truncate text-base font-semibold">{category.name}</h2>
      </div>
      <p className="px-5 pb-1 text-sm text-muted-foreground">{meta.direction}</p>
      <p className="px-5 pb-4 text-sm text-muted-foreground">
        {category.createdByName ?? "—"}
        {" · "}
        {formatStamp(category.createdAt, locale)}
      </p>
      {subcategories.length > 0 ? (
        <div className="mx-5 mb-4 border-t pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2"
            aria-expanded={open}
            aria-label={t(open ? "categories.collapse" : "categories.expand")}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <ChevronDown /> : <ChevronRight />}
            {subcategories.length}
          </Button>
          {open ? (
            <ul className="mt-2 flex flex-col gap-2">
              {subcategories.map((child) => (
                <li key={child.id} className="flex items-center justify-between gap-2 pl-2">
                  <span className="truncate text-sm">{child.name}</span>
                  {owner ? <CategoryActions category={child} onEdit={() => onEditChild(child)} /> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-3 border-t bg-muted/40 px-4 py-2.5">
        <p className="truncate font-mono text-xs text-muted-foreground">{category.color}</p>
        {owner ? <CategoryActions category={category} onEdit={onEdit} onAddChild={onAddChild} /> : null}
      </div>
    </article>
  );
}

function CategoryActions({
  category,
  onEdit,
  onAddChild,
}: {
  category: CategoryView;
  onEdit: () => void;
  onAddChild?: () => void;
}) {
  const remove = useDeleteCategory();
  const t = useTranslator();
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
          {t("categories.cancel")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={remove.isPending}
          onClick={() => remove.mutate(category.id)}
        >
          {t("members.confirm")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {onAddChild ? (
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("categories.addChild")} onClick={onAddChild}>
          <FolderPlus />
        </Button>
      ) : null}
      <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("categories.edit")} onClick={onEdit}>
        <Pencil />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 text-destructive hover:text-destructive"
        aria-label={t("categories.delete")}
        disabled={remove.isPending}
        onClick={() => setConfirming(true)}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

function CategoryForm({
  editing,
  parent,
  child,
  onDone,
}: {
  editing: CategoryView | null;
  parent: CategoryView | null;
  child: boolean;
  onDone: () => void;
}) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pending = create.isPending || update.isPending;
  const t = useTranslator();

  function onSubmit(formData: FormData) {
    const name = formData.get("name");
    if (child) {
      const parsed = subcategorySchema.safeParse({ name });
      if (!parsed.success) {
        setErrors(zodFieldErrors(parsed.error));
        return;
      }
      setErrors({});
      if (editing) {
        update.mutate({ id: editing.id, input: parsed.data }, { onSuccess: onDone });
        return;
      }
      if (!parent) return;
      create.mutate({ ...parsed.data, parentId: parent.id }, { onSuccess: onDone });
      return;
    }

    const parsed = categorySchema.safeParse({
      name,
      color: formData.get("color"),
      direction: formData.get("direction"),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    const payload = toCategoryPayload(parsed.data);
    if (editing) {
      update.mutate({ id: editing.id, input: payload }, { onSuccess: onDone });
      return;
    }
    create.mutate(payload, { onSuccess: onDone });
  }

  return (
    <form action={onSubmit} className="flex flex-col gap-3 px-6 py-5">
      <Field label={t("categories.name")} name="name" defaultValue={editing?.name ?? ""} error={errors.name ? t(errors.name) : undefined} required />
      {child ? null : (
        <Field label={t("categories.color")} name="color" type="color" defaultValue={editing?.color ?? "#0f766e"} error={errors.color ? t(errors.color) : undefined} required />
      )}
      {child ? null : (
        <label className="flex flex-col gap-1 text-sm">
          {t("categories.direction")}
          <select
            name="direction"
            defaultValue={editing?.direction ?? "out"}
            className="h-9 rounded-md border border-input bg-background px-3"
          >
            <option value="in">{t("categories.in")}</option>
            <option value="out">{t("categories.out")}</option>
          </select>
          {errors.direction ? <span className="text-destructive">{t(errors.direction)}</span> : null}
        </label>
      )}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          {t("categories.cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? t("family.saving") : editing ? t("family.save") : t("categories.create")}
        </Button>
      </div>
    </form>
  );
}
