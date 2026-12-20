import { InvalidQuery, object, runAction, tools, type Reader } from './decisionTools';

// In-process JSON-RPC subset. No transport, client credentials or app installation.
export async function dispatch(reader: Reader, request: unknown, now?: () => Date) {
  const id = object(request) && (typeof request.id === 'string' || Number.isSafeInteger(request.id))
    ? request.id as string | number : null;
  const envelope = { jsonrpc: '2.0', id };
  const fail = (code: number, message: string) => ({ ...envelope, error: { code, message } });
  if (!object(request) || request.jsonrpc !== '2.0' || id === null || typeof request.method !== 'string')
    return fail(-32600, 'Invalid request.');
  const params = request.params === undefined ? {} : request.params;
  if (!object(params)) return fail(-32602, 'Invalid parameters.');
  if (request.method === 'tools/list') return { ...envelope, result: { tools } };
  if (request.method !== 'tools/call') return fail(-32601, 'Unknown method.');
  if (Object.keys(params).some(k => !['name','arguments'].includes(k))) return fail(-32602, 'Invalid parameters.');
  try {
    const data = await runAction(reader, params.name, params.arguments, now);
    return { ...envelope, result: {
      content: [{ type:'text', text: JSON.stringify(data) }], structuredContent: data, isError: false
    }};
  } catch (error) {
    return error instanceof InvalidQuery ? fail(-32602, error.message) : fail(-32603, 'Local data unavailable.');
  }
}
