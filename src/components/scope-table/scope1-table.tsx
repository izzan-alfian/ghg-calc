"use client";

import { useMemo, useState } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Scope1Row } from "@/components/scope-table/scope1-row";
import { createScope1RowAction, deleteScope1RowAction, type Scope1RowDTO } from "@/lib/actions/scope1";
import { kgToTonnes } from "@/lib/calc/co2e";

export type FuelOption = {
  key: string;
  name: string;
  subcategory: string;
  isRefrigerant: boolean;
};

const SUBCATEGORY_ORDER = ["stationary", "mobile", "fugitive", "process"];
const SUBCATEGORY_LABELS: Record<string, string> = {
  stationary: "Stationary combustion",
  mobile: "Mobile combustion",
  fugitive: "Fugitive (refrigerants)",
  process: "Process emissions",
};

export function Scope1Table({
  fiscalYearId,
  initialRows,
  fuels,
}: {
  fiscalYearId: string;
  initialRows: Scope1RowDTO[];
  fuels: FuelOption[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [ghostValue, setGhostValue] = useState<string | null>(null);
  const [ghostPending, setGhostPending] = useState(false);

  const groupedFuels = useMemo(() => {
    const groups = new Map<string, FuelOption[]>();
    for (const fuel of fuels) {
      const group = groups.get(fuel.subcategory) ?? [];
      group.push(fuel);
      groups.set(fuel.subcategory, group);
    }
    return SUBCATEGORY_ORDER.filter((s) => groups.has(s)).map((s) => ({
      subcategory: s,
      fuels: groups.get(s)!,
    }));
  }, [fuels]);

  const selectItems = useMemo(
    () => fuels.map((fuel) => ({ value: fuel.key, label: fuel.name })),
    [fuels],
  );

  const subtotalKg = rows.reduce((sum, row) => sum + row.co2eKg, 0);

  function handleRowChange(rowId: string, patch: Partial<Scope1RowDTO>) {
    setRows((current) => current.map((row) => (row.id === rowId ? { ...row, ...patch } : row)));
  }

  async function handleRowDelete(rowId: string) {
    setRows((current) => current.filter((row) => row.id !== rowId));
    await deleteScope1RowAction(rowId);
  }

  async function handleGhostSelect(fuelKey: string) {
    setGhostPending(true);
    const result = await createScope1RowAction(fiscalYearId, fuelKey);
    setGhostPending(false);
    setGhostValue(null);
    if ("row" in result) {
      setRows((current) => [...current, result.row]);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No rows yet — pick a fuel or refrigerant below to add one.
        </p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Subcategory</TableHead>
            <TableHead>Fuel / Refrigerant</TableHead>
            <TableHead className="text-right">Quantity</TableHead>
            <TableHead>Unit</TableHead>
            <TableHead>Notes</TableHead>
            <TableHead className="text-right">CO2e</TableHead>
            <TableHead aria-hidden />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <Scope1Row key={row.id} row={row} onChange={handleRowChange} onDelete={handleRowDelete} />
          ))}

          <TableRow className="opacity-50">
            <TableCell colSpan={2}>
              <Select
                items={selectItems}
                value={ghostValue}
                disabled={ghostPending}
                onValueChange={(value) => {
                  if (typeof value === "string") {
                    setGhostValue(value);
                    handleGhostSelect(value);
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Add a fuel or refrigerant..." />
                </SelectTrigger>
                <SelectContent>
                  {groupedFuels.map((group) => (
                    <SelectGroup key={group.subcategory}>
                      <SelectLabel>
                        {SUBCATEGORY_LABELS[group.subcategory] ?? group.subcategory}
                      </SelectLabel>
                      {group.fuels.map((fuel) => (
                        <SelectItem key={fuel.key} value={fuel.key}>
                          {fuel.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </TableCell>
            <TableCell colSpan={5} />
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={5}>Subtotal</TableCell>
            <TableCell className="text-right tabular-nums" colSpan={2}>
              {kgToTonnes(subtotalKg).toLocaleString(undefined, {
                minimumFractionDigits: 3,
                maximumFractionDigits: 3,
              })}{" "}
              t CO2e
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
