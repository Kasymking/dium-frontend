/** Ищет каждое слово запроса в тексте. Регистр и порядок слов не важны, пустой запрос подходит всегда. */
export function matchesSearch(query: string, text: string): boolean {
  const target = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => target.includes(word));
}
