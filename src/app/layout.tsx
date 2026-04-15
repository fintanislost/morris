import type { Metadata } from "next";
import { Crimson_Pro, Albert_Sans } from "next/font/google";
import Image from "next/image";
import "./globals.css";

const crimsonPro = Crimson_Pro({
  subsets: ["latin"],
  variable: "--font-crimson-pro",
  display: "swap",
  style: ["normal", "italic"],
});

const albertSans = Albert_Sans({
  subsets: ["latin"],
  variable: "--font-albert-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Morris — Craft Stash Manager",
  description:
    "Find the exact stamp, die, stencil, or sentiment you own — in under 10 seconds.",
  icons: {
    icon: "/assets/morris.png",
    apple: "/assets/morris.png",
  },
  other: { "theme-color": "#FBF8F3" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${crimsonPro.variable} ${albertSans.variable}`}>
      <body>
        <div className="min-h-screen flex flex-col">
          {/* ── Navigation ──────────────────────────────── */}
          <header className="sticky top-0 z-50 bg-cream/97 backdrop-blur-sm border-b border-rule">
            <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
              <a href="/" className="group flex items-center gap-2.5">
                <Image
                  src="/assets/morris.png"
                  alt="Morris the cat"
                  width={32}
                  height={32}
                  className="rounded-full shadow-sm transition-transform group-hover:scale-105"
                />
                <span className="font-serif italic text-2xl tracking-tight text-espresso transition-colors group-hover:text-terracotta">
                  Morris
                </span>
              </a>

              <nav className="flex items-center gap-7">
                <a
                  href="/"
                  className="nav-link text-[13px] font-medium tracking-wide uppercase text-walnut"
                >
                  Stash
                </a>
                <a
                  href="/search"
                  className="nav-link text-[13px] font-medium tracking-wide uppercase text-walnut"
                >
                  Search
                </a>
                <a
                  href="/projects"
                  className="nav-link text-[13px] font-medium tracking-wide uppercase text-walnut"
                >
                  Projects
                </a>
                <a
                  href="/shopping"
                  className="nav-link text-[13px] font-medium tracking-wide uppercase text-walnut"
                >
                  Shop
                </a>
                <a
                  href="/palettes"
                  className="nav-link text-[13px] font-medium tracking-wide uppercase text-walnut"
                >
                  Palettes
                </a>
                <a
                  href="/locations"
                  className="nav-link text-[13px] font-medium tracking-wide uppercase text-walnut"
                >
                  Locations
                </a>
              </nav>
            </div>
          </header>

          {/* ── Main ────────────────────────────────────── */}
          <main className="flex-1 px-6 py-8 max-w-5xl mx-auto w-full">
            {children}
          </main>

          {/* ── Footer ──────────────────────────────────── */}
          <footer className="border-t border-rule px-6 py-5">
            <div className="max-w-5xl mx-auto flex items-center justify-between text-xs text-stone">
              <span className="flex items-center gap-1.5">
                <Image
                  src="/assets/morris.png"
                  alt=""
                  width={16}
                  height={16}
                  className="rounded-full opacity-60"
                />
                <span className="font-serif italic">Morris</span>
              </span>
              <span>Your craft stash, searchable.</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
