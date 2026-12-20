import type { RpcRequest, RpcResponse, RpcResponseMap } from '../shared/protocol.ts';

export function callRpc<T extends RpcRequest>(
  request: T,
): Promise<RpcResponseMap[T['type']]> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      request,
      (response: RpcResponse<T['type']> | undefined) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message ?? 'RPC failed'));
          return;
        }
        if (!response) {
          reject(new Error(`No response for RPC: ${request.type}`));
          return;
        }
        if (!response.ok) {
          reject(new Error(response.error));
          return;
        }
        resolve(response.data);
      },
    );
  });
}
