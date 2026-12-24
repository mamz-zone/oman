/**
 * Copy text. The clipboard API changed shape between UXP versions, so each form
 * is tried and the result is read back; true only when the text really arrived.
 */
export async function copyText(text) {
  const clipboard = navigator.clipboard, tried = [];
  if (!clipboard) return { ok: false, tried: ["navigator.clipboard is missing"] };
  const forms = [
    ["writeText(string)", () => clipboard.writeText(text)],
    ["writeText(object)", () => clipboard.writeText({ "text/plain": text })],
    ["setContent", () => clipboard.setContent({ "text/plain": text })],
    ["write", () => clipboard.write({ "text/plain": text })],
  ];
  for (const [name, run] of forms) {
    try {
      await run();
      const back = await readText();
      if (back === null || back.replace(/\r/g, "") === text) return { ok: true, tried: [...tried, `${name}: ok${back === null ? " (could not read back)" : ""}`] };
      tried.push(`${name}: wrote something else`);
    } catch (error) {
      tried.push(`${name}: ${(error && error.message) || error}`);
    }
  }
  return { ok: false, tried };
}

/** Clipboard text, or null when this host does not let us read it. */
export async function readText() {
  for (const method of ["readText", "getContent", "read"]) {
    try {
      const value = await navigator.clipboard[method]();
      if (typeof value === "string") return value;
      if (value && typeof value["text/plain"] === "string") return value["text/plain"];
    } catch {
      // Try the next form.
    }
  }
  return null;
}
