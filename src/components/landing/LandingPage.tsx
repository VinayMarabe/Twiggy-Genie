import { LandingNav, HeroSection } from "./HeroSection";
import { HowItWorks } from "./HowItWorks";
import { FeaturesSection } from "./FeaturesSection";
import { MeetRaju } from "./MeetRaju";
import { CTASection, Footer } from "./CTAFooter";

export function LandingPage() {
  return (
    <div className="landing-shell">
      <LandingNav />
      <main className="landing-main">
        <HeroSection />
        <HowItWorks />
        <FeaturesSection />
        <MeetRaju />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
