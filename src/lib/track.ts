// Sends named events (run started, score posted, purchase) to whichever privacy-friendly analytics
// script the page loads. It supports Plausible and Umami, and does nothing when neither is loaded,
// so analytics can never break the game.
type Props = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Props }) => void;
    umami?: { track: (event: string, data?: Props) => void };
  }
}

export function track(event: string, props?: Props) {
  try {
    window.plausible?.(event, props ? { props } : undefined);
    window.umami?.track(event, props);
  } catch {
    /* analytics must never break the game */
  }
}
