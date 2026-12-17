/**
 * Whether the game is played on the keys and a mouse (a computer) or by touch (a phone or a tablet), from the
 * browser's media queries (Gabriel, 2026-12-17: "optimize it for the computer"). Pure: `matches` is
 * `matchMedia(q).matches` in the game, a fake in the tests.
 *
 * A computer is one with a mouse and no touch screen at all. One with both, such as a touch laptop, keeps
 * the phone's Pads, since a thumb may be on them.
 */
export const playsOnKeys = (matches: (query: string) => boolean) => matches("(any-pointer: fine)") && !matches("(any-pointer: coarse)");
