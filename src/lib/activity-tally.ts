/** Tallies skipped and error log rows per rule. */
export function tallyByRule(rows: { rule_id: string | null; status: string }[]) {
  const out: Record<string, { skipped: number; errors: number }> = {};
  for (const r of rows) {
    if (!r.rule_id) continue;
    const t = (out[r.rule_id] ??= { skipped: 0, errors: 0 });
    if (r.status === "skipped") t.skipped++;
    else if (r.status === "error") t.errors++;
  }
  return out;
}
