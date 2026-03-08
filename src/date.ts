const SIMPLE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseCliDate(input: string, boundary: "start" | "end"): string {
  if (SIMPLE_DATE_RE.test(input)) {
    return `${input}T${boundary === "start" ? "00:00:00" : "23:59:59"}Z`;
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: ${input}`);
  }

  return parsed.toISOString();
}

export function validateDateRange(from?: string, to?: string): void {
  if (from && to && new Date(from).getTime() > new Date(to).getTime()) {
    throw new Error("--from must be earlier than or equal to --to");
  }
}
