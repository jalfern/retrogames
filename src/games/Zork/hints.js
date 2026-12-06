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

// #4966 item 3 — `help` is a dead end: driven on all three shipped .z3s it
// answers I don't know the word "help". (and `?` / `h` fare no better). That
// stays faithful; what was missing is the SITE's own door. When one of these
// help-ish commands returns to the prompt, the terminal prints this note in
// the opening hint's italic system style — the player's first question gets
// an answer on this site even when the story has never heard the word.
export const HELP_NOTE = 'press ? for controls'
export const isHelpCommand = (cmd) => /^(help|h|\?)$/i.test(String(cmd ?? '').trim())
