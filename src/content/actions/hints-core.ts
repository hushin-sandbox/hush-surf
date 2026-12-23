/**
 * Generates prefix-free hint labels using BFS tree expansion over `chars`.
 * No generated label is ever a prefix of another label, allowing instant
 * unambiguous activation on exact match.
 */
export function generateHintLabels(count: number, rawChars: string): string[] {
  if (count <= 0) return [];

  const uniqueChars: string[] = [];
  for (const ch of rawChars.toLowerCase()) {
    if (!uniqueChars.includes(ch) && !/\s/.test(ch)) {
      uniqueChars.push(ch);
    }
  }
  const chars = uniqueChars.length >= 2 ? uniqueChars : ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];

  const queue: string[] = [...chars];
  while (queue.length < count) {
    const prefix = queue.shift();
    if (prefix === undefined) break;
    for (const ch of chars) {
      queue.push(prefix + ch);
    }
  }

  return queue.slice(0, count);
}
