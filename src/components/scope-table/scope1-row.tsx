"use client";

import { useState } from "react";
import { TrashIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { Spinner } from "@/components/ui/spinner";
import { updateScope1RowAction, type Scope1RowDTO } from "@/lib/actions/scope1";

const SUBCATEGORY_LABELS: Record<string, string> = {
  stationary: "Stationary",
  mobile: "Mobile",
  fugitive: "Fugitive",
  process: "Process",
};

export function Scope1Row({
  row,
  onChange,
  onDelete,
}: {
  row: Scope1RowDTO;
  onChange: (rowId: string, patch: Partial<Scope1RowDTO>) => void;
  onDelete: (rowId: string) => void;
}) {
  const [quantity, setQuantity] = useState(String(row.quantity));
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(nextQuantity: string, nextNotes: string) {
    const parsedQuantity = Number(nextQuantity);
    if (Number.isNaN(parsedQuantity) || parsedQuantity < 0) {
      setSaveState("error");
      return;
    }

    setSaveState("saving");
    const result = await updateScope1RowAction(row.id, parsedQuantity, nextNotes);
    if ("error" in result) {
      setSaveState("error");
      return;
    }

    onChange(row.id, { quantity: parsedQuantity, notes: nextNotes || null, co2eKg: result.co2eKg });
    setSaveState("saved");
    setTimeout(() => setSaveState((current) => (current === "saved" ? "idle" : current)), 1500);
  }

  return (
    <TableRow className="group">
      <TableCell className="text-muted-foreground">
        {SUBCATEGORY_LABELS[row.subcategory] ?? row.subcategory}
      </TableCell>
      <TableCell className="font-medium">{row.itemName}</TableCell>
      <TableCell>
        <Input
          type="number"
          min={0}
          step="any"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          onBlur={() => save(quantity, notes)}
          className="w-28 text-right tabular-nums"
          aria-invalid={saveState === "error"}
          aria-label={`Quantity for ${row.itemName}`}
        />
      </TableCell>
      <TableCell className="text-muted-foreground">{row.unit}</TableCell>
      <TableCell>
        <Input
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => save(quantity, notes)}
          placeholder="Notes"
          className="min-w-40"
          aria-label={`Notes for ${row.itemName}`}
        />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {row.co2eKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg
      </TableCell>
      <TableCell className="w-16">
        <div className="flex items-center justify-end gap-2">
          {saveState === "saving" && <Spinner className="size-3.5 text-muted-foreground" />}
          {saveState === "saved" && (
            <span className="text-xs text-success">Saved</span>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Delete row"
            className={cn("opacity-0 group-hover:opacity-100")}
            onClick={() => onDelete(row.id)}
          >
            <TrashIcon />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
