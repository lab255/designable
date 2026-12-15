//! The machine end of the range: a panel for "Line 4", a pipe extruder.
//!
//! It follows the design language's rules for machine interfaces
//! (`docs/DESIGN_LANGUAGE.md` §7) as far as native widgets go: values are
//! data (tabular digits, units secondary), state is a glyph, a word and a
//! colour, status colours appear only for live state, and stopping the line
//! asks first.

use aluminium::components::layout::{Grid, GridColumn, GridItem};
use aluminium::components::shell::{Alert, AlertAction};
use aluminium::prelude::*;
use aluminium::theme::MetricToken;

/// The batch on the line.
const BATCH: &str = "Batch 2417 · HDPE pipe, 110 mm";

/// The batch's size, in kilograms.
const BATCH_KG: f64 = 2000.0;

/// The setpoint's range, in °C: the barrel zones of an HDPE extruder.
pub const SETPOINT_RANGE: (f64, f64) = (160.0, 260.0);

/// The operating modes, and the screw speed each runs at, in rpm.
pub const MODES: [&str; 3] = ["Manual", "Automatic", "Purge"];
const MODE_SPEED: [f64; 3] = [45.0, 62.0, 20.0];

/// How often the simulated process moves, in milliseconds.
const TICK_MS: u64 = 500;

/// The share of the way to its target a value moves each tick.
const TEMPERATURE_RATE: f64 = 0.15;
const SPEED_RATE: f64 = 0.3;

/// Melt pressure (bar) and motor load (%) per rpm, and output (kg) per rpm
/// and tick: a plausible plant, not a model of one.
const BAR_PER_RPM: f64 = 2.4;
const LOAD_PER_RPM: f64 = 1.15;
const KG_PER_RPM_TICK: f64 = 0.02;

/// Closer than this, a value has arrived: it stops changing, so a settled
/// line updates nothing.
const SETTLED: f64 = 0.05;

/// The line's state: what the operator sets and what the process reports.
#[derive(Clone, Copy)]
pub struct Line {
    pub running: Signal<bool>,
    /// The guard interlock: `true` is closed (safe to run).
    pub interlock: Signal<bool>,
    /// An index into [`MODES`].
    pub mode: Signal<usize>,
    /// Barrel temperature setpoint, °C.
    pub setpoint: Signal<f64>,
    /// Melt temperature, °C.
    pub temperature: Signal<f64>,
    /// Screw speed, rpm.
    pub speed: Signal<f64>,
    /// Output so far in this batch, kg.
    pub produced: Signal<f64>,
}

/// What the line is doing, for the status badge.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Status {
    Running,
    Stopped,
    InterlockOpen,
    Complete,
}

impl Status {
    /// The word the badge shows (state is never colour alone).
    pub fn title(self) -> &'static str {
        match self {
            Status::Running => "Running",
            Status::Stopped => "Stopped",
            Status::InterlockOpen => "Interlock open",
            Status::Complete => "Batch complete",
        }
    }

    /// The badge's glyph, its colour, and the surface behind it. A stopped
    /// line is not an alarm, so it takes no status colour.
    fn look(self) -> (Icon, ColorToken, ColorToken) {
        match self {
            Status::Running => (
                Icon::Play,
                ColorToken::Success,
                ColorToken::SuccessBackground,
            ),
            Status::Stopped => (
                Icon::Stop,
                ColorToken::SecondaryLabel,
                ColorToken::ControlBackground,
            ),
            Status::InterlockOpen => (
                Icon::Warning,
                ColorToken::Danger,
                ColorToken::DangerBackground,
            ),
            Status::Complete => (Icon::Check, ColorToken::Info, ColorToken::InfoBackground),
        }
    }
}

impl Default for Line {
    fn default() -> Self {
        Self::new()
    }
}

impl Line {
    /// A line part-way through its batch, running in automatic.
    pub fn new() -> Self {
        Self {
            running: signal(true),
            interlock: signal(true),
            mode: signal(1),
            setpoint: signal(215.0),
            temperature: signal(214.6),
            speed: signal(MODE_SPEED[1]),
            produced: signal(1240.0),
        }
    }

    pub fn status(self) -> Status {
        if !self.interlock.get() {
            Status::InterlockOpen
        } else if self.running.get() {
            Status::Running
        } else if self.produced.get() >= BATCH_KG {
            Status::Complete
        } else {
            Status::Stopped
        }
    }

    /// Whether Start would do anything: guard closed, stopped, batch open.
    pub fn can_start(self) -> bool {
        self.interlock.get() && !self.running.get() && self.produced.get() < BATCH_KG
    }

    pub fn start(self) {
        if untrack(|| self.can_start()) {
            self.running.set(true);
        }
    }

    pub fn stop(self) {
        self.running.set(false);
    }

    /// One step of the simulated process: the melt follows the setpoint,
    /// the screw follows the mode, and a running line makes pipe.
    pub fn tick(self) {
        batch(|| {
            approach(
                self.temperature,
                self.setpoint.get_untracked(),
                TEMPERATURE_RATE,
            );
            let running = self.running.get_untracked();
            let target = if running {
                MODE_SPEED[self.mode.get_untracked().min(MODES.len() - 1)]
            } else {
                0.0
            };
            approach(self.speed, target, SPEED_RATE);
            if running {
                let made = self.speed.get_untracked() * KG_PER_RPM_TICK;
                let total = (self.produced.get_untracked() + made).min(BATCH_KG);
                self.produced.set(total);
                if total >= BATCH_KG {
                    self.running.set(false);
                }
            }
        });
    }

    /// Run the process while the window is open, and trip the line when
    /// the guard opens. Call while building the window.
    pub fn run(self) {
        effect(move || {
            if !self.interlock.get() {
                self.running.set(false);
            }
        });
        // Detached: the timer lives as long as the window's scope.
        interval(TICK_MS, move || self.tick()).detach();
    }
}

/// Move `value` a share of the way to `target`, and onto it once close.
fn approach(value: Signal<f64>, target: f64, rate: f64) {
    let now = value.get_untracked();
    if now == target {
        return;
    }
    let next = now + (target - now) * rate;
    value.set(if (target - next).abs() < SETTLED {
        target
    } else {
        next
    });
}

/// Stop the line, asking first when the operator wants to be asked: a
/// physical action is never a single press (§7).
fn request_stop(line: Line, confirm: Signal<bool>) {
    if !confirm.get_untracked() {
        line.stop();
        return;
    }
    Alert::new("Stop Line 4?")
        .message("The screw stops with melt in the barrel. Purge before the next start.")
        .action(AlertAction::destructive("Stop Line"))
        .action(AlertAction::cancel())
        .on_choose(move |choice| {
            // The actions as declared: 0 is Stop Line.
            if choice == Some(0) {
                line.stop();
            }
        })
        .show();
}

/// The panel: status, alarm, readouts, batch progress, setpoints, actions.
pub fn panel(line: Line, limit: Signal<f64>, confirm_stop: Signal<bool>) -> View {
    VStack::new()
        .spacing(Space::Group)
        .child(heading(line))
        .child(alarm(line))
        .child(readouts(line))
        .child(
            ProgressView::tracking(move || line.produced.get())
                .range(0.0, BATCH_KG)
                .label("Batch progress")
                .value_label_with(move || {
                    format!("{:.0} of {BATCH_KG:.0} kg", line.produced.get().floor())
                }),
        )
        .child(setpoints(line, limit))
        .child(actions(line, confirm_stop))
        .into()
}

fn heading(line: Line) -> View {
    let status = memo(move || line.status());
    Row::new()
        .gap(Space::Control)
        .align(Align::Center)
        .child(
            VStack::new()
                .spacing(Space::Xxs)
                .grow()
                .child(Text::new("Line 4 extruder").text_style(TextRole::Title2))
                .child(
                    Text::new(BATCH)
                        .text_style(TextRole::Footnote)
                        .color(ColorToken::SecondaryLabel),
                ),
        )
        // The badge is rebuilt when the status changes (four small
        // widgets), so each status has plain static colours.
        .child(Dyn::new(move || badge(status.get())))
        .into()
}

/// The status as a glyph, a word and a colour, in that order of robustness.
fn badge(status: Status) -> View {
    let (glyph, color, background) = status.look();
    Surface::new()
        .background(background)
        .border_color(color)
        .border_width(MetricToken::StrokeRegular)
        .corner_radius(MetricToken::RadiusSmall)
        .padding((Space::Sm, Space::Xs))
        .a11y_label(format!("Line status: {}", status.title()))
        .test_id("line.status")
        .child(
            Row::new()
                .gap(Space::Xs)
                .align(Align::Center)
                .child(icon(glyph).color(color))
                .child(
                    Text::new(status.title())
                        .text_style(TextRole::Callout)
                        .color(ColorToken::Label),
                ),
        )
        .into()
}

/// The alarm banner: there only while the guard is open.
fn alarm(line: Line) -> View {
    Column::new()
        .hidden(move || line.interlock.get())
        .child(
            Banner::new(Severity::Error, "Guard interlock open")
                .message("The line has stopped. Close the guard to enable Start."),
        )
        .into()
}

/// One readout: a caption, the value in tabular digits, and its unit.
fn readout(
    label: &'static str,
    unit: &'static str,
    id: &'static str,
    value: impl Fn() -> String + 'static,
) -> View {
    Group::untitled()
        .spacing(Space::Xxs)
        .child(
            Text::new(label)
                .text_style(TextRole::Footnote)
                .color(ColorToken::SecondaryLabel),
        )
        .child(
            HStack::new()
                .spacing(Space::Xs)
                .child(
                    Text::dynamic(value)
                        .text_style(TextRole::Title1)
                        // After `text_style`, so the role keeps its size and
                        // weight: digits that do not move as they change.
                        .font_family(FontFamily::MonoDigits)
                        .test_id(id),
                )
                .child(
                    Text::new(unit)
                        .text_style(TextRole::Callout)
                        .color(ColorToken::SecondaryLabel),
                ),
        )
        .into()
}

fn readouts(line: Line) -> View {
    let cell = |view: View| GridItem::new(view).align(Align::Stretch);
    Grid::new()
        .columns([GridColumn::fill(), GridColumn::fill()])
        .row([
            cell(readout(
                "Melt temperature",
                "°C",
                "line.temperature",
                move || format!("{:.1}", line.temperature.get()),
            )),
            cell(readout("Screw speed", "rpm", "line.speed", move || {
                format!("{:.0}", line.speed.get())
            })),
        ])
        .row([
            cell(readout(
                "Melt pressure",
                "bar",
                "line.pressure",
                move || format!("{:.0}", line.speed.get() * BAR_PER_RPM),
            )),
            cell(readout("Motor load", "%", "line.load", move || {
                format!("{:.0}", line.speed.get() * LOAD_PER_RPM)
            })),
        ])
        .into()
}

fn setpoints(line: Line, limit: Signal<f64>) -> View {
    let (min, max) = SETPOINT_RANGE;
    Form::new()
        .section(
            Section::new("Setpoints")
                .field(
                    Field::new("Barrel temperature", move || {
                        HStack::new()
                            .spacing(Space::Related)
                            .align(Align::Center)
                            .child(
                                NumberInput::new(min, max)
                                    .step(1.0)
                                    .bind(line.setpoint)
                                    .test_id("line.setpoint"),
                            )
                            .child(Text::new("°C").color(ColorToken::SecondaryLabel))
                    })
                    .error_with(move || {
                        let limit = limit.get();
                        (line.setpoint.get() >= limit)
                            .then(|| format!("At or above the high limit of {limit:.0} °C."))
                    }),
                )
                .field(Field::new("Mode", move || {
                    Select::new(MODES).bind(line.mode).test_id("line.mode")
                }))
                .field(
                    Field::toggle("Guard interlock", line.interlock)
                        .help("Closed when on. Opening it stops the line."),
                ),
        )
        .into()
}

fn actions(line: Line, confirm_stop: Signal<bool>) -> View {
    HStack::new()
        .spacing(Space::Button)
        .align(Align::Center)
        .child(
            Button::new("Stop Line…")
                .role(ButtonRole::Destructive)
                .enabled(move || line.running.get())
                .on_click(move || request_stop(line, confirm_stop))
                .test_id("line.stop"),
        )
        .child(Spacer::new())
        .child(
            Button::new("Start Line")
                .button_style(ButtonStyle::Prominent)
                .enabled(move || line.can_start())
                .on_click(move || line.start())
                .test_id("line.start"),
        )
        .into()
}
