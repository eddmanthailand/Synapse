export type ChatAlert = { id: string; channel: "line" | "web"; customerId: string; customerName: string; at: string };
export const chatAlertPollMs = 5000;
const webId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lineId = /^U[0-9a-f]{32}$/i;
export function chatAlertHref(alert: Pick<ChatAlert, "channel"|"customerId">): string | null {
  return alert.channel === "web" && webId.test(alert.customerId) ? "/admin/customer-chat-preview?channel=web&customer=" + encodeURIComponent(alert.customerId)
    : alert.channel === "line" && lineId.test(alert.customerId) ? "/admin/customer-chat-preview?customer=" + encodeURIComponent(alert.customerId) : null;
}
export function newChatAlerts(current: ChatAlert[], seen: Set<string>) {
  return current.filter(item => chatAlertHref(item) && !seen.has(item.id));
}
/** A gentle short double chime: two pairs, not a long ringtone. */
export const chatChime = [{at:0,hz:660},{at:.16,hz:880},{at:.47,hz:660},{at:.63,hz:880}] as const;
export function playChatChime(context: AudioContext) {
  if (context.state !== "running") return false;
  const start = context.currentTime + .025;
  for (const note of chatChime) {
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = "sine"; osc.frequency.value = note.hz;
    const t = start + note.at;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.095,t+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.15);
    osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+.16);
  }
  return true;
}
