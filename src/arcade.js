// The arcade shares the wall behind the clock. Keep the hall's dimensions and
// texture scale independent of the footprint of the adjoining room.
export const BAY = {
  left: 1.35, right: 5.55, back: -6.85, front: -3.7,
  doorL: 2.24, doorR: 4.25, post: 0.08, coin: [3.45, -6.1]
};

// Reject taps and prompts through the wall, including a grazing hit on a jamb.
// A player's eyes, station targets and walk destinations are below the lintel.
export function visibleAcrossDoor(from, to) {
  const { front, doorL, doorR, post, left, right } = BAY;
  // Lucille's interaction point sits exactly on the hall wall. Only rays
  // entering the bay must pass the jambs. Reject the back of the booth.
  const wall = front - 1e-6;
  if (Math.min(from.z, to.z) >= wall) return true;
  if ((from.z < wall && (from.x < left || from.x > right)) ||
      (to.z < wall && (to.x < left || to.x > right))) return false;
  if (Math.max(from.z, to.z) <= front) return true;
  for (const z of [front - post, front + post]) {
    const t = to.z === from.z ? 0 : Math.max(0, Math.min(1, (z - from.z) / (to.z - from.z)));
    const x = from.x + t * (to.x - from.x);
    if (x <= doorL + post || x >= doorR - post) return false;
  }
  return true;
}

export function onFloor({ x, z }, room) {
  return z < BAY.front ? z >= BAY.back && x >= BAY.left && x <= BAY.right
    : x >= room.x0 && x <= room.x1 && z <= room.z;
}

export function arcadeWalls(room) {
  const { left, right, front, back, doorL, doorR, post } = BAY;
  return [
    [room.x0, back, left, front], [right, back, room.x1, front],
    [left, front - post, doorL + post, front + post],
    [doorR - post, front - post, right, front + post]
  ];
}
