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
import { createProjectAction } from "@/lib/actions/projects";

export function NewProjectDialog() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createProjectAction, undefined);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" className="w-full justify-start" />}>
        <PlusIcon data-icon="inline-start" />
        New Project
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>
            Each project is one company&apos;s carbon accounting workspace.
          </DialogDescription>
        </DialogHeader>
        <form action={action} id="new-project-form">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="companyName">Company name</FieldLabel>
              <Input id="companyName" name="companyName" placeholder="acme-corporation" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="name">Project name (optional)</FieldLabel>
              <Input id="name" name="name" placeholder="Defaults to company name" />
            </Field>
            {state?.error && <FieldError>{state.error}</FieldError>}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button type="submit" form="new-project-form" disabled={pending}>
            {pending ? "Creating..." : "Create project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
