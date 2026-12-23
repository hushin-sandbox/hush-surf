import type { RpcRequest } from '../shared/protocol.ts';
import { handleRpcRequest } from './rpc-handlers.ts';
import { ensureRuntimeReady, syncScripts } from './script-manager.ts';

function isRpcRequest(value: unknown): value is RpcRequest {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { target?: unknown }).target !== 'offscreen' &&
    'type' in value &&
    typeof (value as { type?: unknown }).type === 'string'
  );
}

const onIncomingMessage = (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response?: unknown) => void,
): boolean => {
  if (!isRpcRequest(message)) {
    return false;
  }
  handleRpcRequest(message, sender).then(sendResponse);
  return true;
};

chrome.runtime.onMessage.addListener(onIncomingMessage);

// User scripts in USER_SCRIPT world send messages to onUserScriptMessage.
const runtimeWithUserScript = chrome.runtime as typeof chrome.runtime & {
  onUserScriptMessage?: chrome.events.Event<
    (
      message: unknown,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response?: unknown) => void,
    ) => boolean | undefined
  >;
};
runtimeWithUserScript.onUserScriptMessage?.addListener(onIncomingMessage);

chrome.runtime.onInstalled.addListener(() => {
  void syncScripts();
});

chrome.runtime.onStartup.addListener(() => {
  void syncScripts();
});

chrome.action.onClicked.addListener(() => {
  void chrome.runtime.openOptionsPage();
});

// Ensure messaging world is configured whenever the Service Worker wakes up
// without unregistering active scripts.
void ensureRuntimeReady();
