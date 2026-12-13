// Some scans are internal containers rather than real scans: e.g. the MCP
// gateway's "Live traffic" scan that holds tool calls from integrated agents.
// They're flagged in `configuration` and kept out of scan lists/comparisons.
// (`playground` is a legacy flag from an earlier in-app chat experiment.)
export function isHiddenScan(scan: { configuration: unknown }): boolean {
  let config = scan.configuration;
  if (typeof config === 'string') {
    try { config = JSON.parse(config); } catch { return false; }
  }
  if (typeof config !== 'object' || config === null) return false;
  const c = config as Record<string, unknown>;
  return c['hidden'] === true || c['playground'] === true;
}
