//! The product end of the range: the line's settings, as a semantic
//! `Form`. The theme's idiom decides how it is presented (grouped rows on a
//! page), so nothing here places a label or sizes a row.

use aluminium::controls::Segmented;
use aluminium::prelude::*;

use crate::kits::KIT_FILES;
use crate::State;

pub const SHIFTS: [&str; 3] = ["Day", "Swing", "Night"];
pub const APPEARANCES: [&str; 3] = ["Auto", "Light", "Dark"];

/// Which tier draws the controls: the kit's own themed controls, or the
/// platform's native ones (which take the kit's colours and type only).
pub const TIERS: [&str; 2] = ["Kit", "Platform"];

/// The high-temperature limit's range, in °C.
const LIMIT_RANGE: (f64, f64) = (180.0, 280.0);

/// The alarm volume's range, in percent.
const VOLUME_RANGE: (f64, f64) = (0.0, 100.0);

/// The settings an operator keeps.
#[derive(Clone, Copy)]
pub struct Prefs {
    pub operator: Signal<String>,
    /// An index into [`SHIFTS`].
    pub shift: Signal<usize>,
    pub audible: Signal<bool>,
    /// Alarm volume, percent.
    pub volume: Signal<f64>,
    /// High-temperature alarm limit, °C.
    pub limit: Signal<f64>,
    pub confirm_stop: Signal<bool>,
}

impl Default for Prefs {
    fn default() -> Self {
        Self::new()
    }
}

impl Prefs {
    pub fn new() -> Self {
        Self {
            operator: signal("M. Okafor".to_string()),
            shift: signal(0),
            audible: signal(true),
            volume: signal(70.0),
            limit: signal(240.0),
            confirm_stop: signal(true),
        }
    }
}

/// The settings pane.
pub fn pane(state: State) -> View {
    let prefs = state.prefs;
    VStack::new()
        .spacing(Space::Group)
        .child(
            VStack::new()
                .spacing(Space::Xxs)
                .child(Text::new("Line settings").text_style(TextRole::Title2))
                .child(
                    Text::new("Changes apply at once.")
                        .text_style(TextRole::Footnote)
                        .color(ColorToken::SecondaryLabel),
                ),
        )
        .child(
            Form::new()
                .section(operator(prefs))
                .section(alarms(state))
                .section(display(state)),
        )
        .into()
}

fn operator(prefs: Prefs) -> Section {
    Section::new("Operator")
        .field(
            Field::new("Name", move || {
                TextInput::new()
                    .bind(prefs.operator)
                    .placeholder("Operator on shift")
                    .test_id("prefs.operator")
            })
            .required(true)
            .error_with(move || {
                prefs
                    .operator
                    .with(|name| name.trim().is_empty())
                    .then(|| "Enter the operator on shift.".to_string())
            }),
        )
        .field(Field::new("Shift", move || {
            Select::new(SHIFTS).bind(prefs.shift).test_id("prefs.shift")
        }))
}

fn alarms(state: State) -> Section {
    let prefs = state.prefs;
    let (limit_min, limit_max) = LIMIT_RANGE;
    let (volume_min, volume_max) = VOLUME_RANGE;
    Section::new("Alarms")
        .footer("Alarms are logged whether or not they sound.")
        .field(
            Field::new("High-temperature limit", move || {
                HStack::new()
                    .spacing(Space::Related)
                    .align(Align::Center)
                    .child(
                        NumberInput::new(limit_min, limit_max)
                            .step(5.0)
                            .bind(prefs.limit)
                            .test_id("prefs.limit"),
                    )
                    .child(Text::new("°C").color(ColorToken::SecondaryLabel))
            })
            .help("The melt alarm trips at this temperature."),
        )
        .field(Field::toggle("Audible alarm", prefs.audible))
        .field(Field::new("Volume", move || {
            HStack::new()
                .spacing(Space::Control)
                .align(Align::Center)
                .child(
                    Slider::new(volume_min, volume_max)
                        .bind(prefs.volume)
                        .enabled(move || prefs.audible.get())
                        .test_id("prefs.volume")
                        .grow(),
                )
                .child(
                    Text::dynamic(move || format!("{:.0} %", prefs.volume.get()))
                        .font_family(FontFamily::MonoDigits)
                        .color(ColorToken::SecondaryLabel),
                )
        }))
        .field(
            Field::toggle("Confirm before stopping", prefs.confirm_stop)
                .help("Ask before Stop Line stops the screw."),
        )
}

fn display(state: State) -> Section {
    Section::new("Display")
        .footer(
            "Kit draws Aluminium's themed controls from the kit. Platform keeps the \
             system's own controls, which take only the kit's colours and type.",
        )
        .field(Field::new("Appearance", move || {
            HStack::new().child(
                Segmented::new(APPEARANCES)
                    .bind(state.appearance)
                    .a11y_label("Appearance")
                    .test_id("display.appearance"),
            )
        }))
        .field(Field::new("Controls", move || {
            HStack::new().child(
                Segmented::new(TIERS)
                    .selected(move || state.tier.get())
                    .on_select(move |tier| state.choose_tier(tier))
                    .a11y_label("Controls")
                    .test_id("display.controls"),
            )
        }))
        .content(LabeledContent::new("Kit file", move || {
            Text::dynamic(move || KIT_FILES[state.kit_index()].file.to_string())
                .color(ColorToken::SecondaryLabel)
                .test_id("display.kit-file")
        }))
}
