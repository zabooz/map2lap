# Map2Lap 0.7.2 release notes (draft)

## Building race tracks

- **Raceway routing.** Routes and Circuits can follow mapped raceways when the pins are closer to the course than to
  the road router's matches. The route follows mapped connections, one-way directions and separate levels at crossings.
- **Raceway widths.** Builds use the mapped width where available and default to 12 m when it is missing. A start
  straight mapped as one lane keeps a raceway width, as at Monza.
- **Grandstands and pit buildings.** Mapped grandstands have stepped seating and follow their footprints, terrain and
  mapped roofs. Pit buildings get garage doors facing the pit lane where one is mapped.
- **Trackside barriers.** Builds draw mapped tyre stacks and modular barriers beside raceways. Walls between the course
  and nearby grandstands can carry catch fencing. Mapped access openings stay clear.

Use **Build as copy** to see how an existing track builds with these changes and keep the installed version alongside it.

## My tracks

- **Official tracks.** My tracks → **Official** lists finished tracks published by Map2Lap. **Install** downloads one,
  checks every byte and puts it into Assetto Corsa; **Update** replaces it with a newer version. Official tracks play
  and delete like your own, but cannot be edited or rebuilt. Close Assetto Corsa before installing.
- The list and build-version labels appear while Map2Lap checks the selected track's Editor files in the background.
  The details show **Needs rebuild** if those files cannot be used with the installed track. Rebuild still checks for
  unsaved Editor changes before replacing the track.
