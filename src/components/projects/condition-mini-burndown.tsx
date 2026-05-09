"use client";

import * as React from "react";
import { BurndownLine } from "@/components/charts/burndown-line";
import type { BurndownPoint } from "@/server/reports";

export type ConditionMiniBurndownProps = Readonly<{
  points: readonly BurndownPoint[];
}>;

export function ConditionMiniBurndown(
  props: ConditionMiniBurndownProps,
): React.ReactElement {
  return <BurndownLine points={props.points} height={220} />;
}
