const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** The interactive workspace is an unauthenticated local demo, never a Forge page. */
export function isLocalDemoOrigin(protocol: string, hostname: string) {
  if (protocol === 'file:') return hostname === '';
  return (protocol === 'http:' || protocol === 'https:') && localHosts.has(hostname.toLowerCase());
}
