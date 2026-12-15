'use client';

/**
 * @able.online/design/marketing — motion primitives and page sections for
 * marketing sites. Sections are composed from the core components; motion
 * is CSS first, scaled by the kit's expression, and absent when the kit or
 * the reader asks for stillness.
 */

// Motion ---------------------------------------------------------------
export { hasScrollTimelines, useReveal, useScrollProgress } from './motion/driver';
export type { RevealOptions, RevealState, ScrollRange } from './motion/driver';

export { Reveal, RevealGroup } from './reveal/Reveal';
export type { RevealFrom, RevealGroupProps, RevealProps } from './reveal/Reveal';
export { TextReveal } from './text-reveal/TextReveal';
export type { TextRevealProps } from './text-reveal/TextReveal';
export { Parallax, ParallaxLayer } from './parallax/Parallax';
export type { ParallaxLayerProps, ParallaxProps } from './parallax/Parallax';
export { PinnedScene, SceneLayer, ScrollZoom } from './scene/Scene';
export type { PinnedSceneProps, SceneLayerProps, ScrollZoomProps } from './scene/Scene';
export { ScrollProgress } from './scroll-progress/ScrollProgress';
export type { ScrollProgressProps } from './scroll-progress/ScrollProgress';
export { StickyHeader, StickySection } from './sticky/Sticky';
export type { StickyHeaderProps, StickySectionProps } from './sticky/Sticky';
export { Marquee } from './marquee/Marquee';
export type { MarqueeProps } from './marquee/Marquee';
export { CountUp } from './count-up/CountUp';
export type { CountUpProps } from './count-up/CountUp';
export { Tilt } from './tilt/Tilt';
export type { TiltProps } from './tilt/Tilt';

// Media ----------------------------------------------------------------
export { DeviceFrame, MediaFrame } from './media/MediaFrame';
export type { DeviceFrameProps, MediaFrameProps } from './media/MediaFrame';
export { Artwork } from './media/Artwork';
export type { ArtworkKind, ArtworkProps } from './media/Artwork';

// Sections -------------------------------------------------------------
export { Section, SectionHeader } from './section/Section';
export type { SectionHeaderProps, SectionProps } from './section/Section';
export { SiteHeader } from './site-header/SiteHeader';
export type { SiteHeaderProps, SiteNavItem } from './site-header/SiteHeader';
export { Hero } from './hero/Hero';
export type { HeroProps } from './hero/Hero';
export { LogoCloud, Wordmark } from './logo-cloud/LogoCloud';
export type { LogoCloudProps, WordmarkProps } from './logo-cloud/LogoCloud';
export { Feature, FeatureGrid } from './feature-grid/FeatureGrid';
export type { FeatureGridProps, FeatureProps, SectionHeading } from './feature-grid/FeatureGrid';
export { Bento, BentoCell } from './bento/Bento';
export type { BentoCellProps, BentoProps } from './bento/Bento';
export { FeatureStory, StoryChapter } from './feature-story/FeatureStory';
export type { FeatureStoryProps, StoryChapterProps } from './feature-story/FeatureStory';
export { Stat, StatBand } from './stat-band/StatBand';
export type { StatBandProps, StatProps } from './stat-band/StatBand';
export { Quote, Testimonial, Testimonials } from './testimonial/Testimonial';
export type { QuoteProps, TestimonialProps, TestimonialsProps } from './testimonial/Testimonial';
export { PricingTable } from './pricing/PricingTable';
export type { BillingPeriod, PricingPlan, PricingTableProps } from './pricing/PricingTable';
export { ComparisonTable } from './comparison/ComparisonTable';
export type { ComparisonGroup, ComparisonPlan, ComparisonRow, ComparisonTableProps } from './comparison/ComparisonTable';
export { FAQ, FAQItem } from './faq/FAQ';
export type { FAQItemProps, FAQProps } from './faq/FAQ';
export { CTA } from './cta/CTA';
export type { CTAProps } from './cta/CTA';
export { SiteFooter } from './site-footer/SiteFooter';
export type { FooterGroup, FooterLink, SiteFooterProps } from './site-footer/SiteFooter';

// Articles -------------------------------------------------------------
export { Article } from './article/Article';
export type { ArticleProps } from './article/Article';
export { Footnote, FootnoteRef, Footnotes, Prose, ProseHeading, ProseTable } from './prose/Prose';
export type { FootnoteProps, FootnoteRefProps, FootnotesProps, ProseHeadingProps, ProseProps, ProseTableProps } from './prose/Prose';
export { Contents } from './contents/Contents';
export type { ContentsItem, ContentsProps } from './contents/Contents';
export { useScrollSpy } from './contents/useScrollSpy';
export { CodeBlock } from './code-block/CodeBlock';
export type { CodeBlockProps, CodeLine, CodeToken, CodeTokenKind } from './code-block/CodeBlock';
export { Callout } from './callout/Callout';
export type { CalloutProps } from './callout/Callout';
export { PrevNext } from './prev-next/PrevNext';
export type { PageLink, PrevNextProps } from './prev-next/PrevNext';
export { ChangelogEntry } from './changelog/ChangelogEntry';
export type { Change, ChangeKind, ChangelogEntryProps } from './changelog/ChangelogEntry';
