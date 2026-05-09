/** Group consecutive rows with the same `groupId` (null = ungrouped) for Kanban-style sections. */
export function chunkByTaskGroupId<T extends { groupId: string | null }>(
  items: readonly T[],
  groups: readonly { id: string; name: string; color: string }[],
): ReadonlyArray<{
  readonly key: string;
  readonly label: string;
  readonly color?: string;
  readonly items: readonly T[];
}> {
  if (items.length === 0) return [];

  const sections: Array<{
    key: string;
    label: string;
    color?: string;
    items: T[];
  }> = [];

  let currentKey: string | undefined;

  for (const item of items) {
    const key = item.groupId ?? "__ungrouped__";
    if (key !== currentKey) {
      currentKey = key;
      if (item.groupId) {
        const meta = groups.find((g) => g.id === item.groupId);
        sections.push({
          key,
          label: meta?.name ?? "Group",
          color: meta?.color,
          items: [item],
        });
      } else {
        sections.push({
          key,
          label: "Ungrouped",
          items: [item],
        });
      }
    } else {
      sections[sections.length - 1].items.push(item);
    }
  }

  return sections;
}
