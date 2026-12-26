"use client";

import { FormEvent, useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  Wallet,
  Loader2,
  Bell,
  Gamepad2, Clapperboard, UserRound, Home, PlusCircle, BriefcaseBusiness, MessageCircle, Truck,
  LayoutDashboard, Building2, Hotel, Gift, ClipboardList, Settings,
  CircleHelp, ChevronDown, ChevronRight, LogOut, Wrench,
  Droplets, Sparkles, Wifi, PhoneCall, UsersRound, Keyboard, Search, type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { useUserStore } from "@/stores/user-store";
import { useLogout } from "@/hooks/useLogout";
import { walletService } from "@/http/services/wallet.service";
import { interCallService } from "@/http/services/inter-call.service";
import { api } from "@/http/api/api";
import { privateApi } from "@/http/api/privateApi";
import useTokenStore from "@/store";

import { Button } from "@/components/ui/button";

import { Logo } from "@/components/Logo";
import { DesktopPrimaryNav } from "@/components/DesktopPrimaryNav";
import { UserMenu } from "@/components/UserMenu";
import { AuthButtons } from "@/components/AuthButtons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { UserAvatar } from "@/components/UserAvatar";
import { MobileMenuDrawer } from "@/components/social/MobileMenuDrawer";
import { UserRole } from "@/types/user.types";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { socialService, type GlobalSearchResult, type SearchSuggestion } from "@/http/services/social.service";

export function NavBar({solid=false}:{solid?:boolean}={}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showAllServices, setShowAllServices] = useState(false);
  const [knownAccounts, setKnownAccounts] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [switchingAccountId, setSwitchingAccountId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchSuggestions, setSearchSuggestions] = useState<GlobalSearchResult | null>(null);
  const [historySuggestions, setHistorySuggestions] = useState<SearchSuggestion[]>([]);
  const { language } = useLanguage();
  const label = (english: string, nepali: string) => language === "ne" ? nepali : english;

  const { user, setUser, clearUser } = useUserStore();
  const { setToken, clearToken } = useTokenStore();
  const { logout } = useLogout();
  const pathname = usePathname();
  const router = useRouter();

  const isAuthenticated = !!user;
  const isHomePage = pathname === "/" && !solid;
  const dashboardHref = user?.role === UserRole.ADMIN ? "/admin/dashboard" : "/user/dashboard";
  const protectedHref = (href: string) => isAuthenticated ? href : "/auth/login";
  const { data: interCallStatus } = useQuery({
    queryKey: ["inter-call-status-navbar"],
    queryFn: () => interCallService.getStatus(),
    enabled: isAuthenticated,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const serviceTiles: { key: string; title: string; icon: LucideIcon; href?: string }[] = [
    { key: "feed", title: label("Feed", "फिड"), icon: Home, href: isAuthenticated?"/feed":"/rooms" },
    { key: "rooms", title: label("Room", "कोठा"), icon: Building2, href: "/rooms" },
    { key: "hotels", title: label("Hotels", "होटल"), icon: Hotel, href: "/hotels" },
    { key: "reels", title: label("Reels", "रिल्स"), icon: Clapperboard, href: "/reels" },
    { key: "profile", title: label("Profile", "प्रोफाइल"), icon: UserRound, href: protectedHref("/user/dashboard/profile") },
    { key: "moving", title: label("Room shifting", "कोठा सार्ने सेवा"), icon: Truck },
    { key: "add", title: label("Post a room", "कोठा पोस्ट गर्नुहोस्"), icon: PlusCircle, href: protectedHref(user?.role === UserRole.ADMIN ? "/admin/dashboard/rooms/create" : "/user/dashboard/rooms/create") },
    { key: "jobs", title: label("Find jobs", "जागिर खोज्नुहोस्"), icon: BriefcaseBusiness, href: "/jobs" },
    { key: "messages", title: label("Messages", "सन्देशहरू"), icon: MessageCircle, href: protectedHref("/messages") },
    { key: "listings", title: label("My rooms", "मेरा कोठाहरू"), icon: Building2, href: protectedHref(user?.role === UserRole.ADMIN ? "/admin/dashboard/rooms" : "/user/dashboard/rooms") },
    { key: "wallet", title: label("Wallet", "वालेट"), icon: Wallet, href: protectedHref("/user/dashboard/wallet") },
    { key: "dashboard", title: label("Dashboard", "ड्यासबोर्ड"), icon: LayoutDashboard, href: protectedHref(dashboardHref) },
    { key: "games", title: label("Game", "गेम"), icon: Gamepad2, href: "/games" },
    { key: "typing", title: label("Typing practice", "टाइपिङ सिक्नुहोस्"), icon: Keyboard, href: "/typing" },
    { key: "post-job", title: label("Post a job", "जागिर पोस्ट गर्नुहोस्"), icon: BriefcaseBusiness, href: protectedHref("/jobs/post") },
    { key: "referrals", title: label("Referrals", "रेफरल"), icon: Gift, href: protectedHref("/user/dashboard/referrals") },
    { key: "requests", title: label("Room requests", "कोठाको अनुरोध"), icon: ClipboardList, href: protectedHref("/user/dashboard/room-requests") },
    { key: "cleaning", title: label("Home cleaning", "घर सरसफाइ"), icon: Sparkles },
    { key: "repairs", title: label("Repairs & electrician", "मर्मत तथा बिजुली"), icon: Wrench },
    { key: "plumbing", title: label("Plumbing", "प्लम्बिङ सेवा"), icon: Droplets },
    { key: "internet", title: label("Internet setup", "इन्टरनेट जडान"), icon: Wifi },
    ...(isAuthenticated && interCallStatus?.enabled ? [{ key: "inter-call", title: label("Inter Call", "इन्टर कल"), icon: PhoneCall, href: "/inter-call" }] : []),
  ];

  const { data: walletBalance, isLoading: walletLoading } = useQuery({
    queryKey: ["wallet-balance"],
    queryFn: () => walletService.getBalance(),
    enabled: isAuthenticated,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("roomkhoj_known_accounts") || "[]") as Array<{ id: string; name: string; email: string }>;
      const accounts = Array.isArray(stored) ? stored.filter((account) => account?.email) : [];
      const currentAccount = user?.id && user?.email ? { id: String(user.id), name: String(user.name || "RoomKhoj user"), email: String(user.email).toLowerCase() } : null;
      const merged = currentAccount ? [currentAccount, ...accounts.filter((account) => account.email.toLowerCase() !== currentAccount.email)] : accounts;
      const nextAccounts = merged.slice(0, 5);
      setKnownAccounts(nextAccounts);
      localStorage.setItem("roomkhoj_known_accounts", JSON.stringify(nextAccounts));
    } catch { setKnownAccounts([]); }
  }, [user?.email]);

  const otherAccounts = knownAccounts.filter((account) => account.email.toLowerCase() !== String(user?.email || "").toLowerCase());
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchSuggestions(null);
      setHistorySuggestions([]);
      setSearchLoading(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      Promise.all([
        socialService.search(query, 5).catch(() => null),
        isAuthenticated
          ? socialService.searchSuggestions(query, "GLOBAL", 4).catch(() => [])
          : Promise.resolve([]),
      ])
        .then(([results, history]) => {
          setSearchSuggestions(results);
          setHistorySuggestions(history);
        })
        .finally(() => setSearchLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery, isAuthenticated]);

  const submitGlobalSearch = (event?: FormEvent) => {
    event?.preventDefault();
    const query = searchQuery.trim();
    if (query.length < 2) return;
    if (isAuthenticated) {
      void socialService.trackSearch({
        query,
        context: "GLOBAL",
        resultCount: suggestionItems.length,
      }).catch(() => undefined);
    }
    setSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(query)}`);
  };

  const suggestionItems = searchSuggestions
    ? [
        // People are intentionally first. Synthetic/content profiles use the
        // same result shape, with a small Content label for recognition.
        ...searchSuggestions.users.slice(0, 4).map((item) => ({
          label: item.name,
          sub: item.isSynthetic ? "Content" : "User",
          href: item.href,
        })),
        ...searchSuggestions.posts.slice(0, 2).map((item) => ({
          label: item.content || "Post",
          sub: item.author?.name || "Post",
          href: item.href,
        })),
        ...searchSuggestions.rooms.slice(0, 2).map((item) => ({
          label: item.title,
          sub: item.address || "Room",
          href: item.href,
        })),
        ...searchSuggestions.jobs.slice(0, 2).map((item) => ({
          label: item.title,
          sub: item.location || "Job",
          href: item.href,
        })),
        ...searchSuggestions.services.slice(0, 2).map((item) => ({
          label: item.title,
          sub: "Service",
          href: item.href,
        })),
      ].slice(0, 8)
    : [];



  const handleSwitchAccount = async (account: { id: string; name: string; email: string }) => {
    setSwitchingAccountId(account.id);
    try {
      const response = await api.post("/user/account-switch", { userId: account.id });
      const accessToken = response.data?.data?.accessToken;
      if (!accessToken) throw new Error("Missing access token");
      setToken(accessToken);
      privateApi.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;
      const userResponse = await privateApi.get("/user/active");
      const nextUser = userResponse.data?.data;
      if (!nextUser) throw new Error("Missing active user");
      setUser(nextUser);
      setMobileOpen(false);
    } catch {
      setMobileOpen(false);
      window.location.assign(`/auth/login?add_account=1&email=${encodeURIComponent(account.email)}`);
    } finally { setSwitchingAccountId(null); }
  };

  const handleAddAccount = () => { clearToken(); clearUser(); setMobileOpen(false); window.location.assign("/auth/login?add_account=1"); };
  const handleLogout = async () => { await logout(); setMobileOpen(false); };

  const headerClasses = `fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${scrolled ? "bg-white/80 backdrop-blur-xl shadow-[0_8px_32px_-4px_rgba(0,0,0,0.08)] border-b border-slate-100/50" : isHomePage ? "bg-transparent" : "bg-white border-b border-slate-100"}`;
  const walletTextColor = scrolled || !isHomePage ? "text-slate-800" : "text-white";

  return (
    <header className={headerClasses}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Logo variant={isHomePage ? "light" : "dark"} scrolled={scrolled} />
          <div className="hidden md:flex md:items-center md:gap-2">
            <div className="relative">
              <form onSubmit={submitGlobalSearch} className={`flex h-10 w-[140px] lg:w-[180px] xl:w-[220px] items-center rounded-full border px-3 transition-all ${scrolled || !isHomePage ? "border-slate-200 bg-white" : "border-white/20 bg-white/10 backdrop-blur-md"}`}>
                <Search className={`h-4 w-4 shrink-0 ${scrolled || !isHomePage ? "text-slate-400" : "text-white/70"}`} />
                <input
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(event) => { setSearchQuery(event.target.value); setSearchOpen(true); }}
                  placeholder={label("Search RoomKhoj", "RoomKhoj मा खोज्नुहोस्")}
                  className={`min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:opacity-70 ${scrolled || !isHomePage ? "text-slate-900 placeholder:text-slate-400" : "text-white placeholder:text-white/70"}`}
                />
              </form>
              {searchOpen && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 top-12 z-[200] w-[360px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                  {searchLoading && <div className="flex items-center gap-2 px-4 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Searching…</div>}
                  {!searchLoading && historySuggestions.length > 0 && (
                    <div className="border-b border-slate-100 bg-red-50/40 px-3 py-2">
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">Suggested searches</div>
                      <div className="flex flex-wrap gap-1.5">
                        {historySuggestions.map((item) => (
                          <button
                            key={item.source + ":" + item.query}
                            type="button"
                            onClick={() => {
                              setSearchQuery(item.query);
                              setSearchOpen(false);
                              router.push(`/search?q=${encodeURIComponent(item.query)}`);
                            }}
                            className="rounded-full border border-red-100 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50"
                          >
                            {item.query}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {!searchLoading && suggestionItems.map((item) => (
                    <Link key={item.href + item.label} href={item.href} onClick={() => {
                      if (isAuthenticated && searchQuery.trim().length >= 2) {
                        void socialService.trackSearch({
                          query: searchQuery.trim(),
                          context: "GLOBAL",
                          resultCount: suggestionItems.length,
                        }).catch(() => undefined);
                      }
                      setSearchOpen(false);
                    }} className="block border-b border-slate-100 px-4 py-3 hover:bg-slate-50">
                      <div className="truncate text-sm font-semibold text-slate-950">{item.label}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{item.sub}</div>
                    </Link>
                  ))}
                  {!searchLoading && suggestionItems.length === 0 && historySuggestions.length === 0 && <div className="px-4 py-4 text-sm text-slate-500">No suggestion found</div>}
                  <button type="button" onClick={() => submitGlobalSearch()} className="w-full bg-slate-50 px-4 py-3 text-left text-sm font-bold text-red-600 hover:bg-red-50">
                    Search all results for “{searchQuery.trim()}”
                  </button>
                </div>
              )}
            </div>
            <DesktopPrimaryNav isAuthenticated={isAuthenticated} light={!scrolled&&isHomePage}/>
            <Link href="/typing" className={`hidden xl:block relative rounded-full px-3 py-2 text-sm font-semibold transition-all duration-200 ${pathname === "/typing" ? "text-[var(--primary)]" : scrolled || !isHomePage ? "text-slate-600 hover:text-slate-900" : "text-white/80 hover:text-white"}`}>{label("Typing", "टाइपिङ")}</Link>
            <div className="hidden xl:block"><LanguageSwitcher /></div>
            {isAuthenticated && <Link href="/user/dashboard/wallet" className={`group hidden lg:flex items-center gap-2 rounded-full border px-3 py-2 transition-all duration-200 ${scrolled || !isHomePage ? "border-slate-200 bg-white hover:border-red-300 hover:bg-red-50" : "border-white/20 bg-white/10 backdrop-blur-md hover:bg-white/20"}`}><div className={`flex h-7 w-7 items-center justify-center rounded-full ${scrolled || !isHomePage ? "bg-red-50 text-red-600" : "bg-white/15 text-white"}`}><Wallet className="h-4 w-4" /></div><div className="flex flex-col leading-none"><span className={`text-[9px] font-medium opacity-60 ${walletTextColor}`}>Balance</span>{walletLoading ? <Loader2 className={`mt-1 h-3.5 w-3.5 animate-spin ${walletTextColor}`} /> : <span className={`mt-1 text-xs font-bold ${walletTextColor}`}>रू {Number(walletBalance?.balance ?? 0).toLocaleString("en-NP")}</span>}</div></Link>}
            {isAuthenticated && <Link href="/user/dashboard" aria-label="Notifications" className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 ${scrolled || !isHomePage ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "border-white/20 bg-white/10 text-white backdrop-blur-md hover:bg-white/20"}`}><Bell className="h-5 w-5" /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" /></Link>}
            {isAuthenticated ? <UserMenu user={user} onLogout={handleLogout} scrolled={scrolled} /> : <AuthButtons scrolled={scrolled && !isHomePage} />}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Search"
              onClick={() => router.push("/search")}
              className={`flex md:hidden h-9 w-9 items-center justify-center rounded-full transition-all ${scrolled || !isHomePage ? "border border-slate-200 bg-white text-slate-700" : "border border-white/20 bg-black/20 text-white"}`}
            >
              <Search className="h-4.5 w-4.5" />
            </button>
            {isAuthenticated && <Link href="/user/dashboard/wallet" aria-label="Wallet" className={`flex md:hidden h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold shadow-sm backdrop-blur-md transition-all ${scrolled || !isHomePage ? "border border-slate-200 bg-white text-slate-800" : "border border-white/20 bg-black/20 text-white"}`}><Wallet className="h-4 w-4 text-red-500" />{walletLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span>रू {Number(walletBalance?.balance ?? 0).toLocaleString("en-NP")}</span>}</Link>}
            <Link href="/user/dashboard" aria-label="Notifications" className={`relative flex md:hidden h-9 w-9 items-center justify-center rounded-full transition-all ${scrolled || !isHomePage ? "border border-slate-200 bg-white text-slate-700" : "border border-white/20 bg-black/20 text-white"}`}><Bell className="h-4.5 w-4.5" /><span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" /></Link>

            <button type="button" aria-label={label("Open services menu", "सेवा मेनु खोल्नुहोस्")} onClick={() => setMobileOpen(true)} className={`relative ${scrolled || !isHomePage ? "text-slate-700" : "text-white"}`}><Menu className="h-5 w-5" /></button>
            <MobileMenuDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} userName={user?.name} />
          </div>
        </div>
      </div>
    </header>
  );
}
