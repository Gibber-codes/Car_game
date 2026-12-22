/** One choice of Settings kept on this phone, as text: null if never made, or on a phone that blocks saved settings. */
export const keptText = (key: string) => ({
  read: () => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write: (value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
});
