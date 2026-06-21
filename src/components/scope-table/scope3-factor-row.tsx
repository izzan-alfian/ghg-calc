"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  setScope3FactorOverrideAction,
  resetScope3FactorOverrideAction,
} from "@/lib/actions/scope3";

export type ResolvedScope3Factor = {
  key: string;
  category: number;
  name: string;
  unit: string;
  efCo2e: number;
  isOverridden: boolean;
};

export function Scope3FactorRow({
  fiscalYearId,
  item,
}: {
  fiscalYearId: string;
  item: ResolvedScope3Factor;
}) {
  const [state, action, pending] = useActionState(setScope3FactorOverrideAction, undefined);
  const formId = `scope3-factor-${item.key}`;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-sm font-medium">{item.name}</span>
          <span className="text-xs text-muted-foreground">Cat {item.category}</span>
        </div>
        {item.isOverridden && <Badge variant="secondary">Overridden</Badge>}
      </div>

      <form action={action} id={formId}>
        <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
        <input type="hidden" name="itemKey" value={item.key} />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${formId}-ef`}>EF (kg CO2e/{item.unit})</FieldLabel>
            <Input
              id={`${formId}-ef`}
              name="efCo2e"
              type="number"
              step="any"
              min={0}
              defaultValue={item.efCo2e}
            />
          </Field>
        </FieldGroup>
        {state?.error && <FieldError>{state.error}</FieldError>}
      </form>

      <div className="flex justify-end gap-2">
        {item.isOverridden && (
          <form action={resetScope3FactorOverrideAction}>
            <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
            <input type="hidden" name="itemKey" value={item.key} />
            <Button type="submit" variant="outline" size="sm">
              Reset to default
            </Button>
          </form>
        )}
        <Button type="submit" form={formId} size="sm" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}
