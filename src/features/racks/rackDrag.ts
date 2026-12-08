/**
 * The equipment being dragged, shared by the list and the rack faces: dragover events cannot
 * read the drag data, and the drop needs to know which unit of the device was grabbed.
 */
export const rackDrag = { deviceId: "", grabbedUnit: 0 };

export function startRackDrag(event: React.DragEvent, deviceId: string, grabbedUnit = 0) {
  event.dataTransfer.setData("application/topoflow-device", deviceId);
  event.dataTransfer.effectAllowed = "move";
  rackDrag.deviceId = deviceId;
  rackDrag.grabbedUnit = grabbedUnit;
}

export function endRackDrag() {
  rackDrag.deviceId = "";
  rackDrag.grabbedUnit = 0;
}
