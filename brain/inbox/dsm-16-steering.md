# Left in DSM-16's worktree, uncommitted (rescued 2026-12-01)

```diff
diff --git a/brain/log.md b/brain/log.md
index 2b44528..87f5ef6 100644
--- a/brain/log.md
+++ b/brain/log.md
@@ -1,5 +1,17 @@
 # Log
 
+## 2026-12-01
+
+DSM-16, test-first (92253f2, merged with main in a8384fb): 52° of lock (was 32°); the front wheels'
+angle is now kept on the car between substeps (`Body.steer`) and turns toward the wanted angle at
+260°/s, twice that when the wheel is let go or turns toward the side the rear is sliding to (rear slip
+past `steerSlipDeg`). The speed narrowing stays on into-turn steering only. On DSM-14's tyre a faster
+Driver wheel broke the gentle-weave test (15° slide at 25 m/s, limit 10°) and the Drift meter's grace
+test, so the Driver winds at 5 locks/s (260°/s) and returns at 4, as on main. That leaves the Driver's
+return (208°/s) as the limit on counter-steer: the wheels' 2× is in the sim and its tests but **not
+yet felt**. Gabriel's call: tune the tyre so a weave stays under 10° with a faster wheel, or loosen the
+weave test. Card DSM-16 is in review with 3 checks and says so.
+
 ## 2026-11-30
 
 Grilled the remaster of Car_game (the 2D drift sim) into Drift Sim: 3D, TypeScript, three.js and
diff --git a/brain/now.md b/brain/now.md
index 95f6d2d..24e0944 100644
--- a/brain/now.md
+++ b/brain/now.md
@@ -1,6 +1,6 @@
 # Now
 
-_Updated 2026-11-30._
+_Updated 2026-12-01._
 
 The board is **Drift-sim** on SilkBoards (key `DSM`, Silk Web Games); the work's status lives on its
 cards and plans, and this page keeps the few lines.
@@ -12,6 +12,11 @@ cards and plans, and this page keeps the few lines.
 of lock, counter-steer and spin-catch assists on the inputs, about 15 knobs, written so a Roblox sim
 can copy it. Cards DSM-12 (Gabriel's feel test first) to DSM-18; DSM-7 waits on them.
 
+**DSM-16 in review, 2026-12-01 (branch `claude/dsm-16-steering-919d77`, not pushed):** 52° of lock,
+front wheels at 260°/s and 2× for counter-steer or back to centre. The 2× is not yet felt: the
+Driver's wheel return (4 locks/s) limits it, because faster breaks the weave test on DSM-14's tyre.
+Open for Gabriel: tune the tyre or loosen that test.
+
 **Normal driving tuned on `main` (16fa977):** steering that narrows with speed, tyres with a real peak
 (about 10° of slip angle, 0.15 slip ratio), more load sensitivity, 0.65 of the sideways weight on the
 front so the car understeers at the limit, brakes at about 0.85 g, engine braking, throttle blips.
```
