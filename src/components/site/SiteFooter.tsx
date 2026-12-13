import { Link as RouterLink } from "@tanstack/react-router";
import { Youtube, Instagram, Facebook, Twitter, Music2, Linkedin, Mail, MapPin, ArrowRight } from "lucide-react";
import bwfLogo from "@/assets/tunevio-icon.png.asset.json";
import { useAuth } from "@/lib/auth-context";

const socials = [
  { href: "https://youtube.com/@bwfmedia", label: "YouTube", Icon: Youtube },
  { href: "https://instagram.com/bwfmediatv", label: "Instagram", Icon: Instagram },
  { href: "https://tiktok.com/@bwfmediatv", label: "TikTok", Icon: Music2 },
  { href: "https://x.com/bwfmediatv", label: "X / Twitter", Icon: Twitter },
  { href: "https://facebook.com/bwfmediatv", label: "Facebook", Icon: Facebook },
  { href: "https://linkedin.com/company/bwfmediatv", label: "LinkedIn", Icon: Linkedin },
];

const menuGroups: Array<{
  title: string;
  links: Array<{ label: string; to?: string; href?: string; adminOnly?: boolean }>;
}> = [
  {
    title: "Services",
    links: [
      { label: "Studio Bookings", to: "/studio" },
      { label: "Stream Studio", to: "/stream-studio", adminOnly: true },
      { label: "Off Da Block", to: "/off-the-block" },
      { label: "Artist Interviews", href: "/#services" },
      { label: "Music Videos", href: "/#services" },
      { label: "Viral Clips", href: "/#services" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Home", to: "/home" },
      { label: "Why Tunevio", href: "/#why" },
      { label: "Audience", href: "/#audience" },
      { label: "Contact", to: "/contact" },
      { label: "Blog", to: "/blog" },
      { label: "Sitemap", to: "/sitemap" },
    ],
  },
  {
    title: "Bookings",
    links: [
      { label: "Book a Shoot", to: "/studio" },
      { label: "Pricing", href: "/#pricing" },
      { label: "Packages", href: "/#pricing" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign In", to: "/login" },
      { label: "Sign Up", to: "/signup" },
      { label: "Profile", to: "/profile" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Legal Center", to: "/legal" },
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Service", to: "/terms" },
      { label: "Acceptable Use Policy", to: "/acceptable-use" },
      { label: "DMCA Policy", to: "/dmca" },
      { label: "Creator Agreement", to: "/creator-agreement" },
      { label: "Artist Submission Terms", to: "/artist-submission" },
      { label: "Refund Policy", to: "/refund-policy" },
      { label: "Cookie Policy", to: "/cookie-policy" },
    ],
  },
];

export function SiteFooter({ fullWidth = false }: { fullWidth?: boolean }) {
  const auth = useAuth();
  const isAdmin = auth.roles.includes("admin");
  const visibleGroups = menuGroups.map((g) => ({
    ...g,
    links: g.links.filter((l) => !l.adminOnly || isAdmin),
  }));
  return (
    <footer className="bg-black border-t border-white/10">
      {/* Main footer grid */}
      <div className={`${fullWidth ? "w-full" : "max-w-7xl mx-auto"} px-6 md:px-12 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-6`}>
        {/* Brand column */}
        <div className="lg:col-span-2">
          <RouterLink to="/home" className="inline-flex items-center gap-3">
            <img src={bwfLogo.url} alt="Tunevio" className="h-16 w-auto max-w-full object-contain" />
          </RouterLink>
          <p className="mt-4 text-sm text-bone/55 max-w-sm leading-relaxed">
            Where culture goes viral. A premium media network for artists, brands, and the moments that matter.
          </p>
          <div className="mt-4 space-y-2">
            <a
              href="mailto:tunevioapp@gmail.com"
              className="flex items-center gap-2 text-sm text-bone/60 hover:text-blood transition-colors"
            >
              <Mail size={14} className="text-blood" />
              tunevioapp@gmail.com
            </a>
            <div className="flex items-start gap-2 text-sm text-bone/60">
              <MapPin size={14} className="text-blood mt-0.5" />
              <span>By appointment only - Book a session online</span>
            </div>
          </div>
        </div>

        {/* Menu columns */}
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <div className="font-cond font-bold tracking-[0.3em] text-[10px] uppercase text-bone/40 mb-4">
              {group.title}
            </div>
            <ul className="space-y-2.5">
              {group.links.map((link) =>
                link.to ? (
                  <li key={link.label}>
                    <RouterLink
                      to={link.to}
                      className="group inline-flex items-center gap-1.5 text-sm text-bone/70 hover:text-bone transition-colors"
                    >
                      <ArrowRight
                        size={12}
                        className="text-blood opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all"
                      />
                      {link.label}
                    </RouterLink>
                  </li>
                ) : (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="group inline-flex items-center gap-1.5 text-sm text-bone/70 hover:text-bone transition-colors"
                    >
                      <ArrowRight
                        size={12}
                        className="text-blood opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all"
                      />
                      {link.label}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </div>

      {/* Social + bottom bar */}
      <div className="border-t border-white/10">
        <div className={`${fullWidth ? "w-full" : "max-w-7xl mx-auto"} px-6 md:px-12 py-4 flex flex-col sm:flex-row items-center justify-between gap-4`}>
          <div className="flex flex-wrap items-center gap-2">
            {socials.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="w-9 h-9 flex items-center justify-center border border-white/15 text-bone/70 hover:bg-blood hover:border-blood hover:text-white transition-colors"
              >
                <Icon size={16} />
              </a>
            ))}
          </div>
          <div className="font-cond tracking-[0.3em] text-[10px] uppercase text-bone/40 text-center sm:text-right">
            © {new Date().getFullYear()} Tunevio — All rights reserved
          </div>
        </div>
      </div>
    </footer>
  );
}
