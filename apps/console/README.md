# North Works and Parcel Room

From the workspace root, source `env.sh` and build the published package with
`(cd packages/design && node scripts/build.mjs)`. In `apps/console`, run
`bun run dev` or `bun run e2e`. The tests use `ABLE_CHROMIUM` when set and
save their screen captures in `.cache/console-tests` at the workspace root.

## Line 4

Open `/`, then Unit → Acknowledge → Adjust outlet setpoint. Enter 65, confirm
the draft, arm the request and press Apply. The simulation starts at 08:17:00
and moves by at most 1 °C each second in auto. Above 68 °C it raises a new
alarm. Acknowledgement records the response. Returning within limits clears it.

Use `/support/simulation` to change the display scheme, simulate signal failure, disconnect, or switch
roles. Supervisors can change mode in `/device` and shelve an alarm for ten
simulated minutes with a reason in `/unit`. Use `/support` for changeover and shift handover,
`/support/events` for events, and `/support/alarms` for the alarm history.
The plant, log, procedure and saved handover survive reload in session storage.
Start a fresh browser session for a fresh shift.

## Parcel Room

Open `/kiosk` and use **481206**. Use the keypad or type or paste the code.
The locker and receipt routes require progress in this pickup. Refreshing a
protected step returns to code entry. Help simulates a call to the desk.
Choose “Door did not open” to retry a guarded opening. After 90 idle seconds,
the idle screen offers unlimited two-minute extensions.
Timeout and cancellation clear the code.

Tab and Shift+Tab move between actions. Enter or Space activates buttons.
Escape disarms guarded controls. Both samples are local simulations with
no physical controller, identity service or live dispatch. Append
`?scheme=dark&language=friendly&purpose=machine` to preview a kit.
