/**
 * App details used by the About, How to use, Terms, Privacy and Support pages (InfoPages.tsx),
 * so those pages stay true to what the app does.
 */
export const MINI_APP = {
  name: "Neon Drift",
  tagline: "A free endless racer on Celo. Dodge traffic, grab coins, climb the high score board and upgrade your car with G$.",
  /** Who runs the game: your name or team. Shown on the About, Terms and Support pages. */
  publisher: "the Neon Drift team",
  /** Where people write for help. Leave empty if there is no email yet. */
  supportEmail: "",
  /** Three or four short steps, in plain words. */
  howTo: [
    "Open Neon Drift in MiniPay, where your wallet connects by itself, or in any browser. Racing is free and needs no wallet.",
    "Tap Start race, then tap the left or right of the road to change lane.",
    "Collect coins and power ups, dodge traffic, and post your score to the board.",
    "Connect a wallet to use the Garage: buy cars, level ups, power packs and the season pass with G$.",
  ],
  /** Anything the app keeps about people besides their wallet address. Empty if nothing. */
  keeps: "Your best score and picked car stay on this phone. Cars, levels and the season pass are kept on the Celo blockchain against your address. Scores you post are public on the high score board, with the name you typed.",
};
