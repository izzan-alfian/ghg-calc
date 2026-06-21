"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SCOPE2_METHOD_LABELS } from "@/lib/constants/scope2";
import { updateScope2MethodAction } from "@/lib/actions/scope-settings";

export function Scope2MethodSelector({
  fiscalYearId,
  currentMethod,
}: {
  fiscalYearId: string;
  currentMethod: string;
}) {
  const [value, setValue] = useState(currentMethod);

  async function handleChange(next: string[]) {
    const nextMethod = next[0];
    if (!nextMethod || nextMethod === value) return;

    const previous = value;
    setValue(nextMethod);
    const result = await updateScope2MethodAction(fiscalYearId, nextMethod);
    if (result.error) {
      setValue(previous);
      toast.error(result.error);
    }
  }

  return (
    <ToggleGroup size="sm" value={[value]} onValueChange={handleChange}>
      {Object.entries(SCOPE2_METHOD_LABELS).map(([method, label]) => (
        <ToggleGroupItem key={method} value={method}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
