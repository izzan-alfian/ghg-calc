"use client";

import { useState } from "react";
import { TrashIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ENERGY_TYPE_LABELS, SCOPE2_METHOD_LABELS } from "@/lib/constants/scope2";
import { updateScope2RowAction, type Scope2RowDTO } from "@/lib/actions/scope2";

const METHOD_ITEMS = Object.entries(SCOPE2_METHOD_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function Scope2Row({
  row,
  regions,
  onChange,
  onDelete,
}: {
  row: Scope2RowDTO;
  regions: { key: string; name: string }[];
  onChange: (rowId: string, patch: Partial<Scope2RowDTO>) => void;
  onDelete: (rowId: string) => void;
}) {
  const [method, setMethod] = useState(row.method);
  const [regionKey, setRegionKey] = useState(row.regionKey ?? "");
  const [supplierFactor, setSupplierFactor] = useState(
    row.supplierFactorCo2e !== null ? String(row.supplierFactorCo2e) : "",
  );
  const [quantity, setQuantity] = useState(String(row.quantity));
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const regionItems = regions.map((region) => ({ value: region.key, label: region.name }));

  async function save(next: {
    method: "location" | "market";
    regionKey: string;
    supplierFactor: string;
    quantity: string;
    notes: string;
  }) {
    const parsedQuantity = Number(next.quantity);
    if (Number.isNaN(parsedQuantity) || parsedQuantity < 0) {
      setSaveState("error");
      return;
    }

    setSaveState("saving");
    const result = await updateScope2RowAction(row.id, {
      method: next.method,
      regionKey: next.method === "location" ? next.regionKey || undefined : undefined,
      supplierFactorCo2e:
        next.method === "market" && next.supplierFactor !== ""
          ? Number(next.supplierFactor)
          : undefined,
      quantity: parsedQuantity,
      notes: next.notes,
    });

    if ("error" in result) {
      setSaveState("error");
      return;
    }

    onChange(row.id, {
      method: next.method,
      regionKey: next.method === "location" ? next.regionKey || null : null,
      supplierFactorCo2e:
        next.method === "market" && next.supplierFactor !== "" ? Number(next.supplierFactor) : null,
      quantity: parsedQuantity,
      notes: next.notes || null,
      co2eKg: result.co2eKg,
    });
    setSaveState("saved");
    setTimeout(() => setSaveState((current) => (current === "saved" ? "idle" : current)), 1500);
  }

  return (
    <TableRow className="group">
      <TableCell className="text-muted-foreground">
        {ENERGY_TYPE_LABELS[row.energyType] ?? row.energyType}
      </TableCell>
      <TableCell>
        <Select
          items={METHOD_ITEMS}
          value={method}
          onValueChange={(value) => {
            if (typeof value !== "string") return;
            const nextMethod = value as "location" | "market";
            setMethod(nextMethod);
            save({ method: nextMethod, regionKey, supplierFactor, quantity, notes });
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-36"
            aria-label={`Method for ${ENERGY_TYPE_LABELS[row.energyType] ?? row.energyType}`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METHOD_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        {method === "location" ? (
          <Select
            items={regionItems}
            value={regionKey || null}
            onValueChange={(value) => {
              if (typeof value !== "string") return;
              setRegionKey(value);
              save({ method, regionKey: value, supplierFactor, quantity, notes });
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-36"
              aria-label={`Region for ${ENERGY_TYPE_LABELS[row.energyType] ?? row.energyType}`}
            >
              <SelectValue placeholder="Select region..." />
            </SelectTrigger>
            <SelectContent>
              {regionItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            type="number"
            min={0}
            step="any"
            placeholder="Supplier EF"
            value={supplierFactor}
            onChange={(event) => setSupplierFactor(event.target.value)}
            onBlur={() => save({ method, regionKey, supplierFactor, quantity, notes })}
            className="w-28 text-right tabular-nums"
            aria-label={`Supplier emission factor for ${ENERGY_TYPE_LABELS[row.energyType] ?? row.energyType}`}
          />
        )}
      </TableCell>
      <TableCell>
        <Input
          type="number"
          min={0}
          step="any"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          onBlur={() => save({ method, regionKey, supplierFactor, quantity, notes })}
          className="w-28 text-right tabular-nums"
          aria-invalid={saveState === "error"}
          aria-label={`Quantity for ${ENERGY_TYPE_LABELS[row.energyType] ?? row.energyType}`}
        />
      </TableCell>
      <TableCell>
        <Input
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => save({ method, regionKey, supplierFactor, quantity, notes })}
          placeholder="Notes"
          className="min-w-40"
          aria-label={`Notes for ${ENERGY_TYPE_LABELS[row.energyType] ?? row.energyType}`}
        />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {row.co2eKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg
      </TableCell>
      <TableCell className="w-16">
        <div className="flex items-center justify-end gap-2">
          {saveState === "saving" && <Spinner className="size-3.5 text-muted-foreground" />}
          {saveState === "saved" && <span className="text-xs text-success">Saved</span>}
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
