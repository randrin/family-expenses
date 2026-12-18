"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CategoryView } from "@/api/categories";
import type { CategoryLayoutView } from "@/api/category-layouts";
import type { MemberView } from "@/api/members";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useReplaceCategoryLayouts } from "@/hooks/use-category-layouts";
import { useTranslator } from "@/i18n/provider";

const selectClassName = "h-9 rounded-md border border-input bg-background px-2";

export function GridLayoutDialog({
  open,
  onOpenChange,
  categories,
  members,
  layouts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryView[];
  members: MemberView[];
  layouts: CategoryLayoutView[];
}) {
  const t = useTranslator();
  const replace = useReplaceCategoryLayouts();
  const [categoryId, setCategoryId] = useState("");
  const [childId, setChildId] = useState("");
  const [assigned, setAssigned] = useState<Map<string, string[]>>(() => membersByCategory(layouts));
  const income = categories.filter((category) => !category.parentId && category.direction === "in");
  const outflow = categories.filter((category) => !category.parentId && category.direction === "out");
  const children = categories.filter((category) => category.parentId === categoryId);
  const memberLabels = useMemo(() => new Map(members.map((member) => [member.userId, personName(member)])), [members]);
  const memberOptions = useMemo(() => members.map((member) => member.userId), [members]);
  const chosen = useMemo(() => {
    const ids = new Set(memberOptions);
    return (assigned.get(childId) ?? []).filter((id) => ids.has(id));
  }, [assigned, childId, memberOptions]);
  const canSave = categoryId !== "" && childId !== "" && chosen.length > 0;
  const opened = useRef(false);
  const membersAnchor = useComboboxAnchor();

  function resetForm() {
    setAssigned(membersByCategory(layouts));
    setCategoryId("");
    setChildId("");
  }

  useEffect(() => {
    if (!open) {
      opened.current = false;
      return;
    }
    if (opened.current) return;
    opened.current = true;
    setAssigned(membersByCategory(layouts));
    setCategoryId("");
    setChildId("");
  }, [open, layouts]);

  function openDialog(next: boolean) {
    if (!next) resetForm();
    onOpenChange(next);
  }

  function cancel() {
    resetForm();
    onOpenChange(false);
  }

  function chooseCategory(nextCategoryId: string) {
    setCategoryId(nextCategoryId);
    setChildId("");
  }

  function chooseMembers(memberIds: string[]) {
    if (!childId) return;
    setAssigned((current) => {
      const next = new Map(current);
      next.set(childId, memberIds);
      return next;
    });
  }

  function save() {
    if (!canSave) return;
    const childrenIds = new Set(categories.filter((category) => category.parentId).map((category) => category.id));
    const next = [...assigned.entries()].flatMap(([id, memberIds]) =>
      childrenIds.has(id) ? memberIds.map((memberUserId) => ({ categoryId: id, memberUserId })) : [],
    );
    replace.mutate(next, {
      onSuccess: () => {
        resetForm();
        onOpenChange(false);
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={openDialog}>
      <DialogContent
        className="gap-0 p-0 sm:max-w-md"
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="border-b px-6 py-5 pr-12">
          <DialogTitle>{t("grid.configureTitle")}</DialogTitle>
          <DialogDescription>{t("grid.configureHint")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-6 py-5">
          {income.length + outflow.length === 0 ? <p className="text-sm text-muted-foreground">{t("grid.configureEmpty")}</p> : null}
          <label className="flex flex-col gap-1 text-sm">
            {t("grid.chooseCategory")}
            <select required className={selectClassName} value={categoryId} onChange={(event) => chooseCategory(event.target.value)}>
              <option value="">{t("grid.chooseCategory")}</option>
              {income.length > 0 ? <CategoryOptions label={t("grid.income")} categories={income} /> : null}
              {outflow.length > 0 ? <CategoryOptions label={t("grid.outflow")} categories={outflow} /> : null}
            </select>
          </label>
          {categoryId ? (
            children.length > 0 ? (
              <label className="flex flex-col gap-1 text-sm">
                {t("grid.chooseSubcategory")}
                <select required className={selectClassName} value={childId} onChange={(event) => setChildId(event.target.value)}>
                  <option value="">{t("grid.chooseSubcategory")}</option>
                  {children.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm text-muted-foreground">{t("grid.noSubcategory")}</p>
            )
          ) : null}
          {childId ? (
            <div className="flex flex-col gap-1 text-sm">
              <span>{t("grid.chooseMembers")}</span>
              <span className="text-muted-foreground">{t("grid.membersHint")}</span>
              <Combobox
                items={memberOptions}
                multiple
                value={chosen}
                onValueChange={chooseMembers}
                itemToStringLabel={(id) => memberLabels.get(id) ?? id}
              >
                <ComboboxChips ref={membersAnchor}>
                  <ComboboxValue>
                    {(ids: string[]) => (
                      <>
                        {ids.map((id) => (
                          <ComboboxChip key={id}>{memberLabels.get(id)}</ComboboxChip>
                        ))}
                        <ComboboxChipsInput placeholder={t("grid.chooseMembers")} />
                      </>
                    )}
                  </ComboboxValue>
                </ComboboxChips>
                <ComboboxContent anchor={membersAnchor}>
                  <ComboboxEmpty>{t("grid.noMember")}</ComboboxEmpty>
                  <ComboboxList>
                    {(id: string) => (
                      <ComboboxItem key={id} value={id}>
                        {memberLabels.get(id)}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={cancel}>
              {t("categories.cancel")}
            </Button>
            <Button type="button" onClick={save} disabled={!canSave || replace.isPending}>
              {replace.isPending ? t("family.saving") : t("family.save")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CategoryOptions({ label, categories }: { label: string; categories: CategoryView[] }) {
  return (
    <optgroup label={label}>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </optgroup>
  );
}

function membersByCategory(layouts: CategoryLayoutView[]) {
  const assigned = new Map<string, string[]>();
  for (const layout of layouts) {
    const memberIds = assigned.get(layout.categoryId) ?? [];
    memberIds.push(layout.memberUserId);
    assigned.set(layout.categoryId, memberIds);
  }
  return assigned;
}

function personName(member: Pick<MemberView, "firstName" | "lastName" | "displayName">) {
  const named = [member.lastName, member.firstName].map((part) => part.trim()).filter(Boolean).join(" ");
  return named || member.displayName;
}
