// The world the game plays: each band laid from its seed (game/world.js, zone by zone), with these hand edits on top (game/layout.js editsRecord).
// Small on purpose: the game downloads it. Write it with tools/world_edit.mjs (it checks each edit, bakes world/frozen.js again and sets `rev`);
// world/README.md says what every field is. Positions in metres in the band's frame (`frame`), turns in radians.

export default {
  "kind": "edits",
  "version": 2,
  "name": 130,
  "rev": "e1-17fx9ke",
  "made": "the job load1, 5 Dec 2026: world/frozen.js (tools/freeze_world.mjs --seed 130, and one hand edit) turned into its seed and its hand edits",
  "bands": [
    {
      "band": 1,
      "seed": 130,
      "size": 204,
      "ancestor": null,
      "edits": [],
      "keep": [
        {"id":"b1.great-jar-1","kind":"great-jar","x":125.17,"z":96.2,"size":2.12,"prize":"food"},
        {"id":"b1.great-jar-2","kind":"great-jar","x":129.56,"z":55.18,"size":2.18,"prize":"food"},
        {"id":"b1.great-jar-3","kind":"great-jar","x":106.68,"z":90.1,"size":2.06,"prize":"food"},
        {"id":"b1.great-jar-4","kind":"great-jar","x":146.53,"z":108.11,"size":2.23,"prize":"food"},
        {"id":"b1.great-jar-5","kind":"great-jar","x":104.45,"z":80.76,"size":2.33,"prize":"food"}
      ]
    },
    {
      "band": 2,
      "seed": 130,
      "size": 144,
      "ancestor": 0,
      "edits": []
    },
    {
      "band": 3,
      "seed": 130,
      "size": 144,
      "ancestor": null,
      "edits": []
    },
    {
      "band": 4,
      "seed": 130,
      "size": 144,
      "ancestor": null,
      "edits": []
    },
    {
      "band": 5,
      "seed": 130,
      "size": 144,
      "ancestor": null,
      "edits": [
        "2026-12-05 01:24 move-home 5 leech 6 (a black swallower) from (84.5, 119.21) to (112, 100)"
      ],
      "leeches": [[6,112,100]]
    }
  ]
};
