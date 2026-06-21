"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateGwpSetAction } from "@/lib/actions/scope-settings";

export function GwpSelector({
  fiscalYearId,
  scope,
  currentGwpSetId,
  gwpSets,
}: {
  fiscalYearId: string;
  scope: number;
  currentGwpSetId: string;
  gwpSets: { id: string; name: string }[];
}) {
  const [value, setValue] = useState(currentGwpSetId);
  const items = gwpSets.map((set) => ({ value: set.id, label: set.name }));

  async function handleChange(gwpSetId: string) {
    const previous = value;
    setValue(gwpSetId);
    const result = await updateGwpSetAction(fiscalYearId, scope, gwpSetId);
    if (result.error) {
      setValue(previous);
      toast.error(result.error);
    }
  }

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") handleChange(next);
      }}
    >
      <SelectTrigger size="sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {gwpSets.map((set) => (
          <SelectItem key={set.id} value={set.id}>
            {set.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
