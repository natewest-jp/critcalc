# The 2027-01-01 check-in's fixes

Branch `fix/checkin-2027-01-01`. Three small findings from the day's check-in, picked by Nate.

## The Theater's boss levels

The site showed every Theater boss one level low (89, 91, 94, and 99 in Lunar Mode). The game shows 90, 92, 95, and 100 (Nate, in game). lunaris serves the lower number for every season and mode, and the wiki agrees with the game for every mode of January's season and for both Arcanum Challenges, so the fetcher adds one to each Theater fight (`THEATER_LEVEL_OFFSET`, `scripts/fetch-endgame.mjs`). lunaris's Abyss levels match the wiki and are untouched. `theater.test.ts` holds every season to the game's levels.

## The Stygian HP override

lunaris now serves the Chimeric Shellspinner's released 7.3 HP, so the fetcher's correction for it is gone and `stygian.json` did not change. The override for three lines of its wording stays, because lunaris still serves the beta wording.

## Flins's and Varka's frames

gcsim fixed slots it had filed under the wrong action (#3323, #3324, at `f5fcd806d`).

| What                                    | Before | Now |
| --------------------------------------- | ------ | --- |
| Flins N4 into N5                        | 40f    | 39f |
| Flins N4 into a Charged Attack          | 67f    | 40f |
| Flins N5 into a new string              | 68f    | 58f |
| Flins N5 into a walk                    | 58f    | 68f |
| Flins Charged Attack into a swap        | 43f    | 35f |
| Varka Four Winds' Ascension into a swap | 68f    | 65f |

Flins's hold in and out of Manifest Flame, since gcsim uses one table for both. The frames audit no longer lists his attacks. It can't see Varka's, because the dumper runs him alone and Four Winds' Ascension needs a teammate, so that number was read from the source.

The tests for the levels and the frames were written first and failed on the old numbers.
