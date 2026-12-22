const PREVIEW_SUFFIX = ".preview.chatgpt.site";
const PORTAL_PREVIEW_SUFFIX = "--preview.chatgpt.site";
const SYNAPSE_WORKER_HOST = "synapse.cmidcoteam.workers.dev";

function firstHeaderValue(value: string | null) {
  return value?.split(",", 1)[0]?.trim();
}

function isPublicAppHost(host: string) {
  const hostname = host.toLowerCase().split(":", 1)[0];
  return (
    hostname === SYNAPSE_WORKER_HOST ||
    hostname === "synapsecore.work" ||
    hostname.endsWith(PREVIEW_SUFFIX) ||
    hostname.endsWith(PORTAL_PREVIEW_SUFFIX)
  );
}

export function getPublicAppOrigin(headers: Pick<Headers, "get">) {
  const configuredPreviewHost = process.env.CODEX_PREVIEW_HOST?.trim();
  if (configuredPreviewHost && isPublicAppHost(configuredPreviewHost)) {
    return `https://${configuredPreviewHost}`;
  }

  const forwardedHost = firstHeaderValue(headers.get("x-forwarded-host"));
  if (forwardedHost && isPublicAppHost(forwardedHost)) {
    return `https://${forwardedHost}`;
  }

  const requestHost = firstHeaderValue(headers.get("host"));
  if (requestHost && isPublicAppHost(requestHost)) {
    return `https://${requestHost}`;
  }

  return undefined;
}
