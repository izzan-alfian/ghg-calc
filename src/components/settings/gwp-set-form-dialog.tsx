"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { saveGwpSetAction } from "@/lib/actions/gwp-sets";
import { DEFAULT_GWP_SET_ID } from "@/lib/constants/gwp";

function defaultBaseSetId(baseSets?: GwpSetSummary[]): string {
  if (!baseSets?.length) return "";
  return baseSets.some((set) => set.id === DEFAULT_GWP_SET_ID)
    ? DEFAULT_GWP_SET_ID
    : baseSets[0].id;
}

export type GwpSetSummary = {
  id: string;
  name: string;
  values: Record<string, number>;
};

export function GwpSetFormDialog({
  triggerLabel,
  triggerVariant = "default",
  triggerSize = "default",
  gases,
  baseSets,
  existingSet,
}: {
  triggerLabel: string;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerSize?: "default" | "sm" | "xs";
  gases: { code: string; name: string }[];
  baseSets?: GwpSetSummary[];
  existingSet?: GwpSetSummary;
}) {
  const [open, setOpen] = useState(false);
  const [baseSetId, setBaseSetId] = useState(() => defaultBaseSetId(baseSets));
  const [state, action, pending] = useActionState(saveGwpSetAction, undefined);

  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state?.success) setOpen(false);
  }

  const isEdit = Boolean(existingSet);
  const formId = `gwp-set-form-${existingSet?.id ?? "new"}`;
  const baseValues = isEdit
    ? existingSet!.values
    : baseSets?.find((set) => set.id === baseSetId)?.values ?? {};

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setBaseSetId(defaultBaseSetId(baseSets));
      }}
    >
      <DialogTrigger render={<Button variant={triggerVariant} size={triggerSize} />}>
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit GWP set" : "Create custom GWP set"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Adjust the GWP-100 value for each gas in this custom set."
              : "Start from an existing set, then adjust any GWP-100 values you want to change."}
          </DialogDescription>
        </DialogHeader>

        <form action={action} id={formId}>
          {existingSet && <input type="hidden" name="setId" value={existingSet.id} />}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${formId}-name`}>Name</FieldLabel>
              <Input
                id={`${formId}-name`}
                name="name"
                defaultValue={existingSet?.name}
                placeholder="My custom GWP set"
                required
              />
            </Field>

            {!isEdit && baseSets && baseSets.length > 0 && (
              <Field>
                <FieldLabel htmlFor={`${formId}-base`}>Start from</FieldLabel>
                <input type="hidden" name="baseSetId" value={baseSetId} />
                <Select
                  items={baseSets.map((set) => ({ value: set.id, label: set.name }))}
                  value={baseSetId}
                  onValueChange={(value) => {
                    if (typeof value === "string") setBaseSetId(value);
                  }}
                >
                  <SelectTrigger id={`${formId}-base`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {baseSets.map((set) => (
                      <SelectItem key={set.id} value={set.id}>
                        {set.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <div key={isEdit ? "edit" : baseSetId} className="grid grid-cols-2 gap-2">
              {gases.map((gas) => (
                <Field key={gas.code}>
                  <FieldLabel htmlFor={`${formId}-${gas.code}`}>{gas.code}</FieldLabel>
                  <Input
                    id={`${formId}-${gas.code}`}
                    name={`gwp_${gas.code}`}
                    type="number"
                    step="any"
                    min={0}
                    defaultValue={baseValues[gas.code] ?? 0}
                    required
                  />
                </Field>
              ))}
            </div>
          </FieldGroup>
          {state?.error && <FieldError>{state.error}</FieldError>}
        </form>

        <DialogFooter>
          <Button type="submit" form={formId} disabled={pending}>
            {pending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
