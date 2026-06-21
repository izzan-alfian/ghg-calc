"use client";

import { useActionState, useState } from "react";
import { PlusIcon } from "lucide-react";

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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { createFiscalYearAction } from "@/lib/actions/fiscal-years";

export function AddFiscalYearDialog({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createFiscalYearAction, undefined);
  const formId = `add-fiscal-year-form-${projectId}`;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="ghost" size="xs" className="w-full justify-start" />}
      >
        <PlusIcon data-icon="inline-start" />
        Add Fiscal Year
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add fiscal year</DialogTitle>
          <DialogDescription>
            Can be a past or future year. Starts and ends on Jan 1 / Dec 31 of that year.
          </DialogDescription>
        </DialogHeader>
        <form action={action} id={formId}>
          <input type="hidden" name="projectId" value={projectId} />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`year-${projectId}`}>Year</FieldLabel>
              <Input
                id={`year-${projectId}`}
                name="year"
                type="number"
                step={1}
                defaultValue={new Date().getFullYear()}
                required
              />
            </Field>
            {state?.error && <FieldError>{state.error}</FieldError>}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button type="submit" form={formId} disabled={pending}>
            {pending ? "Adding..." : "Add fiscal year"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
