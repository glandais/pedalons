/**
 * Fictional elevation samples (metres) of the demo trip's four stages, one every TRIP_STEP_M. Their
 * length, cumulated ascent and shared end altitudes are those of the features.demo.trip.* texts.
 */
export const TRIP_STEP_M = 2000

export const ANNONAY_LAMASTRE: readonly number[] = [
  350, 390, 435, 495, 555, 615, 675, 720, 760, 720, 660, 605, 560, 605, 655, 720, 790, 860, 930,
  995, 1045, 1090, 1040, 975, 905, 825, 755, 690, 640, 695, 765, 845, 925, 995, 1050, 940, 795, 630,
  485, 375,
]

export const LAMASTRE_VALS: readonly number[] = [
  375, 415, 465, 520, 585, 650, 710, 775, 830, 880, 920, 855, 765, 675, 610, 670, 750, 840, 935,
  1030, 1120, 1200, 1260, 1200, 1120, 1030, 930, 840, 760, 700, 770, 860, 965, 1065, 1155, 1225,
  1120, 980, 820, 655, 495, 355, 250,
]

export const VALS_VALLON: readonly number[] = [
  250, 285, 330, 380, 430, 480, 525, 560, 505, 430, 355, 300, 330, 375, 420, 470, 515, 560, 590,
  535, 460, 385, 330, 365, 415, 465, 515, 550, 495, 420, 335, 250, 175, 120,
]

export const ARDECHE_GORGES: readonly number[] = [
  120, 145, 175, 205, 245, 275, 305, 330, 290, 240, 180, 130, 90, 120, 155, 200, 245, 280, 310, 260,
  195, 130, 80, 125, 185, 245, 290, 220, 130, 60,
]

/** The stages in the trip's order. */
export const DEMO_TRIP_PROFILES = [ANNONAY_LAMASTRE, LAMASTRE_VALS, VALS_VALLON, ARDECHE_GORGES]
