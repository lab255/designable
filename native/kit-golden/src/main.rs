//! Goldens for the TypeScript port of `DesignKit::build_for`.
//!
//! `kit-golden emit`               print the golden JSON on stdout
//! `kit-golden verify-toml <dir>`  read `<dir>/<id>.toml` (written by the
//!                                 TypeScript `toAluminiumToml`) for every
//!                                 golden kit and check that
//!                                 `DesignKit::from_toml` gives back the same
//!                                 kit (and so the same theme)

use aluminium_core::protocol::{Appearance, ColorValue, FontFamily, Rgba};
use aluminium_core::theme::kit::{
    Accent, Density, DesignKit, ElevationStyle, FocusRing, KitWarning, MotionStyle, Neutral,
    RadiusScale, StatusColors, Stroke, TypeRamp,
};
use aluminium_core::theme::{
    Color, ColorToken, Contrast, Easing, ElevationLevel, FocusRingStyle, FontWeight, Platform,
    TextRole, Theme,
};
use serde_json::{json, Map, Value};

// ---------------------------------------------------------------------------
// The kits

fn hex(s: &str) -> Rgba {
    let v = u32::from_str_radix(s.trim_start_matches('#'), 16).expect("hex");
    if s.trim_start_matches('#').len() == 8 {
        Rgba::new((v >> 24) as u8, (v >> 16) as u8, (v >> 8) as u8, v as u8)
    } else {
        Rgba::rgb((v >> 16) as u8, (v >> 8) as u8, v as u8)
    }
}

/// (id, built-in?, kit). The id is the file stem for TOML verification.
fn kits() -> Vec<(String, bool, DesignKit)> {
    let mut out: Vec<(String, bool, DesignKit)> = vec![
        ("aluminium".into(), true, DesignKit::aluminium()),
        ("graphite".into(), true, DesignKit::graphite()),
        ("sorbet".into(), true, DesignKit::sorbet()),
        ("paper".into(), true, DesignKit::paper()),
        ("fluent".into(), true, DesignKit::fluent()),
        ("default".into(), true, DesignKit::new("Custom")),
    ];
    let mut add = |id: &str, kit: DesignKit| out.push((id.to_owned(), false, kit));

    add("system-accent", DesignKit::new("System accent").accent(Accent::System));

    add(
        "very-light-accent",
        DesignKit::new("Very light accent")
            .accent(hex("#FFF4C2"))
            .neutral(Neutral::gray().with_contrast(0.0)),
    );

    add(
        "very-dark-accent",
        DesignKit::new("Very dark accent")
            .accent(hex("#0A0A1E"))
            .neutral(Neutral::tinted(300.0, 0.08).with_contrast(1.0))
            .elevation(ElevationStyle::Tinted),
    );

    add(
        "yellow",
        DesignKit::new("Yellow")
            .accent(hex("#FFD400"))
            .density(Density::Factor(1.1))
            .radius(RadiusScale::pill(10.0)),
    );

    add(
        "white-accent",
        DesignKit::new("White accent")
            .accent(hex("#FFFFFF"))
            .neutral(Neutral::tinted(200.0, 0.02))
            .elevation(ElevationStyle::Tinted),
    );

    add(
        "black-accent",
        DesignKit::new("Black accent")
            .accent(hex("#000000"))
            .elevation(ElevationStyle::Flat),
    );

    add(
        "neon-green",
        DesignKit::new("Neon green")
            .accent(hex("#00FF00"))
            .neutral(Neutral::tinted(145.0, 0.05).with_contrast(0.25))
            .radius(RadiusScale::sharp())
            .density(Density::Compact)
            .type_scale(TypeRamp::new(FontFamily::Mono, 11.0, 1.1)),
    );

    let mut status = StatusColors::new();
    status.danger = Some(hex("#D7263D"));
    status.warning = Some(hex("#F4A300"));
    status.success = Some(hex("#1B998B"));
    status.info = Some(hex("#2E86AB"));
    let mut ring = FocusRing::new(4.0, -1.0).with_style(FocusRingStyle::Inset);
    ring.color = Some(hex("#00E5FF"));
    add(
        "magenta-high-contrast",
        DesignKit::new("Magenta \"HC\" \\ kit")
            .accent(hex("#FF00FF"))
            .neutral(Neutral::tinted(-30.0, 0.03).with_contrast(0.7))
            .status(status)
            .focus_ring(ring)
            .contrast(Contrast::High),
    );

    add(
        "extremes-high",
        DesignKit::new("Extremes high")
            .accent(hex("#FF3B30"))
            .neutral(Neutral::tinted(1234.5, 0.5).with_contrast(2.0))
            .radius(RadiusScale::rounded(100.0))
            .density(Density::Factor(5.0))
            .type_scale(
                TypeRamp::new(FontFamily::System, 50.0, 3.0)
                    .weights(FontWeight(0), FontWeight(2000)),
            )
            .control_height(100.0)
            .stroke(Stroke::new(10.0, 2.0))
            .motion(MotionStyle::new(10.0, Easing::EaseOut))
            .focus_ring(FocusRing::new(10.0, 10.0)),
    );

    add(
        "extremes-low",
        DesignKit::new("Extremes low")
            .accent(hex("#34C759"))
            .neutral(Neutral::tinted(-400.0, -1.0).with_contrast(-1.0))
            .radius(RadiusScale::pill(-5.0))
            .density(Density::Factor(0.1))
            .type_scale(TypeRamp::new(FontFamily::System, 2.0, 0.5))
            .control_height(4.0)
            .fit_hit_target(true)
            .stroke(Stroke::new(0.1, -1.0))
            .motion(MotionStyle::new(0.01, Easing::EaseIn))
            .focus_ring(FocusRing::new(0.0, -10.0)),
    );

    add(
        "fit-small",
        DesignKit::new("Fit small")
            .accent(hex("#5856D6"))
            .density(Density::Compact)
            .control_height(18.0)
            .fit_hit_target(true),
    );

    add(
        "motion-linear",
        DesignKit::new("Motion linear")
            .accent(hex("#FF9500"))
            .type_scale(
                TypeRamp::new(FontFamily::MonoDigits, 16.0, 1.5)
                    .weights(FontWeight(300), FontWeight(800))
                    .relative_to_platform_body(true),
            )
            .stroke(Stroke::new(2.5, 0.0))
            .motion(MotionStyle::new(0.5, Easing::Linear))
            .focus_ring(FocusRing::new(1.5, -2.0).with_style(FocusRingStyle::TwoTone))
            .contrast(Contrast::Standard),
    );

    add(
        "ease-in-out",
        DesignKit::new("Ease in out")
            .accent(hex("#00C7BE"))
            .density(Density::Comfortable)
            .stroke(Stroke::new(0.75, 0.65))
            .motion(MotionStyle::new(3.3, Easing::EaseInOut))
            .elevation(ElevationStyle::Flat),
    );

    add(
        "odd-fractions",
        DesignKit::new("Odd fractions")
            .accent(hex("#8B5CF6"))
            .neutral(Neutral::tinted(721.5, 0.021).with_contrast(0.37))
            .radius(RadiusScale::rounded(5.3))
            .density(Density::Factor(0.93))
            .type_scale(TypeRamp::new(FontFamily::System, 13.7, 1.137))
            .control_height(27.3)
            .stroke(Stroke::new(1.3, 0.43))
            .motion(MotionStyle::new(
                1.7,
                Easing::CubicBezier(0.33, 0.1, 0.67, 0.95),
            ))
            .focus_ring(FocusRing::new(2.5, 1.5)),
    );

    let mut status = StatusColors::new();
    status.danger = Some(hex("#FFE0E0"));
    status.warning = Some(hex("#332200"));
    status.success = Some(hex("#00FF88"));
    status.info = Some(hex("#000080"));
    let mut ring = FocusRing::new(2.0, 2.0);
    ring.color = Some(hex("#FFFF00"));
    add(
        "pastel-status",
        DesignKit::new("Pastel status")
            // Alpha on a seed is ignored by the build, kept by the wire form.
            .accent(hex("#EC489980"))
            .neutral(Neutral::tinted(340.0, 0.018).with_contrast(0.9))
            .status(status)
            .focus_ring(ring)
            .radius(RadiusScale::pill(48.0)),
    );

    // A sweep: accents around the hue circle over neutrals from untinted and
    // flat to strongly tinted and contrasty, with every elevation.
    let accents = [
        "#E11D48", "#EA580C", "#CA8A04", "#65A30D", "#059669", "#0891B2", "#2563EB", "#7C3AED",
        "#C026D3", "#6B7280", "#F9A8D4", "#1E3A8A",
    ];
    for (i, accent) in accents.iter().enumerate() {
        let t = i as f32 / (accents.len() - 1) as f32;
        let elevation = [
            ElevationStyle::Shadow,
            ElevationStyle::Flat,
            ElevationStyle::Tinted,
        ][i % 3];
        add(
            &format!("sweep-{i:02}"),
            DesignKit::new(format!("Sweep {i}"))
                .accent(hex(accent))
                .neutral(Neutral::tinted(i as f32 * 33.0, 0.007 * i as f32).with_contrast(t))
                .stroke(Stroke::new(1.0, 1.0 - t))
                .radius(RadiusScale::rounded(2.0 + i as f32))
                .density(Density::Factor(0.8 + 0.05 * i as f32))
                .control_height(22.0 + 1.5 * i as f32)
                .type_scale(TypeRamp::new(
                    FontFamily::System,
                    11.0 + 0.5 * i as f32,
                    1.1 + 0.03 * i as f32,
                ))
                .elevation(elevation),
        );
    }
    out
}

// ---------------------------------------------------------------------------
// JSON

/// An `f32` as the shortest decimal that reads back as the same `f32`.
fn f(v: f32) -> Value {
    serde_json::from_str(&serde_json::to_string(&v).expect("f32")).expect("number")
}

fn lower_first(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(first) => first.to_ascii_lowercase().to_string() + c.as_str(),
        None => String::new(),
    }
}

fn token_name(token: ColorToken) -> String {
    lower_first(&format!("{token:?}"))
}

fn rgba_hex(c: Rgba) -> String {
    if c.a == 255 {
        format!("#{:02X}{:02X}{:02X}", c.r, c.g, c.b)
    } else {
        format!("#{:02X}{:02X}{:02X}{:02X}", c.r, c.g, c.b, c.a)
    }
}

fn value_hex(v: ColorValue) -> String {
    match v {
        ColorValue::Rgba(c) => rgba_hex(c),
        ColorValue::System(s) => format!("system:{s:?}"),
        _ => "unknown".to_owned(),
    }
}

fn platform_name(p: Platform) -> &'static str {
    match p {
        Platform::MacOS => "macos",
        Platform::Windows => "windows",
        Platform::Linux => "linux",
        _ => "unknown",
    }
}

fn metrics_json(theme: &Theme) -> Value {
    let m = &theme.metrics;
    json!({
        "spacing": {
            "xxs": f(m.spacing.xxs), "xs": f(m.spacing.xs), "sm": f(m.spacing.sm),
            "md": f(m.spacing.md), "lg": f(m.spacing.lg), "xl": f(m.spacing.xl),
            "xxl": f(m.spacing.xxl),
        },
        "radius": {
            "none": 0.0,
            "small": f(m.radius.small), "medium": f(m.radius.medium),
            "large": f(m.radius.large), "xl": f(m.radius.xl), "full": f(m.radius.full),
        },
        "radiusGroup": f(m.radius_group),
        "borderWidth": f(m.border_width),
        "stroke": {
            "hairline": f(m.stroke.hairline), "regular": f(m.stroke.regular),
            "strong": f(m.stroke.strong),
        },
        "controlHeight": {
            "small": f(m.control_height_small), "regular": f(m.control_height_regular),
            "large": f(m.control_height_large),
        },
        "focusRing": {
            "width": f(m.focus_ring_width), "offset": f(m.focus_ring_offset),
            "style": match m.focus_ring_style {
                FocusRingStyle::Outline => "outline",
                FocusRingStyle::TwoTone => "twoTone",
                FocusRingStyle::Inset => "inset",
                _ => "unknown",
            },
        },
    })
}

fn layout_json(theme: &Theme) -> Value {
    let l = &theme.layout;
    json!({
        "windowMargin": f(l.window_margin),
        "windowMarginBlock": f(l.window_margin_block),
        "control": f(l.control),
        "related": f(l.related),
        "group": f(l.group),
        "sectionHeader": f(l.section_header),
        "button": f(l.button),
        "rowInsetHorizontal": f(l.row_inset_horizontal),
        "rowInsetVertical": f(l.row_inset_vertical),
        "rowHeightSmall": f(l.row_height_small),
        "rowHeightRegular": f(l.row_height_regular),
        "rowHeightLarge": f(l.row_height_large),
        "formRowMinHeight": f(l.form_row_min_height),
        "sidebarRowHeight": f(l.sidebar_row_height),
        "rowGap": f(l.row_gap),
        "rowIconSize": f(l.row_icon_size),
        "contentMaxWidth": l.content_max_width.map(f),
        "sidebarWidth": {
            "min": f(l.sidebar_width.min), "ideal": f(l.sidebar_width.ideal),
            "max": f(l.sidebar_width.max),
        },
        "minHitTarget": f(l.min_hit_target),
    })
}

fn theme_json(theme: &Theme) -> Value {
    // Resolve at a chosen contrast whatever the kit's own mode is.
    let mut std_theme = theme.clone();
    std_theme.contrast = Contrast::Standard;
    let mut high_theme = theme.clone();
    high_theme.contrast = Contrast::High;
    let at = |t: &Theme, color: Color, a: Appearance| value_hex(t.resolve(color, a));

    let mut colors = Map::new();
    for token in ColorToken::ALL {
        let c = Color::Token(token);
        colors.insert(
            token_name(token),
            json!({
                "light": at(&std_theme, c, Appearance::Light),
                "dark": at(&std_theme, c, Appearance::Dark),
                "highLight": at(&high_theme, c, Appearance::Light),
                "highDark": at(&high_theme, c, Appearance::Dark),
            }),
        );
    }
    let high_tokens: Vec<String> = ColorToken::ALL
        .into_iter()
        .filter(|&t| theme.high_contrast.get(t).is_some())
        .map(token_name)
        .collect();

    let mut type_scale = Map::new();
    for role in TextRole::ALL {
        let s = theme.type_scale.get(role);
        type_scale.insert(
            lower_first(&format!("{role:?}")),
            json!({
                "family": lower_first(&format!("{:?}", s.family)),
                "size": f(s.size),
                "weight": s.weight.0,
                "lineHeight": f(s.line_height),
            }),
        );
    }

    let level = |l: ElevationLevel| {
        json!({
            "shadow": l.shadow.map(|s| json!({
                "color": {
                    "light": at(&std_theme, s.color, Appearance::Light),
                    "dark": at(&std_theme, s.color, Appearance::Dark),
                },
                "offsetX": f(s.offset_x),
                "offsetY": f(s.offset_y),
                "blur": f(s.blur),
            })),
            "background": l.background.map(|b| json!({
                "light": at(&std_theme, b, Appearance::Light),
                "dark": at(&std_theme, b, Appearance::Dark),
            })),
            "backgroundToken": match l.background {
                Some(Color::Token(t)) => Value::String(token_name(t)),
                _ => Value::Null,
            },
        })
    };

    let ms = |d: std::time::Duration| d.as_millis() as u64;
    let easing = match theme.motion.easing {
        Easing::Linear => json!("linear"),
        Easing::EaseIn => json!("easeIn"),
        Easing::EaseOut => json!("easeOut"),
        Easing::EaseInOut => json!("easeInOut"),
        Easing::CubicBezier(a, b, c, d) => json!({ "cubicBezier": [f(a), f(b), f(c), f(d)] }),
        _ => json!("unknown"),
    };

    json!({
        "name": theme.name,
        "contrast": match theme.contrast {
            Contrast::Standard => "standard",
            Contrast::High => "high",
            Contrast::System => "system",
            _ => "unknown",
        },
        "colors": colors,
        "highContrastTokens": high_tokens,
        "typeScale": type_scale,
        "relativeToPlatformBody": theme.type_scale.relative_to_platform_body,
        "metrics": metrics_json(theme),
        "layout": layout_json(theme),
        "elevation": {
            "raised": level(theme.elevation.raised),
            "overlay": level(theme.elevation.overlay),
            "dialog": level(theme.elevation.dialog),
            "drag": level(theme.elevation.drag),
        },
        "motion": {
            "short": ms(theme.motion.short),
            "medium": ms(theme.motion.medium),
            "long": ms(theme.motion.long),
            "easing": easing,
        },
        "windowBackgroundToken": match theme.window_background {
            Some(Color::Token(t)) => Value::String(token_name(t)),
            _ => Value::Null,
        },
    })
}

fn warnings_json(kit: &DesignKit, platform: Platform) -> Value {
    let mut parameters = Vec::new();
    let mut hit_target = Value::Null;
    let mut contrast = Vec::new();
    for warning in kit.validate_for(platform) {
        match warning {
            KitWarning::Parameter { name, value, used } => parameters.push(json!({
                "name": name,
                // NaN and infinities are not JSON; no golden kit has them.
                "value": f(value),
                "used": f(used),
            })),
            KitWarning::HitTarget {
                control_height,
                minimum,
                ..
            } => {
                hit_target = json!({ "controlHeight": f(control_height), "minimum": f(minimum) });
            }
            KitWarning::Contrast(issue) => contrast.push(json!({
                "foreground": token_name(issue.foreground),
                "background": token_name(issue.background),
                "appearance": lower_first(&format!("{:?}", issue.appearance)),
                "highContrast": issue.high_contrast,
                "ratio": issue.ratio,
                "minimum": issue.minimum,
            })),
            _ => {}
        }
    }
    json!({ "parameters": parameters, "hitTarget": hit_target, "contrast": contrast })
}

fn emit() {
    let mut entries = Vec::new();
    for (id, builtin, kit) in kits() {
        // The wire form through serde_json's own f32 printing (shortest
        // decimals), not `to_value` (which widens f32 to f64).
        let wire: Value =
            serde_json::from_str(&serde_json::to_string(&kit).expect("kit serialises"))
                .expect("kit JSON");
        let mut platforms = Map::new();
        for platform in [Platform::Windows, Platform::Linux] {
            let theme = kit.build_for(platform);
            platforms.insert(
                platform_name(platform).to_owned(),
                json!({
                    "metrics": metrics_json(&theme),
                    "layout": layout_json(&theme),
                    "hitTarget": warnings_json(&kit, platform)["hitTarget"],
                }),
            );
        }
        entries.push(json!({
            "id": id,
            "builtin": builtin,
            "kit": wire,
            "toml": kit.to_toml().expect("kit TOML"),
            "theme": theme_json(&kit.build_for(Platform::MacOS)),
            "warnings": warnings_json(&kit, Platform::MacOS),
            "otherPlatforms": platforms,
        }));
    }
    let tokens: Vec<String> = ColorToken::ALL.into_iter().map(token_name).collect();
    let roles: Vec<String> = TextRole::ALL
        .into_iter()
        .map(|r| lower_first(&format!("{r:?}")))
        .collect();
    let out = json!({
        "generator": "native/kit-golden (aluminium-core DesignKit::build_for)",
        "platform": "macos",
        "colorTokens": tokens,
        "textRoles": roles,
        "kits": entries,
    });
    println!("{}", serde_json::to_string_pretty(&out).expect("json"));
}

fn verify_toml(dir: &str) -> bool {
    let mut ok = true;
    let mut checked = 0;
    for (id, _, kit) in kits() {
        let path = format!("{dir}/{id}.toml");
        let text = match std::fs::read_to_string(&path) {
            Ok(text) => text,
            Err(e) => {
                println!("FAIL {id}: cannot read {path}: {e}");
                ok = false;
                continue;
            }
        };
        match DesignKit::from_toml(&text) {
            Ok(back) if back == kit => {
                let same_theme = [Platform::MacOS, Platform::Windows, Platform::Linux]
                    .into_iter()
                    .all(|p| back.build_for(p) == kit.build_for(p));
                if same_theme {
                    println!("ok   {id}");
                    checked += 1;
                } else {
                    println!("FAIL {id}: kits are equal but their themes differ");
                    ok = false;
                }
            }
            Ok(back) => {
                println!("FAIL {id}: from_toml gave a different kit\n  expected {kit:?}\n  got      {back:?}");
                ok = false;
            }
            Err(e) => {
                println!("FAIL {id}: {e}\n{text}");
                ok = false;
            }
        }
    }
    println!(
        "{checked}/{} TypeScript-emitted TOML kits equal their Rust kits",
        kits().len()
    );
    ok
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("emit") | None => emit(),
        Some("verify-toml") => {
            let dir = args.get(1).expect("usage: kit-golden verify-toml <dir>");
            if !verify_toml(dir) {
                std::process::exit(1);
            }
        }
        Some(other) => {
            eprintln!("unknown mode {other:?}; use `emit` or `verify-toml <dir>`");
            std::process::exit(2);
        }
    }
}
