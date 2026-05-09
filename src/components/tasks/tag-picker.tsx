"use client";

import * as React from "react";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export type TagOption = Readonly<{
  id: string;
  name: string;
  color: string;
}>;

export function TagPicker(props: {
  readonly tags: readonly TagOption[];
  readonly value: readonly string[];
  readonly onChange: (ids: string[]) => void;
  readonly label?: string;
}): React.ReactElement {
  const label = props.label ?? "Tags";
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-3">
        {props.tags.map((t) => (
          <label
            key={t.id}
            className="flex cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              checked={props.value.includes(t.id)}
              onCheckedChange={(checked) => {
                if (checked === true) {
                  props.onChange([...props.value, t.id]);
                } else {
                  props.onChange(props.value.filter((id) => id !== t.id));
                }
              }}
            />
            <span style={{ color: t.color }}>{t.name}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
