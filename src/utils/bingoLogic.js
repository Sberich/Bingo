export const WINNING_LINES = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
  [0, 4, 20, 24]
];

export function analyzeMarkedBoard(marked) {
  const nearWinCells = new Set();
  let hasCompleteLine = false;

  if (!Array.isArray(marked) || marked.length !== 25) {
    return { hasCompleteLine, nearWinCells };
  }

  for (const line of WINNING_LINES) {
    let missingIdx = -1;
    let missingCount = 0;

    for (const cellIdx of line) {
      if (!marked[cellIdx]) {
        missingCount++;
        missingIdx = cellIdx;
      }
    }

    if (missingCount === 0) {
      hasCompleteLine = true;
    } else if (missingCount === 1 && missingIdx !== -1) {
      nearWinCells.add(missingIdx);
    }
  }

  return { hasCompleteLine, nearWinCells };
}
