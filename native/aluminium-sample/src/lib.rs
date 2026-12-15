//! The able design kits on native widgets.
//!
//! `@able.online/design` describes a look with two dials, language
//! (technical or friendly) and purpose (marketing, product or machine), and
//! exports each of the six combinations as an Aluminium kit
//! (`native/kits/*.kit.toml`). This app loads those files and themes itself
//! with whichever the dials choose: `DesignKit::from_toml(..)?.build()`
//! into the app's `Signal<Theme>`. Turning a dial patches the widgets in
//! place; nothing in the window is written against a particular kit.
//!
//! The content covers both ends of the range: a machine panel for an
//! extruder ([`machine`]) and its settings as a semantic form
//! ([`settings`]).

pub mod kits;
pub mod machine;
pub mod settings;

use aluminium::components::layout::{Grid, GridCollapse, GridColumn, GridItem, PageWidth};
use aluminium::components::shell::StatusBar;
use aluminium::controls::Segmented;
use aluminium::prelude::*;
use aluminium::theme::{DesignKit, KitError, KitWarning};

use kits::{kit_index, KIT_FILES, LANGUAGES, PURPOSES};

/// The dials the app opens with: the machine panel's own kit.
const START: (usize, usize) = (0, 2);

/// The app's state: the dials, the theme they choose, and the content's.
#[derive(Clone, Copy)]
pub struct State {
    /// Every kit in [`KIT_FILES`], parsed once at launch and kept for the
    /// life of the process.
    kits: &'static [DesignKit],
    /// An index into [`LANGUAGES`].
    pub language: Signal<usize>,
    /// An index into [`PURPOSES`].
    pub purpose: Signal<usize>,
    /// An index into [`settings::TIERS`].
    pub tier: Signal<usize>,
    /// An index into [`settings::APPEARANCES`].
    pub appearance: Signal<usize>,
    /// The app's theme: the chosen kit, built.
    pub theme: Signal<Theme>,
    pub line: machine::Line,
    pub prefs: settings::Prefs,
}

impl State {
    /// Parse the kits and build the first theme. Fails only if an exported
    /// file is not a kit.
    pub fn new() -> Result<Self, KitError> {
        let kits: &'static [DesignKit] = Box::leak(kits::load()?.into_boxed_slice());
        let (language, purpose) = START;
        Ok(Self {
            kits,
            language: signal(language),
            purpose: signal(purpose),
            tier: signal(0),
            appearance: signal(0),
            theme: signal(kits[kit_index(language, purpose)].build()),
            line: machine::Line::new(),
            prefs: settings::Prefs::new(),
        })
    }

    /// The chosen kit's index in [`KIT_FILES`] (tracked).
    pub fn kit_index(self) -> usize {
        kit_index(self.language.get(), self.purpose.get())
    }

    /// Turn the dials.
    pub fn choose(self, language: usize, purpose: usize) {
        batch(|| {
            self.language.set(language);
            self.purpose.set(purpose);
            self.retheme();
        });
    }

    /// Choose who draws the controls (an index into [`settings::TIERS`]).
    pub fn choose_tier(self, tier: usize) {
        batch(|| {
            self.tier.set(tier);
            self.retheme();
        });
    }

    /// Build the chosen kit into the app's theme. A kit's theme asks for
    /// the themed tier (`ControlStyle::Themed`), which is what shows the
    /// kit's radius, stroke, control height and focus ring; the Platform
    /// choice keeps the kit and asks for the native controls instead.
    fn retheme(self) {
        let kit = &self.kits[untrack(|| self.kit_index())];
        let theme = kit.build();
        self.theme.set(match self.tier.get_untracked() {
            0 => theme,
            _ => theme.with_control_style(ControlStyle::Native),
        });
    }
}

/// The app. Public so the tests can run exactly this app headlessly.
pub fn app(state: State) -> App {
    App::new()
        .name("Able Kits")
        .window(
            Window::new("Line 4", move || ui(state))
                // Window sizes are the app's choice: wide enough for the
                // panel and the settings side by side, and no narrower than
                // the dials in the roomiest kit.
                .size(1120.0, 800.0)
                .min_size(720.0, 560.0),
        )
        .theme(state.theme)
}

/// The window's content.
pub fn ui(state: State) -> View {
    let set_appearance = use_appearance_setter();
    effect(move || {
        set_appearance(match state.appearance.get() {
            1 => WindowAppearance::Light,
            2 => WindowAppearance::Dark,
            _ => WindowAppearance::System,
        })
    });
    state.line.run();

    Column::new()
        .grow()
        .child(switcher(state))
        .child(Divider::new())
        .child(content(state))
        .child(status_bar(state))
        .into()
}

/// The kit switcher: the chosen kit's name and purpose, and the two dials.
/// Where the window is too narrow for the name beside the dials, the dials
/// move under it.
fn switcher(state: State) -> View {
    let name = VStack::new()
        .spacing(Space::Xxs)
        .child(
            Text::dynamic(move || state.theme.with(|theme| theme.name.to_string()))
                .text_style(TextRole::Headline)
                .test_id("kit.name"),
        )
        .child(
            Text::dynamic(move || KIT_FILES[state.kit_index()].summary.to_string())
                .text_style(TextRole::Footnote)
                .color(ColorToken::SecondaryLabel)
                .test_id("kit.summary"),
        );
    let language = move |language| state.choose(language, state.purpose.get_untracked());
    let purpose = move |purpose| state.choose(state.language.get_untracked(), purpose);
    let dials = Row::new()
        .gap(Space::Group)
        .child(dial(
            "Language",
            "kit.language",
            &LANGUAGES,
            state.language,
            language,
        ))
        .child(dial(
            "Purpose",
            "kit.purpose",
            &PURPOSES,
            state.purpose,
            purpose,
        ));
    Grid::new()
        .padding((Space::WindowMargin, Space::Md))
        .columns([GridColumn::fill(), GridColumn::fit()])
        .column_spacing(Space::Group)
        .row_spacing(Space::Md)
        .collapse(GridCollapse::Stack)
        .row([
            GridItem::new(name).align(Align::Center),
            GridItem::new(dials).align(Align::Center),
        ])
        .into()
}

/// One dial: a caption over a segmented control.
fn dial(
    label: &'static str,
    id: &'static str,
    items: &'static [&'static str],
    value: Signal<usize>,
    choose: impl Fn(usize) + 'static,
) -> View {
    VStack::new()
        .spacing(Space::Related)
        .child(
            Text::new(label)
                .text_style(TextRole::Caption)
                .color(ColorToken::SecondaryLabel),
        )
        .child(
            Segmented::new(items.iter().copied())
                .selected(move || value.get())
                .on_select(choose)
                .a11y_label(label)
                .test_id(id),
        )
        .into()
}

/// The panel beside the settings, or above them where the window is too
/// narrow for both: the grid stacks on its own width, and no widget is
/// rebuilt when it does.
fn content(state: State) -> View {
    let pane = |view: View| GridItem::new(view).align(Align::Start);
    Page::new()
        .width(PageWidth::Full)
        .child(
            Grid::new()
                .columns([GridColumn::fill(), GridColumn::fill()])
                .column_spacing(Space::Xl)
                .row_spacing(Space::Xl)
                .collapse(GridCollapse::Stack)
                .row([
                    pane(machine::panel(
                        state.line,
                        state.prefs.limit,
                        state.prefs.confirm_stop,
                    )),
                    pane(settings::pane(state)),
                ]),
        )
        .into()
}

/// What the status bar says about `warnings`: the contrast result leading,
/// the count of everything else trailing.
pub fn status_text(warnings: &[KitWarning]) -> (String, String) {
    let contrast = warnings
        .iter()
        .filter(|w| matches!(w, KitWarning::Contrast(_)))
        .count();
    let leading = match contrast {
        0 => "✓ No contrast issues".to_string(),
        1 => "1 contrast issue".to_string(),
        n => format!("{n} contrast issues"),
    };
    let trailing = match warnings.len() - contrast {
        0 => String::new(),
        1 => "1 other warning".to_string(),
        n => format!("{n} other warnings"),
    };
    (leading, trailing)
}

/// `DesignKit::validate()` for the chosen kit, live.
fn status_bar(state: State) -> View {
    let text = memo(move || status_text(&state.kits[state.kit_index()].validate()));
    StatusBar::new()
        .leading(Text::dynamic(move || text.with(|t| t.0.clone())).test_id("status.contrast"))
        .trailing(Text::dynamic(move || text.with(|t| t.1.clone())).test_id("status.warnings"))
        .into()
}
