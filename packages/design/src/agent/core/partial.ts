/** Find complete values in a JSON prefix. Only for Looking marks. Incomplete
 * strings (especially ids) and dangling property names are left out. */
export function parsePartial(text: string): unknown {
  const stack: string[] = [];
  let quoted = false, end = 0, closing = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === '{' || c === '[') {
      if (stack.length >= 100) return;
      stack.push(c === '{' ? '}' : ']');
    } else if (c === '}' || c === ']') {
      if (stack.pop() !== c) return;
    } else if (c === ',') {
      end = i;
      closing = [...stack].reverse().join('');
    }
  }
  // A trailing digit can still grow (1 → 12 or 1e3) until a delimiter arrives.
  if (!quoted && /[0-9]$/.test(text)) {
    if (end) try { return JSON.parse(text.slice(0, end) + closing); } catch { /* still forming */ }
    return;
  }
  try { return JSON.parse(text + stack.reverse().join('')); }
  catch {
    if (end) try { return JSON.parse(text.slice(0, end) + closing); } catch { /* still forming */ }
  }
}
