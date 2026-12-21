const storageKey = "market-street.avatar.v1";

export function loadAppearance() {
  try {
    return localStorage.getItem(storageKey) === "girl" ? "girl" : "boy";
  } catch {
    return "boy";
  }
}

export function saveAppearance(appearance) {
  try {
    localStorage.setItem(storageKey, appearance === "girl" ? "girl" : "boy");
  } catch {
    // The current session can still use the selected avatar.
  }
}
