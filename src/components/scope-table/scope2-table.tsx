"use client";

import { useState } from "react";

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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Scope2Row } from "@/components/scope-table/scope2-row";
import { createScope2RowAction, deleteScope2RowAction, type Scope2RowDTO } from "@/lib/actions/scope2";
import { ENERGY_TYPE_LABELS } from "@/lib/constants/scope2";
import { kgToTonnes } from "@/lib/calc/co2e";

const ENERGY_TYPE_ITEMS = Object.entries(ENERGY_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function Scope2Table({
  fiscalYearId,
  initialRows,
  regions,
}: {
  fiscalYearId: string;
  initialRows: Scope2RowDTO[];
  regions: { key: string; name: string }[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [ghostValue, setGhostValue] = useState<string | null>(null);
  const [ghostPending, setGhostPending] = useState(false);

  const subtotalKg = rows.reduce((sum, row) => sum + row.co2eKg, 0);

  function handleRowChange(rowId: string, patch: Partial<Scope2RowDTO>) {
    setRows((current) => current.map((row) => (row.id === rowId ? { ...row, ...patch } : row)));
  }

  async function handleRowDelete(rowId: string) {
    setRows((current) => current.filter((row) => row.id !== rowId));
    await deleteScope2RowAction(rowId);
  }

  async function handleGhostSelect(energyType: string) {
    setGhostPending(true);
    const result = await createScope2RowAction(fiscalYearId, energyType);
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
          No rows yet — pick an energy type below to add one.
        </p>
      )}
      <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Energy type</TableHead>
          <TableHead>Method</TableHead>
          <TableHead>Region / Supplier</TableHead>
          <TableHead className="text-right">Quantity (kWh)</TableHead>
          <TableHead>Notes</TableHead>
          <TableHead className="text-right">CO2e</TableHead>
          <TableHead aria-hidden />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <Scope2Row
            key={row.id}
            row={row}
            regions={regions}
            onChange={handleRowChange}
            onDelete={handleRowDelete}
          />
        ))}

        <TableRow className="opacity-50">
          <TableCell colSpan={2}>
            <Select
              items={ENERGY_TYPE_ITEMS}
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
                <SelectValue placeholder="Add an energy type..." />
              </SelectTrigger>
              <SelectContent>
                {ENERGY_TYPE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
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
