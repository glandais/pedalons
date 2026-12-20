/**
 * The current time, for a name nobody else has. In consonants that spell nothing: the backend refuses
 * a name holding a blocked word (`TextFilter`), and base 36, cut into words at its digits, makes one
 * from time to time.
 */
export const stamp = (): string =>
  String(Date.now())
    .slice(-10)
    .replace(/\d/g, (digit) => 'bhjkmqvwxz'[Number(digit)])
