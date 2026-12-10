/** Marks the toolkit's section in AGENTS.md and CLAUDE.md. */
export const START = "<!-- ARC42-TOOLKIT:START -->";
export const END = "<!-- ARC42-TOOLKIT:END -->";

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pattern(): RegExp {
  return new RegExp(`${escape(START)}\\r?\\n([\\s\\S]*?)(?:\\r?\\n)?${escape(END)}`);
}

/** The body between the markers with LF line endings, or undefined when the file has no block. */
export function readBlock(text: string): string | undefined {
  return pattern().exec(text)?.[1].replace(/\r\n/g, "\n");
}

/**
 * Puts the body inside the markers. Text outside them is never changed, byte for byte:
 * the block uses the file's own line ending (CRLF when the file has any CRLF).
 */
export function writeBlock(text: string | undefined, body: string): string {
  const eol = text?.includes("\r\n") ? "\r\n" : "\n";
  const block = [START, ...body.split("\n"), END].join(eol);
  const re = pattern();
  if (text === undefined || text === "") return `${block}${eol}`;
  if (re.test(text)) return text.replace(re, () => block);
  const sep = text.endsWith(eol + eol) ? "" : text.endsWith(eol) || text.endsWith("\n") ? eol : eol + eol;
  return `${text}${sep}${block}${eol}`;
}
