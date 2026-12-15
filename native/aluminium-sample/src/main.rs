//! Run natively:            cargo run
//! Check the kits:          cargo run -- --check
//! Validate without a GUI:  ALUMINIUM_HEADLESS=1 cargo run

use std::process::ExitCode;

use aluminium::prelude::*;
use aluminium_sample::{app, kits, State};

fn main() -> Result<ExitCode, Box<dyn std::error::Error>> {
    match std::env::args().nth(1).as_deref() {
        None => {}
        // Load, build and validate all six kits; no window.
        Some("--check") => {
            return Ok(if kits::print_check(&kits::check()?) {
                ExitCode::SUCCESS
            } else {
                ExitCode::FAILURE
            });
        }
        Some(other) => {
            eprintln!("unknown argument {other:?}\nusage: aluminium-sample [--check]");
            return Ok(ExitCode::from(2));
        }
    }
    app(State::new()?).run()?;
    Ok(ExitCode::SUCCESS)
}
