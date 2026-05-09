"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type ChartCardProps = Readonly<{
  title: string;
  description?: string;
  helpText?: string;
  className?: string;
  children: React.ReactNode;
}>;

export function ChartCard(props: ChartCardProps): React.ReactElement {
  return (
    <Card className={cn("flex flex-col", props.className)}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{props.title}</CardTitle>
            {props.description ? (
              <CardDescription>{props.description}</CardDescription>
            ) : null}
          </div>
          {props.helpText ? (
            <span
              className="text-muted-foreground"
              title={props.helpText}
              aria-label={props.helpText}
            >
              <HelpCircle className="h-4 w-4 shrink-0" />
            </span>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-0">{props.children}</CardContent>
    </Card>
  );
}
