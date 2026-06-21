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
import { Scope3Row } from "@/components/scope-table/scope3-row";
import { createScope3RowAction, deleteScope3RowAction, type Scope3RowDTO } from "@/lib/actions/scope3";
import { SCOPE3_CATEGORY_LABELS } from "@/lib/constants/scope3";
import { kgToTonnes } from "@/lib/calc/co2e";

export type Scope3ItemOption = {
  key: string;
  category: number;
  name: string;
};

export function Scope3Table({
  fiscalYearId,
  initialRows,
  items,
}: {
  fiscalYearId: string;
  initialRows: Scope3RowDTO[];
  items: Scope3ItemOption[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [ghostValue, setGhostValue] = useState<string | null>(null);
  const [ghostPending, setGhostPending] = useState(false);

  const groupedItems = useMemo(() => {
    const groups = new Map<number, Scope3ItemOption[]>();
    for (const item of items) {
      const group = groups.get(item.category) ?? [];
      group.push(item);
      groups.set(item.category, group);
    }
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [items]);

  const selectItems = useMemo(
    () => items.map((item) => ({ value: item.key, label: item.name })),
    [items],
  );

  const subtotalKg = rows.reduce((sum, row) => sum + row.co2eKg, 0);

  function handleRowChange(rowId: string, patch: Partial<Scope3RowDTO>) {
    setRows((current) => current.map((row) => (row.id === rowId ? { ...row, ...patch } : row)));
  }

  async function handleRowDelete(rowId: string) {
    setRows((current) => current.filter((row) => row.id !== rowId));
    await deleteScope3RowAction(rowId);
  }

  async function handleGhostSelect(itemKey: string) {
    setGhostPending(true);
    const result = await createScope3RowAction(fiscalYearId, itemKey);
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
          No rows yet — pick a Scope 3 item below to add one.
        </p>
      )}
      <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Cat</TableHead>
          <TableHead>Item / Method</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead>Unit</TableHead>
          <TableHead>Notes</TableHead>
          <TableHead className="text-right">CO2e</TableHead>
          <TableHead aria-hidden />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <Scope3Row key={row.id} row={row} onChange={handleRowChange} onDelete={handleRowDelete} />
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
                <SelectValue placeholder="Add a Scope 3 item..." />
              </SelectTrigger>
              <SelectContent>
                {groupedItems.map(([category, categoryItems]) => (
                  <SelectGroup key={category}>
                    <SelectLabel>
                      Cat {category}: {SCOPE3_CATEGORY_LABELS[category]}
                    </SelectLabel>
                    {categoryItems.map((item) => (
                      <SelectItem key={item.key} value={item.key}>
                        {item.name}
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
