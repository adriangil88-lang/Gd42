// Transcripción manual de las tablas impresas (TCS4Tables p.2), independiente del motor y de tables.json.
const ADJ = [
  ['11-42', '43-62', '63-65', '66'], ['11-41', '42-56', '61-65', '66'], ['11-35', '36-54', '55-65', '66'],
  ['11-34', '35-46', '51-65', '66'], ['11-32', '33-43', '44-65', '66'], ['11-31', '32-36', '41-65', '66'],
  ['11-25', '26-34', '35-61', '62-66'], ['11-23', '24-32', '33-52', '53-66'], ['11-22', '23-26', '31-44', '45-66'],
  ['11-16', '21-23', '24-36', '41-66'], ['11-14', '15-16', '21-32', '33-66'], ['11-13', '14-15', '16-26', '31-66'],
  ['11-12', '13-14', '15-25', '26-66']];
const NAMES = ['No Shoot', 'Scatter', 'Bad Shoot', 'Good Shoot'];
const D66 = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) D66.push(a * 10 + b);
const expectAdj = (col, roll) => { for (let i = 0; i < 4; i++) { const [lo, hi] = ADJ[col - 1][i].split('-').map(Number); if (roll >= lo && roll <= (hi || lo)) return NAMES[i]; } return null; };
module.exports = { ADJ, NAMES, D66, expectAdj };
