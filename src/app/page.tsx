import Navbar from "@/components/landing/Navbar";
import HeroSection from "@/components/landing/HeroSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import ImpactSection from "@/components/landing/ImpactSection";
import DemoPreviewSection from "@/components/landing/DemoPreviewSection";
import FooterSection from "@/components/landing/FooterSection";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#06060e]">
      <Navbar />
      <HeroSection />
      <FeaturesSection />
      <HowItWorksSection />
      <ImpactSection />
      <DemoPreviewSection />
      <FooterSection />
    </main>
  );
}
