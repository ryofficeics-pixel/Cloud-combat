export function grade(seconds, hits) {
  if (seconds <= 180 && hits === 0) return 'S';
  if (seconds <= 210 && hits <= 4) return 'A';
  if (seconds <= 300 && hits <= 10) return 'B';
  return 'C';
}
