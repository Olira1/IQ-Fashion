import AboutSection from "../components/sections/AboutSection";
import ContactSection from "../components/sections/ContactSection";
import CoursesSection from "../components/sections/CoursesSection";
import CTASection from "../components/sections/CTASection";
import FAQSection from "../components/sections/FAQSection";
import Footer from "../components/layout/Footer";
import HeroSection from "../components/sections/HeroSection";
import HowItWorksSection from "../components/sections/HowItWorksSection";
import PortfolioSection from "../components/sections/PortfolioSection";
import SchedulesSection from "../components/sections/SchedulesSection";
import TestimonialsSection from "../components/sections/TestimonialsSection";
import WhyChooseUsSection from "../components/sections/WhyChooseUsSection";

export default function HomePage() {
  return (
    <>
      <main>
        <HeroSection />
        <AboutSection />
        <WhyChooseUsSection />
        <CoursesSection />
        <SchedulesSection />
        <PortfolioSection />
        <HowItWorksSection />
        <TestimonialsSection />

        <FAQSection />
        {/* <RegistrationSection /> */}
        <ContactSection />
        <CTASection />
      </main>

      <Footer />
    </>
  );
}
