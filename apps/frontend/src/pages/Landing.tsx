import { useCallback, useEffect, useRef } from "react";
import Lenis from "lenis";
import { motion, useScroll, useSpring } from "motion/react";
import { Nav, Hero, ProductFrame } from "@/components/landing/Hero";
import { Faq, Features, Footer, HowItWorks, OffOn } from "@/components/landing/Sections";

export default function Landing() {
  const lenis = useRef<Lenis | null>(null);
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });

  useEffect(() => {
    document.title = "AgentProbe: attack your AI agents, then protect them";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const l = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
    lenis.current = l;
    let raf = 0;
    const loop = (time: number) => { l.raf(time); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); l.destroy(); lenis.current = null; };
  }, []);

  const go = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenis.current) lenis.current.scrollTo(el, { offset: -8, duration: 1.4 });
    else el.scrollIntoView({ behavior: "auto" });
  }, []);

  return (
    <div data-theme="dark" className="bg-bg text-fg">
      <motion.div aria-hidden className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-accent" style={{ scaleX: bar }} />
      <Nav go={go} />
      <main>
        <Hero go={go} />
        <ProductFrame />
        <HowItWorks />
        <OffOn />
        <Features />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}
