//! Capture the window under every kit, light and dark, as PNGs.
//!
//!   cargo run --example capture -- <outdir>
//!
//! The pixels are the window's own content view rendered in process by
//! Aluminium's test kit (no screen recording), so this needs a session in
//! which AppKit can create a window. It writes
//! `<outdir>/<language>-<purpose>.<light|dark>.png`.

use std::path::PathBuf;
use std::time::Duration;

use aluminium::inspect::BackendTestDriver;
use aluminium::WindowId;
use aluminium_sample::kits::{kit_index, KIT_FILES, LANGUAGES, PURPOSES};
use aluminium_sample::{app, State};
use aluminium_testkit::native::{launch_production, steady_for_capture};
use aluminium_testkit::TestDriverExt;

/// How long the event loop may run after a change before the capture.
const SETTLE: Duration = Duration::from_millis(400);

/// (file suffix, index into `settings::APPEARANCES`).
const APPEARANCES: [(&str, usize); 2] = [("light", 1), ("dark", 2)];

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let out = PathBuf::from(std::env::args().nth(1).ok_or("usage: capture <outdir>")?);
    let state = State::new()?;
    let mut driver = launch_production(app(state))?;
    steady_for_capture(&mut driver);
    for (suffix, appearance) in APPEARANCES {
        state.appearance.set(appearance);
        for language in 0..LANGUAGES.len() {
            for purpose in 0..PURPOSES.len() {
                state.choose(language, purpose);
                driver.pump(SETTLE);
                let id = KIT_FILES[kit_index(language, purpose)].id;
                let path = out.join(format!("{id}.{suffix}.png"));
                // The test kit's capture, not the backend driver's of the same name.
                TestDriverExt::capture(&mut driver, WindowId(1))?.save(&path)?;
                println!("wrote {}", path.display());
            }
        }
    }
    Ok(())
}
