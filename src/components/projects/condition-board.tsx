"use client";

import * as React from "react";
import { OverdueGauge } from "@/components/charts/overdue-gauge";

export type ConditionBoardProps = Readonly<{
  score: number;
}>;

export function ConditionBoard(props: ConditionBoardProps): React.ReactElement {
  return <OverdueGauge score={props.score} height={240} />;
}
