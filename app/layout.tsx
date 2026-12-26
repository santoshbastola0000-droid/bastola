import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { QueryClientProviderWrapper } from "@/app/providers";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SessionChecker } from "@/components/SessionChecker";
import { IntentVideoWarmup } from "@/components/IntentVideoWarmup";
import { GlobalChatbot } from "@/components/GlobalChatbot";
import { SiteSoundEffects } from "@/components/SiteSoundEffects";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { RoomKhojAIFloatingButton } from "@/components/RoomKhojAIFloatingButton";
import { GuestLoginPopup } from "@/components/GuestLoginPopup";
import { OutsideQuietGame } from "@/components/QuietGameOverlays";
import { GlobalIncomingCall } from "@/components/GlobalIncomingCall";
import { AiOwnerIncomingVoice } from "@/components/AiOwnerIncomingVoice";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import { AutoPushPermission } from "@/components/AutoPushPermission";
import { AutoLocationUpdate } from "@/components/AutoLocationUpdate";
import { PermissionStatusSync } from "@/components/PermissionStatusSync";
import { EngagementTracker } from "@/components/EngagementTracker";
import { SiteNoticeBanner } from "@/components/common/site-notice";
import { RoomKhojStartupSplash } from "@/components/RoomKhojStartupSplash";
import { SecurityChallengeGate } from "@/components/SecurityChallengeGate";
import { BackHistoryTracker } from "@/components/common/BackButton";
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.roomkhoj.com/#organization",
      name: "RoomKhoj",
      url: "https://www.roomkhoj.com",
      logo: {
        "@type": "ImageObject",
        url: "https://www.roomkhoj.com/roomkhoj-logo-20261030.png",
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://www.roomkhoj.com/#website",
      name: "RoomKhoj",
      url: "https://www.roomkhoj.com",
      publisher: {
        "@id": "https://www.roomkhoj.com/#organization",
      },
      inLanguage: ["en-NP", "ne-NP"],
      potentialAction: {
        "@type": "SearchAction",
        target: "https://www.roomkhoj.com/search?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.roomkhoj.com"),

  title: {
    default: "RoomKhoj | Rooms for Rent & Jobs in Nepal",
    template: "%s | RoomKhoj",
  },

  description:
    "Find rooms, flats, apartments and houses for rent in Nepal. Search room rentals and job opportunities in Pokhara with RoomKhoj.",

  applicationName: "RoomKhoj",
  creator: "RoomKhoj",
  publisher: "RoomKhoj",

  keywords: [
    "RoomKhoj",
    "rooms for rent in Nepal",
    "room rental Pokhara",
    "room for rent in Pokhara",
    "jobs in Pokhara",
    "job vacancy in Pokhara",
    "flat for rent in Nepal",
  ],

  openGraph: {
    title: "RoomKhoj | Rooms for Rent & Jobs in Nepal",
    description:
      "Find rental rooms, flats, houses and job opportunities in Nepal with RoomKhoj.",
    url: "https://www.roomkhoj.com",
    siteName: "RoomKhoj",
    locale: "en_NP",
    type: "website",
    images: [
      {
        url: "/roomkhoj-logo-20261030.png",
        width: 1254,
        height: 1254,
        alt: "RoomKhoj",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "RoomKhoj | Rooms for Rent & Jobs in Nepal",
    description:
      "Find rental rooms and job opportunities in Nepal with RoomKhoj.",
    images: ["/roomkhoj-logo-20261030.png"],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  icons: {
    icon: "/roomkhoj-logo-20261030.png",
    apple: "/roomkhoj-logo-20261030.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4155800281448057"
          crossOrigin="anonymous"
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
        <SiteSoundEffects />
        <RoomKhojStartupSplash />
        <SecurityChallengeGate />
        <LanguageProvider>
        <BackHistoryTracker />
        <SessionChecker />
        <OutsideQuietGame><AutoPushPermission /></OutsideQuietGame>
        <AutoLocationUpdate />
        <PermissionStatusSync />
        <EngagementTracker />
        <QueryClientProviderWrapper>
          <TooltipProvider>
            <IntentVideoWarmup />
            <OutsideQuietGame><GuestLoginPopup /></OutsideQuietGame>
            <OutsideQuietGame><GlobalIncomingCall /></OutsideQuietGame>
            <AiOwnerIncomingVoice />
            <OutsideQuietGame><PwaInstallPrompt /></OutsideQuietGame>
            <OutsideQuietGame><SiteNoticeBanner /></OutsideQuietGame>
            {children}

          <OutsideQuietGame><RoomKhojAIFloatingButton /></OutsideQuietGame>
          <OutsideQuietGame><MobileBottomNav /></OutsideQuietGame>           
          <OutsideQuietGame><GlobalChatbot /></OutsideQuietGame>
          </TooltipProvider>
          <Toaster />
        </QueryClientProviderWrapper>
        </LanguageProvider>
      </body>
    </html>
  );
}
