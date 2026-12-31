/** "1 membro", "2 membros": número com a palavra no singular ou no plural. */
export function plural(count, one, many = `${one}s`) {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? one : many}`;
}
