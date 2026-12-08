import { CAMERA_VIEW_DEFAULTS, CAMERA_VIEW_LIMITS, cameraView } from "../../domain/cameraView";
import type { Device } from "../../domain/model";
import { deviceMounting, MOUNT_HEIGHT_M, MOUNT_HEIGHT_RANGE, mountingLabels, offeredMountings, type Mounting } from "../../domain/mounting";
import { WIFI_AREA_RANGE, WIFI_POWER_RANGE } from "../../domain/wifiCoverage";
import { t } from "../../i18n";
import { Field, SelectField } from "./Fields";

/**
 * What an access point or a camera does on floor plans: how it is fixed, the area an access point
 * covers (or its power), a camera's heading, angle and range. Shown in the topology properties and
 * in the Plans side panel. An empty field goes back to the default.
 */
export function CoverageFields({
  device,
  update,
  readOnly = false,
}: {
  device: Device;
  update: (patch: Partial<Device>) => void;
  readOnly?: boolean;
}) {
  const wifi = device.type === "wifi";
  const camera = device.type === "camera";
  if (!wifi && !camera) return null;
  const mounting = deviceMounting(device) ?? "ceiling";
  return (
    <>
      <SelectField
        label={t("Fixation")}
        value={mounting}
        disabled={readOnly}
        onChange={(value) => update({ mounting: value as Mounting })}
        options={offeredMountings(device.type).map((value) => ({ value, label: t(mountingLabels[value]) }))}
      />
      <Field
        label={t("Hauteur de fixation (m)")}
        type="number"
        readOnly={readOnly}
        value={device.mountHeight === undefined ? "" : String(device.mountHeight)}
        placeholder={String(MOUNT_HEIGHT_M[mounting])}
        onChange={(value) => {
          const height = Number(value);
          // Empty or out of range: the usual height of this mounting.
          update({ mountHeight: value.trim() && height >= MOUNT_HEIGHT_RANGE.min && height <= MOUNT_HEIGHT_RANGE.max ? height : undefined });
        }}
      />
      {wifi && (
        <Field
          label={t("Surface couverte annoncée (m²)")}
          type="number"
          readOnly={readOnly}
          value={device.wifiCoverageArea === undefined ? "" : String(device.wifiCoverageArea)}
          placeholder={t("Fiche technique du fabricant, ex. 250")}
          onChange={(value) => {
            const area = Math.round(Number(value));
            // Empty or out of range: the coverage follows the transmit power again.
            update({ wifiCoverageArea: value.trim() && area >= WIFI_AREA_RANGE.min && area <= WIFI_AREA_RANGE.max ? area : undefined });
          }}
        />
      )}
      {/* An announced area sets the coverage: the power is then not used. */}
      {wifi && !device.wifiCoverageArea && (
        <Field
          label={t("Puissance d’émission (dBm)")}
          type="number"
          readOnly={readOnly}
          value={device.wifiPower === undefined ? "" : String(device.wifiPower)}
          placeholder={t("Auto (20 à 2,4 GHz, 23 à 5/6 GHz)")}
          onChange={(value) => {
            const power = Math.round(Number(value));
            // Empty or out of range: back to the band default.
            update({ wifiPower: value.trim() && power >= WIFI_POWER_RANGE.min && power <= WIFI_POWER_RANGE.max ? power : undefined });
          }}
        />
      )}
      {camera && (
        <>
          {/* Shown as a heading from the top of the plan (0°, clockwise), stored clockwise from the right. */}
          <Field
            label={t("Orientation sur le plan (°, 0 = vers le haut)")}
            type="number"
            readOnly={readOnly}
            value={device.cameraDirection === undefined ? "" : String(Math.round((cameraView(device).direction + 90) % 360))}
            placeholder={String((CAMERA_VIEW_DEFAULTS.direction + 90) % 360)}
            onChange={(value) => {
              const heading = Math.round(Number(value));
              update({ cameraDirection: value.trim() && Number.isFinite(heading) ? (((heading - 90) % 360) + 360) % 360 : undefined });
            }}
          />
          <Field
            label={t("Angle de vue (°)")}
            type="number"
            readOnly={readOnly}
            value={device.cameraFov === undefined ? "" : String(device.cameraFov)}
            placeholder={String(CAMERA_VIEW_DEFAULTS.fov)}
            onChange={(value) => {
              const fov = Math.round(Number(value));
              const { min, max } = CAMERA_VIEW_LIMITS.fov;
              update({ cameraFov: value.trim() && fov >= min && fov <= max ? fov : undefined });
            }}
          />
          <Field
            label={t("Portée (m)")}
            type="number"
            readOnly={readOnly}
            value={device.cameraRange === undefined ? "" : String(device.cameraRange)}
            placeholder={String(CAMERA_VIEW_DEFAULTS.range)}
            onChange={(value) => {
              const range = Number(value);
              const { min, max } = CAMERA_VIEW_LIMITS.range;
              update({ cameraRange: value.trim() && range >= min && range <= max ? Math.round(range * 10) / 10 : undefined });
            }}
          />
        </>
      )}
    </>
  );
}
