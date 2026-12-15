//! The app, headless: the dials re-theme it in place, every control has a
//! name, the machine's interlock and stop confirmation behave, and under
//! every kit nothing is clipped, runs off the window, or is drawn below its
//! contrast minimum.

use aluminium::headless::HeadlessUi;
use aluminium::prelude::*;
use aluminium::{WidgetId, WidgetKind, WindowId};
use aluminium_sample::kits::{kit_index, KIT_FILES, LANGUAGES, PURPOSES};
use aluminium_sample::{app, kits, ui, State};
use aluminium_testkit::polish::{
    contrast_in_layout, mount_with, no_clipped_text, MountOptions, Preset,
};

const WINDOW: WindowId = WindowId(1);

/// The window's default and minimum sizes (`aluminium_sample::app`).
const DEFAULT: (f32, f32) = (1120.0, 800.0);
const MINIMUM: (f32, f32) = (720.0, 560.0);

fn launch() -> (HeadlessUi, State) {
    let state = State::new().expect("every kit parses");
    let mut ui = HeadlessUi::new(app(state));
    ui.flush();
    (ui, state)
}

fn dials() -> impl Iterator<Item = (usize, usize)> {
    (0..LANGUAGES.len()).flat_map(|l| (0..PURPOSES.len()).map(move |p| (l, p)))
}

fn by_test_id(ui: &HeadlessUi, id: &str) -> WidgetId {
    ui.find_by_test_id(id)
        .unwrap_or_else(|| panic!("a widget with test id {id:?}"))
}

#[test]
fn turning_a_dial_rethemes_in_place_and_every_control_has_a_name() {
    let (mut ui, state) = launch();
    let widgets = ui.widgets.len();
    for (language, purpose) in dials() {
        state.choose(language, purpose);
        ui.flush();
        let file = &KIT_FILES[kit_index(language, purpose)];
        let name = format!("{} {}", LANGUAGES[language], PURPOSES[purpose]);
        assert_eq!(ui.widget(by_test_id(&ui, "kit.name")).text, name);
        assert_eq!(ui.widget(by_test_id(&ui, "kit.summary")).text, file.summary);
        assert_eq!(
            ui.widget(by_test_id(&ui, "display.kit-file")).text,
            file.file
        );
        assert_eq!(state.theme.with_untracked(|t| t.name.to_string()), name);
        // A kit-to-kit switch patches props and frames: same widgets.
        assert_eq!(ui.widgets.len(), widgets, "{name} rebuilt the window");
        assert_eq!(ui.unlabeled_interactive(), Vec::new(), "{name}");
    }
}

#[test]
fn the_platform_tier_swaps_the_controls_and_keeps_their_values() {
    let (mut ui, state) = launch();
    let themed_switches = count(&ui, WidgetKind::Switch);
    state.line.setpoint.set(221.0);
    state.choose_tier(1);
    ui.flush();
    assert_eq!(
        state.theme.with_untracked(|t| t.control_style),
        ControlStyle::Native
    );
    // The kit's switches are compositions; the platform's are widgets.
    assert!(count(&ui, WidgetKind::Switch) > themed_switches);
    assert_eq!(ui.widget(by_test_id(&ui, "line.setpoint")).value, 221.0);
    assert_eq!(ui.unlabeled_interactive(), Vec::new());
    state.choose_tier(0);
    ui.flush();
    assert_eq!(count(&ui, WidgetKind::Switch), themed_switches);
}

/// Click the control with test id `id`: a native button, or the themed
/// tier's clickable surface.
fn click(ui: &mut HeadlessUi, id: &str) {
    let id = by_test_id(ui, id);
    ui.click_id(id);
}

fn count(ui: &HeadlessUi, kind: WidgetKind) -> usize {
    ui.widgets.values().filter(|w| w.kind == kind).count()
}

#[test]
fn opening_the_guard_stops_the_line_and_shows_the_alarm() {
    let (mut ui, state) = launch();
    let alarm = ui.find_by_text("Guard interlock open").expect("the alarm");
    assert!(ui.is_hidden(alarm));
    assert!(state.line.running.get_untracked());

    state.line.interlock.set(false);
    ui.flush();
    assert!(!state.line.running.get_untracked());
    assert!(!ui.is_hidden(alarm));
    assert!(ui.has_text("Interlock open"));
    assert!(!untrack(|| state.line.can_start()));

    state.line.interlock.set(true);
    ui.flush();
    assert!(ui.is_hidden(alarm));
    assert!(untrack(|| state.line.can_start()));
    click(&mut ui, "line.start");
    assert!(state.line.running.get_untracked());
}

#[test]
fn stopping_the_line_asks_first() {
    let (mut ui, state) = launch();
    click(&mut ui, "line.stop");
    let (id, alert) = ui.only_alert();
    assert_eq!(alert.title, "Stop Line 4?");
    let cancel = alert.buttons.iter().position(|b| b.title == "Cancel");
    ui.complete_alert(id, cancel);
    assert!(
        state.line.running.get_untracked(),
        "Cancel keeps it running"
    );

    click(&mut ui, "line.stop");
    let (id, alert) = ui.only_alert();
    let stop = alert.buttons.iter().position(|b| b.title == "Stop Line");
    assert_eq!(alert.buttons[stop.unwrap()].role, ButtonRole::Destructive);
    ui.complete_alert(id, stop);
    assert!(!state.line.running.get_untracked());

    // With the confirmation off, Stop Line stops at once.
    state.line.start();
    state.prefs.confirm_stop.set(false);
    ui.flush();
    click(&mut ui, "line.stop");
    assert!(ui.alerts.is_empty());
    assert!(!state.line.running.get_untracked());
}

#[test]
fn the_process_follows_the_setpoint_and_finishes_its_batch() {
    let (mut ui, state) = launch();
    state.line.setpoint.set(230.0);
    // Ten simulated minutes: long enough to settle and to finish the batch.
    ui.advance_timers(600_000);
    ui.flush();
    assert_eq!(state.line.temperature.get_untracked(), 230.0);
    assert!(!state.line.running.get_untracked());
    assert!(ui.has_text("Batch complete"));
    assert_eq!(ui.widget(by_test_id(&ui, "line.speed")).text, "0");
}

/// Every visible widget is inside the window's width, under every kit, at
/// the default and the minimum window size. (Height may scroll.)
#[test]
fn nothing_runs_off_the_window_under_any_kit() {
    let (mut ui, state) = launch();
    let mut failures = Vec::new();
    for (language, purpose) in dials() {
        state.choose(language, purpose);
        for (width, height) in [DEFAULT, MINIMUM] {
            ui.resize(WINDOW, width, height);
            ui.flush();
            for (id, widget) in &ui.widgets {
                if ui.is_hidden(*id) || !widget.has_frame {
                    continue;
                }
                let frame = ui.absolute_frame(*id);
                if frame.x < -0.5 || frame.x + frame.width > width + 0.5 {
                    failures.push(format!(
                        "{} at {width}x{height}: {:?} {:?} spans x {}..{}",
                        KIT_FILES[kit_index(language, purpose)].id,
                        widget.kind,
                        widget.text,
                        frame.x,
                        frame.x + frame.width
                    ));
                }
            }
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

/// The testkit's polish assertions on the laid-out window under every kit:
/// no label is clipped (also at 200% text at the default size), and every
/// label meets its contrast minimum on what it is drawn on, in light and
/// dark.
#[test]
fn no_text_is_clipped_and_every_label_has_contrast_under_any_kit() {
    let all = kits::load().expect("every kit parses");
    let mut failures = Vec::new();
    for (language, purpose) in dials() {
        let index = kit_index(language, purpose);
        for size in [DEFAULT, MINIMUM] {
            let state = State::new().expect("every kit parses");
            state.choose(language, purpose);
            let options = MountOptions::new(Preset::MacOS, size).theme(all[index].build());
            let layout = mount_with(options, move || ui(state));
            for violation in no_clipped_text(&layout)
                .into_iter()
                .chain(contrast_in_layout(&layout))
            {
                failures.push(format!(
                    "{} at {}x{}: {violation}",
                    KIT_FILES[index].id, size.0, size.1
                ));
            }
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}
