"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { setGridFactorOverrideAction, resetGridFactorOverrideAction } from "@/lib/actions/scope2";

export type ResolvedGridFactor = {
  key: string;
  name: string;
  efCo2e: number;
  isOverridden: boolean;
};

export function GridFactorRow({
  fiscalYearId,
  region,
}: {
  fiscalYearId: string;
  region: ResolvedGridFactor;
}) {
  const [state, action, pending] = useActionState(setGridFactorOverrideAction, undefined);
  const formId = `grid-factor-${region.key}`;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{region.name}</span>
        {region.isOverridden && <Badge variant="secondary">Overridden</Badge>}
      </div>

      <form action={action} id={formId}>
        <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
        <input type="hidden" name="regionKey" value={region.key} />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${formId}-ef`}>EF (kg CO2e/kWh)</FieldLabel>
            <Input
              id={`${formId}-ef`}
              name="efCo2e"
              type="number"
              step="any"
              min={0}
              defaultValue={region.efCo2e}
            />
          </Field>
        </FieldGroup>
        {state?.error && <FieldError>{state.error}</FieldError>}
      </form>

      <div className="flex justify-end gap-2">
        {region.isOverridden && (
          <form action={resetGridFactorOverrideAction}>
            <input type="hidden" name="fiscalYearId" value={fiscalYearId} />
            <input type="hidden" name="regionKey" value={region.key} />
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
