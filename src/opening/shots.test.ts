import { expect, it } from 'vitest'
import { tower } from './shots'

it('LEFT and RIGHT get the same flight, mirrored, so neither tower looks like the better one', () => {
  for (let q = -0.3; q < 2.2; q += 0.05) {
    const [left, right] = [tower(-1)(q), tower(1)(q)]
    expect(left.view.x).toBeCloseTo(1 - right.view.x)
    expect(left.view.lean).toBeCloseTo(-right.view.lean)
    expect(left.view.push[0]).toBeCloseTo(-right.view.push[0])
    expect({ ...left, view: { ...left.view, x: 0, lean: 0, push: [0, left.view.push[1]] } }).toEqual({ ...right, view: { ...right.view, x: 0, lean: 0, push: [0, right.view.push[1]] } })
  }
})
