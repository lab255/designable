//! The six dial kits, as the TOML `@able.online/design` exports
//! (`packages/design/scripts/export-kits.mjs` → `native/kits/`), compiled
//! in and read with [`DesignKit::from_toml`].

use aluminium::theme::{DesignKit, KitError, KitWarning, Platform};

/// The language dial, in the order of its control.
pub const LANGUAGES: [&str; 2] = ["Technical", "Friendly"];

/// The purpose dial, in the order of its control.
pub const PURPOSES: [&str; 3] = ["Marketing", "Product", "Machine"];

/// One exported kit: its file and what the design language says it is for.
pub struct KitFile {
    /// `<language>-<purpose>`, the key in the TypeScript `kits` record.
    pub id: &'static str,
    /// The file's name in `native/kits/`.
    pub file: &'static str,
    /// The file's text.
    pub source: &'static str,
    /// What this combination is for (`docs/DESIGN_LANGUAGE.md` §1).
    pub summary: &'static str,
}

macro_rules! kit_file {
    ($id:literal, $summary:literal) => {
        KitFile {
            id: $id,
            file: concat!($id, ".kit.toml"),
            source: include_str!(concat!("../../kits/", $id, ".kit.toml")),
            summary: $summary,
        }
    };
}

/// Every kit, language-major: [`kit_index`] finds one from the dials.
pub const KIT_FILES: [KitFile; 6] = [
    kit_file!(
        "technical-marketing",
        "Engineering brand site: sharp grid, precise motion."
    ),
    kit_file!("technical-product", "Pro tool: dense, flat, hairlines."),
    kit_file!(
        "technical-machine",
        "Equipment HMI: high contrast, touch-safe, still."
    ),
    kit_file!(
        "friendly-marketing",
        "Consumer site: soft corners, depth, spring."
    ),
    kit_file!("friendly-product", "Everyday app: roomy, rounded, gentle."),
    kit_file!(
        "friendly-machine",
        "Appliance or kiosk panel: big rounded targets, calm status."
    ),
];

/// The index in [`KIT_FILES`] of the kit for `language` × `purpose`
/// (indices into [`LANGUAGES`] and [`PURPOSES`]; out of range clamps).
pub fn kit_index(language: usize, purpose: usize) -> usize {
    language.min(LANGUAGES.len() - 1) * PURPOSES.len() + purpose.min(PURPOSES.len() - 1)
}

/// Every kit in [`KIT_FILES`], parsed.
pub fn load() -> Result<Vec<DesignKit>, KitError> {
    KIT_FILES
        .iter()
        .map(|file| DesignKit::from_toml(file.source))
        .collect()
}

/// The platforms a kit is validated for, with the name `--check` prints.
pub const PLATFORMS: [(Platform, &str); 3] = [
    (Platform::MacOS, "macOS"),
    (Platform::Windows, "Windows"),
    (Platform::Linux, "Linux"),
];

/// What checking one kit found.
pub struct KitReport {
    pub file: &'static str,
    /// The kit's own name (`name = ".."` in the file).
    pub name: String,
    /// Whether `DesignKit::to_toml` writes the file back byte for byte: the
    /// file is exactly what Aluminium itself would have saved.
    pub round_trips: bool,
    /// `DesignKit::validate_for` on each of [`PLATFORMS`], in that order.
    pub warnings: Vec<(&'static str, Vec<KitWarning>)>,
}

impl KitReport {
    /// The contrast failures among the warnings, with their platform.
    pub fn contrast_failures(&self) -> Vec<String> {
        self.warnings
            .iter()
            .flat_map(|(platform, warnings)| {
                warnings
                    .iter()
                    .filter(|w| matches!(w, KitWarning::Contrast(_)))
                    .map(move |w| format!("{platform}: {w}"))
            })
            .collect()
    }

    /// Whether the kit is fit to ship: it round-trips and no pair of its
    /// built theme is below its contrast minimum on any platform.
    pub fn passes(&self) -> bool {
        self.round_trips && self.contrast_failures().is_empty()
    }
}

/// Load, build and validate every kit. An `Err` is a file that did not
/// parse; everything else is in the reports.
pub fn check() -> Result<Vec<KitReport>, KitError> {
    KIT_FILES
        .iter()
        .map(|file| {
            let kit = DesignKit::from_toml(file.source)?;
            let warnings = PLATFORMS
                .iter()
                .map(|(platform, name)| {
                    // `validate_for` builds the theme for that platform.
                    (*name, kit.validate_for(*platform))
                })
                .collect();
            Ok(KitReport {
                file: file.file,
                round_trips: kit.to_toml()? == file.source,
                name: kit.name,
                warnings,
            })
        })
        .collect()
}

/// `--check`: print every report; `true` when every kit passes.
pub fn print_check(reports: &[KitReport]) -> bool {
    for report in reports {
        println!("{} ({})", report.file, report.name);
        println!(
            "  round trip (to_toml == file): {}",
            if report.round_trips { "ok" } else { "DIFFERS" }
        );
        for (platform, warnings) in &report.warnings {
            if warnings.is_empty() {
                println!("  validate_for({platform}): no warnings");
            }
            for warning in warnings {
                println!("  validate_for({platform}): {warning}");
            }
        }
    }
    let failed: Vec<&str> = reports
        .iter()
        .filter(|r| !r.passes())
        .map(|r| r.file)
        .collect();
    if failed.is_empty() {
        println!("{} kits: no contrast failures", reports.len());
    } else {
        println!("FAILED: {}", failed.join(", "));
    }
    failed.is_empty()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_kit_loads_round_trips_and_has_no_contrast_failures() {
        let reports = check().expect("every kit parses");
        assert_eq!(reports.len(), LANGUAGES.len() * PURPOSES.len());
        for report in &reports {
            assert!(report.round_trips, "{} does not round-trip", report.file);
            assert_eq!(
                report.contrast_failures(),
                Vec::<String>::new(),
                "{}",
                report.file
            );
        }
    }

    #[test]
    fn the_dials_find_their_kit() {
        let kits = load().expect("every kit parses");
        for (l, language) in LANGUAGES.iter().enumerate() {
            for (p, purpose) in PURPOSES.iter().enumerate() {
                let i = kit_index(l, p);
                assert_eq!(kits[i].name, format!("{language} {purpose}"));
                assert_eq!(
                    KIT_FILES[i].id,
                    format!("{language}-{purpose}").to_lowercase()
                );
            }
        }
    }
}
