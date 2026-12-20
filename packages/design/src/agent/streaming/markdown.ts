/** Blank lines finish paragraphs, except inside fenced code. */
export function blocks(text: string) {
  const result: string[] = [];
  let lines: string[] = [];
  let fenced = false;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('```')) fenced = !fenced;
    if (fenced || line.trim()) lines.push(line);
    else if (lines.length) {
      result.push(lines.join('\n'));
      lines = [];
    }
  }
  if (lines.length) result.push(lines.join('\n'));
  return result;
}

export function safeLink(url: string) {
  if (!/^https?:\/\//i.test(url)) return false;
  try { return !!new URL(url).host; } catch { return false; }
}

/** The Markdown subset as words, for announcements and one-line previews. */
export function plainText(text: string) {
  return text
    .replace(/^```.*$/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/!?\[([^\]\n[]+)\]\([^()\s]+\)/g, '$1')
    .replace(/\[\d+\]/g, '')
    .replace(/[`*]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}
