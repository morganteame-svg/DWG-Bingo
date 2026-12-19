// Winning shapes. Each is a 5x5 grid, row by row; X = square that must be daubed.
// The centre square is a FREE space and always counts.
(function () {
  const grid = rows => rows.map(r => [...r].map(ch => ch === 'X'));
  const P = (id, name, rows, extra) => Object.assign({ id, name, variants: [grid(rows)], preview: grid(rows) }, extra);

  // "Any line" = any of 12 lines
  const lines = [];
  for (let i = 0; i < 5; i++) {
    lines.push(grid([0, 1, 2, 3, 4].map(r => r === i ? 'XXXXX' : '.....')));
    lines.push(grid([0, 1, 2, 3, 4].map(() => [...'.....'].map((_, c) => c === i ? 'X' : '.').join(''))));
  }
  lines.push(grid([0, 1, 2, 3, 4].map(i => [...'.....'].map((_, c) => c === i ? 'X' : '.').join(''))));
  lines.push(grid([0, 1, 2, 3, 4].map(i => [...'.....'].map((_, c) => c === 4 - i ? 'X' : '.').join(''))));

  window.PATTERNS = [
    { id: 'any-line', name: 'Any Line', note: 'across, down or diagonal', variants: lines,
      preview: grid(['.....', '.....', 'XXXXX', '.....', '.....']) },
    P('corners',  'Four Corners', ['X...X', '.....', '.....', '.....', 'X...X']),
    P('x',        'Letter X',     ['X...X', '.X.X.', '..X..', '.X.X.', 'X...X']),
    P('plus',     'Plus Sign',    ['..X..', '..X..', 'XXXXX', '..X..', '..X..']),
    P('frame',    'Picture Frame',['XXXXX', 'X...X', 'X...X', 'X...X', 'XXXXX']),
    P('inner',    'Inner Ring',   ['.....', '.XXX.', '.X.X.', '.XXX.', '.....']),
    P('diamond',  'Diamond',      ['..X..', '.X.X.', 'X...X', '.X.X.', '..X..']),
    P('heart',    'Heart',        ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..']),
    P('star',     'Star',         ['..X..', 'XXXXX', '.XXX.', '.X.X.', 'X...X']),
    P('arrow',    'Arrow',        ['..X..', '.XXX.', 'X.X.X', '..X..', '..X..']),
    P('tree',     'Christmas Tree',['..X..', '.XXX.', 'XXXXX', '..X..', '..X..']),
    P('pyramid',  'Pyramid',      ['.....', '.....', '..X..', '.XXX.', 'XXXXX']),
    P('t',        'Letter T',     ['XXXXX', '..X..', '..X..', '..X..', '..X..']),
    P('l',        'Letter L',     ['X....', 'X....', 'X....', 'X....', 'XXXXX']),
    P('h',        'Letter H',     ['X...X', 'X...X', 'XXXXX', 'X...X', 'X...X']),
    P('z',        'Letter Z',     ['XXXXX', '...X.', '..X..', '.X...', 'XXXXX']),
    P('seven',    'Lucky Seven',  ['XXXXX', '....X', '...X.', '..X..', '.X...']),
    P('checker',  'Checkerboard', ['X.X.X', '.X.X.', 'X.X.X', '.X.X.', 'X.X.X']),
    P('stamp',    'Postage Stamp',['...XX', '...XX', '.....', '.....', '.....']),
    P('n',        'Letter N',     ['X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X']),
    P('blackout', 'Blackout (Full Card)', ['XXXXX', 'XXXXX', 'XXXXX', 'XXXXX', 'XXXXX'])
  ];

  // marks: 5x5 booleans (centre counted as true by the caller)
  window.patternSatisfied = function (pattern, marks) {
    return pattern.variants.some(v => v.every((row, r) => row.every((need, c) => !need || marks[r][c])));
  };
})();
