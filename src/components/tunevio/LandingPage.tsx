import { useEffect, useRef, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  Mic2,
  Headphones,
  Radio,
  Music2,
  Users,
  Swords,
  Store,
  Bell,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { accountEntryHref } from "@/lib/app-host";
import { isNativeApp } from "@/lib/native-app";
import { ArtistMarquee } from "@/components/tunevio/ArtistMarquee";
import { LandingIntro } from "@/components/tunevio/LandingIntro";
import introVideo from "@/assets/meet-tunevio.mp4.asset.json";
import introCover from "@/assets/meet-tunevio-cover.webp.asset.json";
import heroRapperVideo from "@/assets/hero-rapper.mp4.asset.json";
import heroRapperPoster from "@/assets/hero-rapper-poster.jpg.asset.json";
import tunevioLogo from "@/assets/tunevio-icon.png.asset.json";
import welcomePoster from "@/assets/welcome-C3E6EE5E-DDE1-48C2-9C67-3D0A9D925104.png.asset.json";
import battlePoster from "@/assets/welcome-IMG_1560.png.asset.json";
import appShowcase from "@/assets/welcome-apps.png.asset.json";
import livePlayer from "@/assets/welcome-IMG_1685.png.asset.json";
import waitingPlayer from "@/assets/welcome-IMG_1684.png.asset.json";
import artistProfiles from "@/assets/welcome-IMG_1683.png.asset.json";
import leaderboard from "@/assets/welcome-IMG_1682.png.asset.json";
import stageRoom from "@/assets/welcome-IMG_1681.png.asset.json";
import liveChat from "@/assets/welcome-IMG_1680.png.asset.json";
import landingLiveCrowd from "@/assets/landing-live-crowd.jpg.asset.json";
import landingArenaBattle from "@/assets/landing-arena-battle.jpg.asset.json";
import landingDjVote from "@/assets/landing-dj-vote.jpg.asset.json";
import landingCommunity from "@/assets/landing-community.jpg.asset.json";
import landingStudioArtist from "@/assets/landing-studio-artist.jpg.asset.json";

const highlights = [
  {
    image: landingLiveCrowd,
    alt: "Artist performing on stage surrounded by a crowd holding up phone lights",
    kicker: "Live Experiences",
    title: "EXPERIENCE MUSIC TOGETHER.",
    desc: "Join live sessions, stage rooms and performances where artists and fans share the moment in real time.",
  },
  {
    image: landingArenaBattle,
    alt: "Two artists facing off in a head-to-head rap battle under blue stage lights",
    kicker: "Battle Arena",
    title: "STEP INTO THE ARENA.",
    desc: "Challenge other artists, compete in 1v1 battles, and let the audience decide who brings the heat.",
  },
  {
    image: landingDjVote,
    alt: "DJ performing a live set at the decks in a packed club",
    kicker: "Audience Power",
    title: "YOUR VOTE. YOUR VOICE.",
    desc: "Discover emerging talent, vote for your favorites, and help independent music get the recognition it deserves.",
  },
  {
    image: landingStudioArtist,
    alt: "Artist recording vocals into a studio microphone with headphones on",
    kicker: "For Artists",
    title: "SHARE YOUR SOUND.",
    desc: "Upload your music, build your profile, and let the world hear what you've been working on.",
  },
  {
    image: landingCommunity,
    alt: "Four friends listening to music together on headphones and phones",
    kicker: "Community",
    title: "BUILD YOUR MUSIC COMMUNITY.",
    desc: "Follow artists, connect with music lovers, discover new sounds, and find your place in the Tunevio community.",
  },
];

const welcomeScreens = [
  { image: livePlayer, title: "Live Music", alt: "Tunevio live music player showing Whole Vibe, playback and audience reactions" },
  { image: artistProfiles, title: "Meet the Artists", alt: "Tunevio artist portraits with glowing cyan rings and Following buttons" },
  { image: leaderboard, title: "The Leaderboard", alt: "Tunevio Battle Arena leaderboard with artist rankings, votes and wins" },
  { image: stageRoom, title: "On Stage", alt: "Tunevio stage room with a host and open host slots" },
  { image: liveChat, title: "The Conversation", alt: "Tunevio live chat with emoji reactions and audience area" },
  { image: waitingPlayer, title: "The Next Drop", alt: "Tunevio music queue waiting for the next track" },
];

const easeOutExpo: [number, number, number, number] = [0.22, 1, 0.36, 1];

const galleryVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.08 } },
};

const screenVariants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: easeOutExpo } },
};

const screenImageVariants = {
  hidden: { opacity: 0, scale: 1.12, filter: "blur(12px)" },
  show: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.9, ease: easeOutExpo } },
};

const scanVariants = {
  hidden: { opacity: 0, y: "-100%" },
  show: {
    opacity: [0, 1, 1, 0],
    y: ["-100%", "-40%", "55%", "100%"],
    transition: { duration: 1.25, ease: "easeInOut" as const },
  },
};

/**
 * Reveals an element the first time it scrolls into view. Uses a plain
 * IntersectionObserver so the wipe always plays, even if the route re-renders
 * while the page is still loading.
 */
function useRevealOnScroll(rootMargin = "-80px") {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.15 },
    );
    observer.observe(el);
    // A fast jump (scrollbar drag or anchor link) can carry the photo past the
    // screen between two frames, so reveal anything already scrolled above it.
    const onScroll = () => {
      if (el.getBoundingClientRect().bottom < 0) {
        setShown(true);
        observer.disconnect();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [rootMargin]);

  return { ref, shown };
}

/** Sign In and Join open on the app portal when the page is viewed on the public website. */
function useAccountHref() {
  const [host, setHost] = useState<{ hostname: string; native: boolean } | null>(null);
  useEffect(() => setHost({ hostname: window.location.hostname, native: isNativeApp() }), []);
  return (path: string) => (host ? accountEntryHref(path, host.hostname, host.native) : path);
}

function trackCta(label: string) {
  try {
    (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq?.(
      "trackCustom",
      "TunevioLandingCta",
      { label },
    );
  } catch {
    /* analytics is optional */
  }
}

const roles = [
  {
    icon: Mic2,
    title: "Artists",
    points: [
      "Upload and showcase your music",
      "Build an artist profile and grow a following",
      "Follow other artists and connect with fans",
      "Go live and compete in music battles",
      "Showcase merchandise and artist products",
    ],
    cta: "Join as an Artist",
    href: "/signup?as=artist",
  },
  {
    icon: Headphones,
    title: "Listeners",
    points: [
      "Discover independent artists and music",
      "Listen to available tracks",
      "Follow artists and get activity updates",
      "Join live sessions and interact with the community",
      "Vote and react in eligible battles",
    ],
    cta: "Join as a Listener",
    href: "/signup?as=listener",
  },
  {
    icon: Radio,
    title: "Hosts",
    points: [
      "Host live music discussions and events",
      "Facilitate artist and listener engagement",
      "Support eligible battles and community events",
      "Access hosting tools and compensation opportunities where configured",
    ],
    cta: "Join as a Host",
    href: "/signup?as=host",
  },
];

const features = [
  {
    icon: Music2,
    title: "Music Discovery & Streaming",
    desc: "Stream tracks from independent artists and find your next favorite sound.",
  },
  {
    icon: Users,
    title: "Artist Profiles & Following",
    desc: "Follow artists, explore their catalogs, and stay close to the music you love.",
  },
  {
    icon: Radio,
    title: "Interactive Live Streaming",
    desc: "Join live sessions with shared playback, chat, and real-time energy.",
  },
  {
    icon: Swords,
    title: "Tunevio Battle Arena",
    desc: "Head-to-head artist competitions with live reactions and audience voting.",
  },
  {
    icon: Store,
    title: "Artist Stores & Merchandise",
    desc: "Support artists directly through their official stores and products.",
  },
  {
    icon: Bell,
    title: "Community & Notifications",
    desc: "Messages, announcements, and updates that keep the community connected.",
  },
];

const steps = [
  {
    title: "Choose how you want to participate",
    desc: "Artist, listener, or host — pick the path that fits you.",
  },
  {
    title: "Create an account or sign in",
    desc: "It’s free to start. Optional plans unlock more when you need them.",
  },
  {
    title: "Dive in",
    desc: "Discover music, connect with the community, and use the features available to your account.",
  },
];

export function LandingPage() {
  const account = useAccountHref();
  const heroPosterRef = useRef<HTMLImageElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const [posterReady, setPosterReady] = useState(false);
  const [startHeroVideo, setStartHeroVideo] = useState(false);
  const [heroPlaying, setHeroPlaying] = useState(false);
  useEffect(() => {
    const image = heroPosterRef.current;
    if (image?.complete && image.naturalWidth > 0) setPosterReady(true);
  }, []);
  useEffect(() => {
    if (!posterReady || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    // Keep the priority poster first, without an extra startup delay.
    const frame = window.requestAnimationFrame(() => setStartHeroVideo(true));
    return () => window.cancelAnimationFrame(frame);
  }, [posterReady]);
  useEffect(() => {
    const video = heroVideoRef.current;
    if (!startHeroVideo || !video) return;
    const play = () => {
      if (document.visibilityState === "hidden" || !video.paused) return;
      video.muted = true;
      // Mobile autoplay can be denied until the visitor first touches the page.
      void video.play().catch(() => { /* Keep the cover visible until playback starts. */ });
    };
    video.addEventListener("canplay", play);
    document.addEventListener("visibilitychange", play);
    document.addEventListener("pointerdown", play, { passive: true });
    window.addEventListener("pageshow", play);
    play();
    return () => {
      video.removeEventListener("canplay", play);
      document.removeEventListener("visibilitychange", play);
      document.removeEventListener("pointerdown", play);
      window.removeEventListener("pageshow", play);
      video.pause();
    };
  }, [startHeroVideo]);
  const { ref: posterRef, shown: posterShown } = useRevealOnScroll();
  const { ref: battleRef, shown: battleShown } = useRevealOnScroll();
  const { ref: showcaseRef, shown: showcaseShown } = useRevealOnScroll();
  return (
    <MotionConfig reducedMotion="user">
    <div className="tunevio-welcome min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* Ambient lighting: blue scan line travelling up and down, plus glowing corners */}
      <div className="welcome-ambient" aria-hidden="true">
        <span className="welcome-corner welcome-corner-tl" />
        <span className="welcome-corner welcome-corner-tr" />
        <span className="welcome-corner welcome-corner-bl" />
        <span className="welcome-corner welcome-corner-br" />
        <span className="welcome-rail welcome-rail-left"><span className="welcome-rail-pulse" /></span>
        <span className="welcome-rail welcome-rail-right"><span className="welcome-rail-pulse" /></span>
      </div>
      {/* Top bar */}
      <header className="relative z-20 flex items-center justify-between px-5 sm:px-10 py-5">
        <a href="/home" className="flex items-center gap-3" aria-label="Tunevio home">
          <img
            src={tunevioLogo.url}
            alt="Tunevio"
            className="h-10 sm:h-12 w-auto "
          />
        </a>
        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Account">
          <Button asChild variant="outline" className="welcome-action"><a
            href={account("/login")}
            className="rounded-full border border-foreground/15 px-4 py-2 text-xs sm:text-sm font-semibold text-foreground/80 hover:text-foreground hover:border-foreground/40 transition-colors"
          >
            Sign In
          </a></Button>
          <Button asChild variant="outline" className="welcome-action"><a
            href={account("/signup")}
            onClick={() => trackCta("header-signup")}
            className="rounded-full bg-foreground px-4 py-2 text-xs sm:text-sm font-semibold text-background hover:bg-foreground/85 transition-colors"
          >
            Sign Up
          </a></Button>
        </nav>
      </header>

      {/* Hero */}
      <section className="welcome-hero relative px-5 sm:px-10 pt-8 pb-20 sm:pt-14 sm:pb-28 overflow-hidden">
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <div className="absolute inset-0 opacity-80">
          <img
            ref={heroPosterRef}
            src={heroRapperPoster.url}
            alt=""
            fetchPriority="high"
            loading="eager"
            onLoad={() => setPosterReady(true)}
            onError={() => setPosterReady(true)}
            className="absolute inset-0 h-full w-full object-cover object-[center_40%]"
          />
          <video
            ref={heroVideoRef}
            {...(startHeroVideo ? { src: heroRapperVideo.url } : {})}
            poster={heroRapperPoster.url}
            autoPlay
            muted
            loop
            playsInline
            preload={startHeroVideo ? "auto" : "none"}
            onPlaying={() => setHeroPlaying(true)}
            onError={() => setHeroPlaying(false)}
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full object-cover object-[center_40%] transition-opacity duration-700 motion-reduce:transition-none ${heroPlaying ? "opacity-100" : "opacity-0"}`}
          />
          </div>
          <div className="welcome-hero-shade absolute inset-0" />
        </div>
        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <motion.p
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="welcome-eyebrow inline-flex items-center gap-2 text-xs text-muted-foreground"
          >
            <Music2 className="h-3.5 w-3.5 text-primary" />
            Tunevio
          </motion.p>
          <motion.h1
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className="welcome-wordmark mt-6 font-semibold"
            style={{ fontSize: "clamp(30px, 5.2vw, 54px)", lineHeight: 1.15, letterSpacing: "-0.01em" }}
          >
            Discover Independent Artists, Stream Music &amp; Join Live Battles
          </motion.h1>
          <p className="welcome-tagline mt-6 text-2xl sm:text-3xl font-medium">Music is better when <span className="text-primary">you’re part of it.</span></p>
          <motion.p
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="mt-5 text-sm sm:text-base leading-relaxed text-brand-silver max-w-xl mx-auto"
          >
            Discover independent artists. Join live music experiences. Compete
            in battles. Build your audience. Tunevio brings artists and music
            fans together in one interactive platform.
          </motion.p>
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <Button asChild variant="outline" className="welcome-action"><a
              href={account("/signup")}
              onClick={() => trackCta("hero-join")}
              className="welcome-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-3.5 font-semibold text-foreground hover:bg-primary/85 transition-colors"
            >
              Join Tunevio — It’s Free to Start
              <ArrowRight className="h-4 w-4" />
            </a></Button>
            <Button asChild variant="outline" className="welcome-action"><a
              href="#how-it-works"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-foreground/20 px-8 py-3.5 font-semibold text-foreground/85 hover:border-foreground/50 hover:text-foreground transition-colors"
            >
              Explore How It Works
            </a></Button>
          </motion.div>
        </div>
      </section>

      <LandingIntro videoUrl={introVideo.url} coverUrl={introCover.url} />

      <section className="welcome-poster px-5 sm:px-10 pb-16" aria-label="Tunevio artists, listeners and hosts">
        <div className="mx-auto max-w-6xl">
          <div ref={posterRef}>
            <div
              className={`welcome-poster-frame relative overflow-hidden rounded-lg${posterShown ? " is-revealed" : ""}`}
            >
              <img
                src={welcomePoster.url}
                alt="Tunevio — Real Music. Real People. Real Opportunity. Artists, listeners and hosts together."
                className="welcome-poster-img block h-auto w-full"
              />
              <span className="welcome-shine" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* Slow horizontal scroll highlighting real Tunevio artists */}
      <ArtistMarquee />

      {/* Three user pathways */}
      <section className="relative px-5 sm:px-10 pb-24" aria-labelledby="roles-heading">
        <div className="mx-auto max-w-6xl">
          <h2
            id="roles-heading"
            className="text-center text-3xl sm:text-4xl font-bold tracking-normal"
          >
            One Platform. <span className="text-primary">Three Ways In.</span>
          </h2>
          <div className="-mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:pb-0">
            {roles.map((role, i) => (
              <motion.div
                key={role.title}
                initial={{ y: 20 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="welcome-role flex w-[85%] shrink-0 snap-center flex-col md:w-auto rounded-lg border border-border bg-card p-6 sm:p-8 hover:border-primary/50 transition-colors"
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 border border-primary/20">
                  <role.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mt-5 text-2xl font-bold">{role.title}</h3>
                <ul className="mt-4 space-y-2.5 flex-1">
                  {role.points.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="welcome-action welcome-primary mt-6 h-auto"><a
                  href={account(role.href)}
                  onClick={() => trackCta(`role-${role.title.toLowerCase()}`)}
                  className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background hover:bg-foreground/85 transition-colors"
                >
                  {role.cta}
                  <ArrowRight className="h-4 w-4" />
                </a></Button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Battle Arena highlight */}
      <section className="welcome-battle relative px-5 sm:px-10 pb-24">
        <div className="mx-auto max-w-6xl grid lg:grid-cols-2 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-foreground/5 px-3 py-1 text-xs text-muted-foreground">
              <Swords className="h-3.5 w-3.5 text-primary" />
              <span>Live Battles</span>
            </div>
            <h2 className="mt-4 text-3xl sm:text-5xl font-bold tracking-normal">
              The Battle Arena
            </h2>
            <p className="mt-4 text-base text-muted-foreground leading-relaxed max-w-xl">
              Artists go head-to-head in live music battles while the audience
              votes to decide the winner. Replays stay up for 24 hours so
              nobody misses the moment.
            </p>
          </motion.div>
          <div ref={battleRef} className="min-w-0">
            <div
              className={`welcome-battle-frame relative overflow-hidden rounded-lg border border-border${battleShown ? " is-revealed" : ""}`}
            >
              <motion.img
                src={battlePoster.url}
                alt="Two artists in a live head-to-head music battle on Tunevio"
                loading="lazy"
                animate={{ opacity: battleShown ? 1 : 0, scale: battleShown ? 1 : 1.12 }}
                transition={{ duration: 1.2, ease: easeOutExpo }}
                whileHover={{ scale: 1.04 }}
                className="welcome-battle-img w-full"
              />
              <motion.span
                className="welcome-scan"
                aria-hidden="true"
                variants={scanVariants}
                initial="hidden"
                animate={battleShown ? "show" : "hidden"}
                transition={{ duration: 1.25, ease: "easeInOut" }}
              />
              <span className="welcome-shine" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* App showcase */}
      <section className="welcome-showcase relative px-5 sm:px-10 pb-20" aria-labelledby="showcase-heading">
        <div className="mx-auto max-w-5xl">
          <div ref={showcaseRef} className="welcome-showcase-stage">
            <div className={`welcome-showcase-frame${showcaseShown ? " is-revealed" : ""}`}>
              <img
                src={appShowcase.url}
                alt="Tunevio on three phones: search and browse, home dashboard and now playing"
                loading="lazy"
                className="welcome-showcase-img block h-auto w-full"
              />
              <span className="welcome-shine" aria-hidden="true" />
            </div>
          </div>
          <h2 id="showcase-heading" className="mt-8 text-center text-xl sm:text-2xl font-semibold">
            Tunevio, right in your hand
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Search, play and discover in one place — built for artists, listeners and hosts.
          </p>
        </div>
      </section>

      <section className="px-5 sm:px-10 pb-24" aria-labelledby="community-images-heading">
        <div className="mx-auto max-w-6xl">
          <h2 id="community-images-heading" className="text-3xl sm:text-4xl text-center">Inside Tunevio</h2>
          <motion.div
            variants={galleryVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            className="tv-scroll mt-10 flex gap-6 overflow-x-auto pb-4 -mx-5 px-5 sm:-mx-10 sm:px-10 lg:mx-0 lg:px-1"
          >
            {welcomeScreens.map((screen) => (
              <motion.figure key={screen.title} variants={screenVariants} className="welcome-screen w-64 shrink-0 sm:w-72 lg:w-80">
                <div className="welcome-screen-frame relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-lg bg-background border border-border">
                  <motion.img
                    variants={screenImageVariants}
                    src={screen.image.url}
                    alt={screen.alt}
                    loading="lazy"
                    whileHover={{ scale: 1.06 }}
                    transition={{ duration: 0.6, ease: easeOutExpo }}
                    className="welcome-img h-full w-full object-contain"
                  />
                  <motion.span className="welcome-scan" aria-hidden="true" variants={scanVariants} />
                  <span className="welcome-shine" aria-hidden="true" />
                </div>
                <figcaption className="mt-4 flex items-center justify-between text-base font-medium">{screen.title}<span aria-hidden="true" className="welcome-caption-line" /></figcaption>
              </motion.figure>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Story highlights — alternating image/text rows */}
      <section className="relative px-5 sm:px-10 pb-24" aria-label="Why Tunevio">
        <div className="mx-auto max-w-6xl space-y-16 sm:space-y-20">
          {highlights.map((h, i) => (
            <div
              key={h.title}
              className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.6 }}
                className={i % 2 === 1 ? "lg:order-2" : ""}
              >
                <div className="welcome-battle-frame relative overflow-hidden rounded-lg border border-border is-revealed">
                  <motion.img
                    src={h.image.url}
                    alt={h.alt}
                    loading="lazy"
                    whileHover={{ scale: 1.04 }}
                    transition={{ duration: 0.6, ease: easeOutExpo }}
                    className="welcome-battle-img aspect-[4/3] w-full object-cover"
                  />
                  <span className="welcome-shine" aria-hidden="true" />
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className={i % 2 === 1 ? "lg:order-1" : ""}
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-foreground/5 px-3 py-1 text-xs text-muted-foreground">
                  <Music2 className="h-3.5 w-3.5 text-primary" />
                  <span>{h.kicker}</span>
                </div>
                <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-normal">
                  {h.title}
                </h2>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
                  {h.desc}
                </p>
              </motion.div>
            </div>
          ))}
        </div>
      </section>

      {/* Feature showcase */}
      <section className="relative px-5 sm:px-10 pb-24" aria-labelledby="features-heading">
        <div className="mx-auto max-w-6xl">
          <div className="text-center max-w-2xl mx-auto">
            <h2
              id="features-heading"
              className="text-3xl sm:text-5xl font-bold tracking-normal"
            >
              Everything Happens <span className="text-primary">Here</span>
            </h2>
            <p className="mt-4 text-muted-foreground">
              Real features, live today — streaming, battles, stores, and
              community in one place.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="welcome-feature rounded-lg border border-border bg-card p-6 hover:border-primary/40 transition-colors"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 border border-primary/20">
                  <f.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="relative px-5 sm:px-10 pb-24 scroll-mt-20"
        aria-labelledby="how-heading"
      >
        <div className="mx-auto max-w-4xl">
          <h2
            id="how-heading"
            className="text-center text-3xl sm:text-4xl font-bold tracking-normal"
          >
            How Tunevio Works
          </h2>
          <div className="mt-12 space-y-4">
            {steps.map((step, i) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="flex items-start gap-5 rounded-lg border border-border bg-card p-6 "
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-foreground">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-semibold text-lg">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Button asChild variant="outline" className="welcome-action"><a
              href={account("/signup")}
              onClick={() => trackCta("footer-join")}
              className="welcome-primary inline-flex items-center justify-center gap-2 rounded-full bg-primary px-10 py-4 font-semibold text-foreground hover:bg-primary/85 transition-colors"
            >
              Join Tunevio — It’s Free to Start
              <ArrowRight className="h-4 w-4" />
            </a></Button>
            <p className="mt-3 text-xs text-foreground/50">
              Free to start. Optional paid plans are explained on our{" "}
              <a href="/pricing" className="underline hover:text-foreground/80">
                pricing page
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-border px-5 sm:px-10 py-10">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src={tunevioLogo.url} alt="Tunevio" className="h-8 w-auto" />
            <span className="text-xs text-foreground/50">
              Tunevio
            </span>
          </div>
          <nav
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground"
            aria-label="Footer"
          >
            <a href="/blog" className="hover:text-foreground transition-colors">Blog</a>
            <a href="/pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="/contact" className="hover:text-foreground transition-colors">Contact</a>
            <a href="/terms" className="hover:text-foreground transition-colors">Terms</a>
            <a href="/privacy" className="hover:text-foreground transition-colors">Privacy</a>
            <a href="/acceptable-use" className="hover:text-foreground transition-colors">
              Acceptable Use
            </a>
          </nav>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}
