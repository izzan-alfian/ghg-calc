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
import { renameProjectAction } from "@/lib/actions/projects";

export function RenameProjectDialog({
  projectId,
  currentName,
  open,
  onOpenChange,
}: {
  projectId: string;
  currentName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, action, pending] = useActionState(renameProjectAction, undefined);

  useEffect(() => {
    if (state?.success) {
      onOpenChange(false);
    }
  }, [state, onOpenChange]);

  const formId = `rename-project-form-${projectId}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename project</DialogTitle>
          <DialogDescription>Choose a new display name for this project.</DialogDescription>
        </DialogHeader>
        <form action={action} id={formId}>
          <input type="hidden" name="projectId" value={projectId} />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`name-${projectId}`}>Name</FieldLabel>
              <Input
                key={currentName}
                id={`name-${projectId}`}
                name="name"
                defaultValue={currentName}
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
