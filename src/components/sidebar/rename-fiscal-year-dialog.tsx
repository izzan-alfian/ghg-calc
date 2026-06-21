"use client";

import { useActionState, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { renameFiscalYearAction } from "@/lib/actions/fiscal-years";

export function RenameFiscalYearDialog({
  fiscalYearId,
  currentYear,
  open,
  onOpenChange,
}: {
  fiscalYearId: string;
  currentYear: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, action, pending] = useActionState(renameFiscalYearAction, undefined);

  useEffect(() => {
    if (state?.success) {
      onOpenChange(false);
    }
  }, [state, onOpenChange]);

  const formId = `rename-fiscal-year-form-${fiscalYearId}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change fiscal year</DialogTitle>
          <DialogDescription>Choose a different year for this fiscal year.</DialogDescription>
        </DialogHeader>
        <form action={action} id={formId}>
          <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`year-${fiscalYearId}`}>Year</FieldLabel>
              <Input
                key={currentYear}
                id={`year-${fiscalYearId}`}
                name="year"
                type="number"
                step={1}
                defaultValue={currentYear}
                required
              />
            </Field>
            {state?.error && <FieldError>{state.error}</FieldError>}
          </FieldGroup>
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
