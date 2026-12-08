import type { TrackDto } from '@/api/dto'
import { distance } from '@/components/map/gradientColors'
import { DEMO_GROUP_A } from './demoScenario'

/**
 * The real altitudes of group A's route (the first of DEMO_PROPOSALS), metres, at even distances from
 * its start to its finish (every 200 m or so): read on 2026-12-08 from the planner's GPX import, on the
 * generator's full geometry (docs/LEDGER_*.md WEB-292).
 */
// prettier-ignore
const ALTITUDES = [
  272, 271, 271, 270, 272, 282, 290, 290, 288, 292, 291, 287, 291, 292, 293, 302, 327, 355,
  382, 410, 434, 443, 441, 437, 434, 438, 436, 442, 450, 464, 471, 475, 486, 495, 506, 519,
  527, 533, 544, 556, 562, 574, 588, 602, 616, 630, 643, 655, 669, 683, 697, 711, 726, 741,
  755, 769, 783, 797, 812, 824, 839, 853, 867, 882, 894, 909, 922, 934, 950, 966, 981, 985,
  980, 975, 973, 969, 954, 939, 923, 906, 889, 873, 855, 837, 818, 800, 783, 766, 747, 730,
  711, 692, 674, 659, 643, 625, 607, 590, 575, 560, 546, 526, 503, 482, 464, 450, 439, 431,
  427, 431, 439, 444, 448, 453, 463, 473, 484, 496, 510, 521, 531, 541, 550, 557, 564, 571,
  574, 576, 573, 559, 543, 529, 516, 502, 491, 480, 468, 459, 451, 441, 441, 446, 463, 483,
  501, 515, 513, 518, 534, 552, 578, 594, 609, 622, 640, 651, 662, 678, 691, 690, 691, 701,
  721, 731, 742, 754, 768, 784, 800, 810, 815, 816, 811, 806, 797, 790, 780, 766, 747, 730,
  713, 698, 681, 664, 647, 635, 628, 613, 599, 588, 579, 567, 554, 541, 527, 515, 506, 495,
  484, 473, 459, 446, 434, 422, 406, 391, 378, 369, 370, 375, 392, 406, 412, 411, 416, 425,
  430, 434, 433, 433, 434, 435, 434, 435, 440, 441, 440, 439, 435, 427, 420, 411, 405, 411,
  424, 437, 450, 454, 460, 467, 474, 476, 461, 450, 433, 419, 409, 397, 385, 374, 374, 389,
  404, 417, 411, 404, 397, 397, 396, 394, 392, 391, 389, 388, 386, 383, 376, 368, 359, 351,
  344, 338, 330, 320, 313, 306, 301, 296, 290, 283, 271, 258, 247, 241, 238, 237, 240, 240,
  238, 240, 242, 259, 279, 297, 309, 315, 316, 317, 317, 318, 320, 320, 304, 294, 291, 290,
  294, 299, 303, 305, 302, 296, 289, 277, 267, 265, 270, 269, 269, 269, 265, 264, 264, 261,
  261, 261, 259, 257, 255, 255, 257, 260, 263, 262, 262, 263, 265, 267, 267, 268, 269, 271,
  269, 267, 268, 269, 270, 271, 272, 273,
]

/** The simplified line laid on the profile: its vertices and every altitude, as [lng, lat, altitude, distance]. */
function track(): number[][] {
  const { coordinates, distanceM } = DEMO_GROUP_A.route
  const measured = [0]
  for (let i = 1; i < coordinates.length; i++) {
    const [a, b] = [coordinates[i - 1], coordinates[i]]
    measured.push(measured[i - 1] + distance(a[0], a[1], b[0], b[1]))
  }
  // The simplified line is a little shorter than the route
  const scale = distanceM / measured[measured.length - 1]
  const step = distanceM / (ALTITUDES.length - 1)
  const altitudeAt = (d: number) => {
    const i = Math.min(ALTITUDES.length - 2, Math.floor(d / step))
    return ALTITUDES[i] + (ALTITUDES[i + 1] - ALTITUDES[i]) * (d / step - i)
  }
  const points: number[][] = [[...coordinates[0], ALTITUDES[0], 0]]
  let next = 1
  for (let i = 1; i < coordinates.length; i++) {
    const [a, b] = [coordinates[i - 1], coordinates[i]]
    const from = measured[i - 1] * scale
    const to = measured[i] * scale
    for (; next * step < to; next++) {
      const t = (next * step - from) / (to - from)
      points.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        ALTITUDES[next],
        next * step,
      ])
    }
    points.push([...b, altitudeAt(to), to])
  }
  return points
}

/** Group A's route with its altitudes, for the real map's slope colouring. */
export const DEMO_GROUP_TRACKS: Pick<TrackDto, 'line'>[] = [
  { line: { type: 'LineString', coordinates: track() } },
]
