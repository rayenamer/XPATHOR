// Small text helpers shared by several components.

export function formatDate(isoDate) {
  if (!isoDate) return "";
  return new Date(isoDate).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// "https://app.example.com/login" -> "app.example.com"
export function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
