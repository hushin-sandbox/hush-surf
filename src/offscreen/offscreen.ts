interface OffscreenClipboardRequest {
  target: 'offscreen';
  type: 'clipboard.read';
}

function isOffscreenClipboardRequest(
  value: unknown,
): value is OffscreenClipboardRequest {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { target?: unknown }).target === 'offscreen' &&
    (value as { type?: unknown }).type === 'clipboard.read'
  );
}

function readClipboardTextViaPaste(): string {
  const textarea = document.createElement('textarea');
  document.body.appendChild(textarea);
  textarea.focus();
  try {
    document.execCommand('paste');
    return textarea.value;
  } finally {
    textarea.value = '';
    document.body.removeChild(textarea);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isOffscreenClipboardRequest(message)) {
    return false;
  }
  try {
    const text = readClipboardTextViaPaste();
    sendResponse({ ok: true, text });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    sendResponse({ ok: false, error });
  }
  return false;
});
