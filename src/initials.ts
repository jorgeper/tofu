/** The letters on an avatar with no picture: "Ada Lovelace" is AL, "jane.doe@example.com" is JD. */
export function initials(name: string): string {
  const parts = name.trim().split("@")[0]!.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1]![0] : "")).toUpperCase() || "?";
}
