"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GwpSetFormDialog, type GwpSetSummary } from "@/components/settings/gwp-set-form-dialog";
import { deleteGwpSetAction } from "@/lib/actions/gwp-sets";

export function GwpSetCard({
  set,
  isSystem,
  gases,
}: {
  set: GwpSetSummary;
  isSystem: boolean;
  gases: { code: string; name: string }[];
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function handleDelete() {
    const result = await deleteGwpSetAction(set.id);
    if (result.error) {
      toast.error(result.error);
    }
    setDeleteOpen(false);
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{set.name}</span>
        <Badge variant={isSystem ? "outline" : "secondary"}>
          {isSystem ? "System" : "Custom"}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-5">
        {gases.map((gas) => (
          <div key={gas.code} className="flex flex-col">
            <span className="text-xs text-muted-foreground">{gas.code}</span>
            <span className="tabular-nums">{set.values[gas.code] ?? 0}</span>
          </div>
        ))}
      </div>

      {!isSystem && (
        <div className="flex justify-end gap-2">
          <GwpSetFormDialog
            triggerLabel="Edit"
            triggerVariant="outline"
            triggerSize="sm"
            gases={gases}
            existingSet={set}
          />
          <Button variant="outline" size="sm" onClick={() => setDeleteOpen(true)}>
            Delete
          </Button>
        </div>
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{set.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This can&apos;t be undone. If any fiscal year currently uses this GWP set, deletion
              will be blocked until you switch them to a different set.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
