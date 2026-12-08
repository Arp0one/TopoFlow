/** Tabs tell each other which project they have just saved. A tab never hears itself. */
export function listenToOtherTabs(onSaved: (projectId: string) => void) {
  if (typeof BroadcastChannel === "undefined") return { tell: () => {}, stop: () => {} };
  const channel = new BroadcastChannel("topoflow-saved");
  channel.onmessage = (event: MessageEvent) => {
    if (typeof event.data === "string") onSaved(event.data);
  };
  return { tell: (projectId: string) => channel.postMessage(projectId), stop: () => channel.close() };
}
