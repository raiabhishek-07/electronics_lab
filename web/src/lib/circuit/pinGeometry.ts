import type { DezPartDef, DezPartInst, DezPoint, DezView } from "@/types/dez";

/**
 * Applies `.dez` placement transform (`flip` horizontal mirror before 90° clockwise rotation,
 * then translation) to a local point in mils.
 */
export function transformLocalPoint(
  local: DezPoint,
  at: DezPoint,
  rotDeg = 0,
  flip = false
): DezPoint {
  const x = flip ? -local[0] : local[0];
  const y = local[1];
  const quarterTurns = ((Math.round(rotDeg / 90) % 4) + 4) % 4;

  let rx = x;
  let ry = y;
  if (quarterTurns === 1) {
    rx = -y;
    ry = x;
  } else if (quarterTurns === 2) {
    rx = -x;
    ry = -y;
  } else if (quarterTurns === 3) {
    rx = y;
    ry = -x;
  }
  return [at[0] + rx, at[1] + ry];
}

export interface WorldPinPosition {
  partId: number;
  pinId: string;
  pinName: string;
  point: DezPoint;
}

/**
 * Computes world coordinates (in mils) for every pin on a placed part in the given view.
 */
export function getPartWorldPins(
  part: DezPartInst,
  def: DezPartDef | undefined,
  view: DezView
): WorldPinPosition[] {
  const placement = part.views[view];
  if (!placement || !def?.pins) return [];
  return def.pins.flatMap((pin) => {
    const local = pin[view];
    if (!local) return [];
    return [
      {
        partId: part.id,
        pinId: pin.id,
        pinName: pin.name ?? pin.id,
        point: transformLocalPoint(local, placement.at, placement.rot ?? 0, Boolean(placement.flip)),
      },
    ];
  });
}
