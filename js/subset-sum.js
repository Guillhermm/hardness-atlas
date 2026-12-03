// A subset is a bitmask over the numbers: bit i set means numbers[i] is picked.
export const INSTANCE = {
  numbers: [34, 7, 81, 22, 59, 13, 46, 95, 28, 61, 17, 40],
  target: 222,
};

export const sumOfMask = (numbers, mask) => {
  let s = 0;
  for (let i = 0; i < numbers.length; i++) if ((mask >> i) & 1) s += numbers[i];
  return s;
};

export const maskToIndices = (numbers, mask) => numbers.map((_, i) => i).filter((i) => (mask >> i) & 1);

export const subsetCount = (numbers) => 2 ** numbers.length;

// Tests masks in [start, end) so a view can spread the enumeration over animation frames.
export const scan = (numbers, target, start, end) => {
  let found = 0;
  let first = -1;
  const stop = Math.min(end, subsetCount(numbers));
  for (let mask = start; mask < stop; mask++) {
    if (sumOfMask(numbers, mask) === target) {
      found++;
      if (first < 0) first = mask;
    }
  }
  return { found, first, next: stop };
};

export const countSolutions = (numbers, target) => {
  const { found, first } = scan(numbers, target, 0, subsetCount(numbers));
  return { total: subsetCount(numbers), found, first };
};

// What the status line says about the user's pick. Views translate the key.
export const describePick = (sum, target, count) => {
  if (count === 0) return { key: "idle", params: {} };
  if (sum === target) return { key: "solved", params: { count, sums: count - 1 } };
  if (sum < target) return { key: "short", params: { diff: target - sum } };
  return { key: "over", params: { diff: sum - target } };
};
