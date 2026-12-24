import { HeroSection } from '../components/home/HeroSection';
import { AboutSection } from '../components/home/AboutSection';
import { ServicesSection } from '../components/home/ServicesSection';
import { WhySection } from '../components/home/WhySection';
import { TestimonialsSection } from '../components/home/TestimonialsSection';
import { PickupContactSection } from '../components/home/PickupContactSection';
import { SnowfallLayer } from '../components/home/SnowfallLayer';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useHomeScroll } from '../hooks/useHomeScroll';
import { useReveal } from '../hooks/useReveal';

/**
 * Home page. Its sections are direct children of <main> and carry the `stack` class:
 * on ≥900px they become sticky cards that slide over each other (hooks/useHomeScroll).
 */
export default function HomePage() {
  useDocumentMeta(
    'Mas Express Cargo – Transportation across the GCC and worldwide',
    'MAS Express Cargo specializes in secure, reliable, and timely transportation across the GCC and worldwide.',
  );
  useReveal('home');
  useHomeScroll();

  return (
    <>
      <HeroSection />
      <AboutSection />
      <ServicesSection />
      <WhySection />
      <TestimonialsSection />
      <PickupContactSection />
      <SnowfallLayer />
    </>
  );
}
