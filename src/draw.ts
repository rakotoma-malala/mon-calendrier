/** Au sort parmi ce qui n'a pas encore été proposé ; tout vu : on recommence, sans redonner le dernier */
export function drawOther<T extends { id: string }>(list: T[], seen: string[], rnd = Math.random): T | undefined {
  const fresh = list.filter((x) => !seen.includes(x.id))
  const from = fresh.length ? fresh : list.filter((x) => x.id !== seen.at(-1))
  return from[Math.floor(rnd() * from.length)] ?? list[0]
}
