/** Fixed safe patterns run in the worker, not arbitrary user-supplied regex. */
export function forwardingOptions(input: { clone_mode?: boolean; regex_cleaner?: boolean; regex_replacement?: string }) {
  if (input.clone_mode !== undefined && typeof input.clone_mode !== "boolean") throw new Error("Invalid clone option.");
  if (input.regex_cleaner !== undefined && typeof input.regex_cleaner !== "boolean") throw new Error("Invalid cleaner option.");
  const replacement = (input.regex_replacement ?? "").trim();
  if (replacement && !/^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(replacement)) {
    throw new Error("Enter a Telegram username such as @MyChannel, or leave empty to remove matches.");
  }
  return { clone_mode: input.clone_mode === true, regex_cleaner: input.regex_cleaner === true, regex_replacement: replacement };
}
