export const MACHINES = Object.freeze({
  conveyor: { name: 'Conveyor', icon: '»', description: 'Move materials along the line.' },
  press: { name: 'Press', icon: '⊓', description: 'Shape parts at a workstation.' },
  assembler: { name: 'Assembler', icon: '⚙', description: 'Put components together.' },
  storage: { name: 'Storage', icon: '▤', description: 'Store incoming or finished goods.' },
});

export function placeMachine(layout, type, x, y, width, height, id) {
  if (!MACHINES[type]) throw new Error('Choose a machine from the palette.');
  checkCell(layout, x, y, width, height);
  return [...layout, { id, type, x, y, rotation: 0, label: MACHINES[type].name }];
}

export function moveMachine(layout, id, x, y, width, height) {
  if (!layout.some(m => m.id === id)) throw new Error('Select a machine first.');
  checkCell(layout.filter(m => m.id !== id), x, y, width, height);
  return layout.map(m => m.id === id ? { ...m, x, y } : m);
}

function checkCell(layout, x, y, width, height) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height)
    throw new Error('Place machines inside the factory floor.');
  if (layout.some(m => m.x === x && m.y === y)) throw new Error('This tile already has a machine.');
}
