// Store only vertices reached by the lanterns. Keep each unlit colour to
// avoid a cumulative rounding error after repeated toggles.
export function lightSpill() {
  const lit = []
  return {
    add(index, dr, dg, db, left, right, wallL = 0, wallR = 0) {
      if (left + right + wallL + wallR > 0.001) lit.push(index, dr, dg, db, left, right, wallL, wallR)
    },
    bind(color) {
      if (!lit.length) return () => {}
      const changes = new Float32Array(lit)
      const base = new Float32Array((changes.length / 8) * 3)
      for (let i = 0, j = 0; i < changes.length; i += 8, j += 3) {
        base[j] = color.getX(changes[i])
        base[j + 1] = color.getY(changes[i])
        base[j + 2] = color.getZ(changes[i])
      }
      return (left, right, wallL = 0, wallR = 0) => {
        for (let i = 0, j = 0; i < changes.length; i += 8, j += 3) {
          const weight =
            changes[i + 4] * left + changes[i + 5] * right + changes[i + 6] * wallL + changes[i + 7] * wallR
          color.setXYZ(
            changes[i],
            base[j] + changes[i + 1] * weight,
            base[j + 1] + changes[i + 2] * weight,
            base[j + 2] + changes[i + 3] * weight,
          )
        }
        color.needsUpdate = true
      }
    },
  }
}
