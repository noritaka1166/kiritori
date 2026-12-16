export const noticeOptions = [0, 2, 3, 5, 10];

export async function noticeSeconds() {
  try {
    const data = await chrome.storage.local.get("noticeSeconds");
    if (noticeOptions.includes(data.noticeSeconds)) return data.noticeSeconds;
  } catch {
    // A preference read failure must not change the capture result.
  }
  return 3;
}

export async function showCompletion(output, message) {
  output.textContent = "";
  const seconds = await noticeSeconds();
  if (!seconds || output.textContent) return;
  output.textContent = message;
  setTimeout(() => {
    if (output.textContent === message) output.textContent = "";
  }, seconds * 1000);
}
