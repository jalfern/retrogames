// #3962: first-play examples per title. #3951 caught all three tales advertising
// Zork I's `OPEN MAILBOX` — a command the sequels never offered. These lines are
// not memory: `npm run zorkstatuscheck` replays every example against the shipped
// .z3 from the first prompt and fails if any reply is a parse refusal.
export const HINT_EXAMPLES = {
  '/zork': 'LOOK, N, OPEN MAILBOX, INVENTORY',
  '/zork2': 'TAKE SWORD, TAKE LAMP, GO SOUTH',
  '/zork3': 'TAKE LAMP, TURN ON LAMP, GO SOUTH',
}

export const hintLine = (route) =>
  `type commands like ${HINT_EXAMPLES[route] || 'LOOK, N, INVENTORY'} — press ? for controls`
