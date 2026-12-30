"use client";
import { BrandImage } from "@/components/BrandImage";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Building2,
  PlusCircle,
  Wallet,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  Clock,
  CheckCircle,
  ClipboardList,
  X,
  Globe,
  UserCircle,
  Users,
  Bell,
  MessageSquare,
  ShieldAlert,
  Gift,
  MapPin,
  Video,
  Armchair,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useUserStore } from "@/stores/user-store";
import { useLogout } from "@/hooks/useLogout";
import { LogoutConfirmDialog } from "@/components/LogoutConfirmDialog";
import { useQuery } from "@tanstack/react-query";
import { officeService } from "@/http/services/office.service";
import { staffTrackingService } from "@/http/services/staff-tracking.service";

const navItems = [
  { title: "Office", href: "/user/dashboard/office", icon: Armchair },
  { title: "Office Reception", href: "/user/dashboard/office/reception", icon: Armchair },
  { title: "Dashboard", href: "/user/dashboard", icon: Home },
  { title: "Profile", href: "/user/dashboard/profile", icon: UserCircle },
  { title: "Friends", href: "/user/dashboard/people", icon: Users },
  {
    title: "Alert Preferences",
    href: "/user/dashboard/preferences",
    icon: Bell,
  },
  {
    title: "Room Requests",
    href: "/user/dashboard/room-requests",
    icon: MessageSquare,
  },
  {
    title: "Safety Reports",
    href: "/user/dashboard/reports",
    icon: ShieldAlert,
  },
  { title: "My Rooms", href: "/user/dashboard/rooms", icon: Building2 },
  {
    title: "Add New Room",
    href: "/user/dashboard/rooms/create",
    icon: PlusCircle,
  },
  {
    title: "Pending Approvals",
    href: "/user/dashboard/rooms/pending",
    icon: Clock,
  },
  {
    title: "Approved Rooms",
    href: "/user/dashboard/rooms/approved",
    icon: CheckCircle,
  },
  { title: "Wallet", href: "/user/dashboard/wallet", icon: Wallet },
  { title: "Office CCTV", href: "/staff/cctv", icon: Video },
  { title: "Daily Tasks", href: "/staff/tasks", icon: ClipboardList },
  {
    title: "Staff Tracking",
    href: "/staff/tracking",
    icon: MapPin,
  },
  {
    title: "Invite & Earn",
    href: "/user/dashboard/referrals",
    icon: Gift,
  },
];

interface UserSidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (v: boolean) => void;
  isMobile?: boolean;
  onClose?: () => void;
}

// ── Single nav link ──────────────────────────────────────────────────────────
function NavLink({
  item,
  collapsed,
  onClick,
}: {
  item: (typeof navItems)[number];
  collapsed: boolean;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const isActive = pathname === item.href;
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium cursor-pointer",
        collapsed ? "justify-center" : "",
        isActive
          ? "bg-red-600 text-white shadow-md shadow-red-900/40"
          : "text-gray-300 hover:bg-white/10 hover:text-white",
      )}
    >
      <Icon className="h-[18px] w-[18px] flex-shrink-0" />
      {!collapsed && <span className="flex-1 truncate">{item.title}</span>}
      {!collapsed && isActive && (
        <span className="w-1.5 h-1.5 rounded-full bg-white/70 flex-shrink-0" />
      )}
    </Link>
  );
}

// ── Sidebar body shared between desktop + mobile ──────────────────────────────
function SidebarBody({
  collapsed,
  onNavClick,
  onCollapse,
  showCollapseBtn,
  cctvAllowed,
  staffTrackingAllowed,
  officeReceptionAllowed,
}: {
  collapsed: boolean;
  onNavClick?: () => void;
  onCollapse?: () => void;
  showCollapseBtn?: boolean;
  cctvAllowed: boolean;
  staffTrackingAllowed: boolean;
  officeReceptionAllowed: boolean;
}) {
  const router = useRouter();
  const { user } = useUserStore();
  const { logout } = useLogout();
  const [showLogout, setShowLogout] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push("/auth/login");
  };

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : (user?.email?.slice(0, 2).toUpperCase() ?? "U");

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-gray-900 via-gray-900 to-gray-800">
      {/* ── Logo / brand ── */}
      <div className={cn("flex items-center justify-between px-4 h-16 border-b border-white/10 shrink-0", collapsed && "h-auto flex-col gap-1 px-2 py-2")}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <BrandImage compact={collapsed} className={collapsed ? undefined : "h-10 w-36 sm:w-36"} />
            {!collapsed && <p className="text-[10px] text-gray-400">User Dashboard</p>}
          </div>
        </div>
        {showCollapseBtn && (
          <button
            type="button"
            onClick={onCollapse}
            className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex-shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* ── User pill (expanded only) ── */}
      {!collapsed && user && (
        <div className="mx-3 mt-3 px-3 py-2.5 bg-white/5 rounded-xl border border-white/10 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center flex-shrink-0 text-white text-xs font-bold">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              {user.name || "User"}
            </p>
            <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
          </div>
        </div>
      )}

      {/* ── Nav items ── */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5 mt-2">
        <TooltipProvider delayDuration={0}>
          {navItems.map((item) => {
            if (item.href === "/staff/cctv" && !cctvAllowed) return null;
            if (item.href === "/user/dashboard/office/reception" && !officeReceptionAllowed) return null;
            if ((item.href === "/staff/tracking" || item.href === "/staff/tasks") && !staffTrackingAllowed) {
              return null;
            }

            return collapsed && mounted ? (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <div>
                    <NavLink
                      item={item}
                      collapsed={collapsed}
                      onClick={onNavClick}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium">
                  {item.title}
                </TooltipContent>
              </Tooltip>
            ) : (
              <NavLink
                key={item.href}
                item={item}
                collapsed={collapsed}
                onClick={onNavClick}
              />
            );
          })}
        </TooltipProvider>
      </nav>

      {/* ── Footer actions ── */}
      <div className="p-3 border-t border-white/10 shrink-0 space-y-0.5">
        <TooltipProvider delayDuration={0}>
          {collapsed && mounted ? (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      router.push("/");
                      onNavClick?.();
                    }}
                    className="w-full flex justify-center p-2.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Globe className="w-[18px] h-[18px]" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">View Site</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShowLogout(true)}
                    className="w-full flex justify-center p-2.5 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-[18px] h-[18px]" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Logout</TooltipContent>
              </Tooltip>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  router.push("/");
                  onNavClick?.();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-colors text-sm font-medium cursor-pointer"
              >
                <Globe className="w-[18px] h-[18px] flex-shrink-0" />
                <span>View Site</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLogout(true)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors text-sm font-medium cursor-pointer"
              >
                <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
                <span>Logout</span>
              </button>
            </>
          )}
        </TooltipProvider>
      </div>

      <LogoutConfirmDialog
        open={showLogout}
        onOpenChange={setShowLogout}
        onConfirm={handleLogout}
      />
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ── EXPORTED SIDEBAR ────────────────────────────────────────
// ════════════════════════════════════════════════════════════
export function UserSidebar({
  isCollapsed,
  setIsCollapsed,
  isMobile = false,
  onClose,
}: UserSidebarProps) {
  const user = useUserStore((state) => state.user);
  const officeAccess = useQuery({ queryKey: ["office-reception-access", user?.id], queryFn: officeService.access, enabled: Boolean(user?.id), retry: false, refetchInterval: 30000 });
  const officeReceptionAllowed = Boolean(user?.id && officeAccess.data?.allowed && !officeAccess.isError);
  const [cameraUser, setCameraUser] = useState("");
  const [staffTrackingAllowed, setStaffTrackingAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!user?.id) {
      setStaffTrackingAllowed(false);
      return;
    }

    void staffTrackingService
      .getAccess()
      .then((result) => {
        if (!cancelled) {
          setStaffTrackingAllowed(Boolean(result?.allowed));
          setCameraUser(result && "cctv" in result && result.cctv === true ? String(user?.id) : "");
        }
      })
      .catch(() => {
        if (!cancelled) setStaffTrackingAllowed(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Mobile mode: the drawer open/close is controlled by the parent (UserLayout)
  // via onClose callback. The hamburger button is rendered inside UserHeader.
  if (isMobile) {
    return (
      // Full-height drawer — parent handles the translate via className
      <div className="h-full flex flex-col">
        <div className="relative flex flex-col h-full">
          {/* Close button inside drawer */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-10 w-8 h-8 rounded-lg bg-white/10 text-gray-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <SidebarBody
            collapsed={false}
            onNavClick={onClose}
            cctvAllowed={Boolean(user?.id) && cameraUser === String(user?.id)} staffTrackingAllowed={staffTrackingAllowed} officeReceptionAllowed={officeReceptionAllowed}
          />
        </div>
      </div>
    );
  }

  // Desktop
  return (
    <div className="h-full flex flex-col">
      <SidebarBody
        collapsed={isCollapsed}
        onCollapse={() => setIsCollapsed(!isCollapsed)}
        showCollapseBtn
        cctvAllowed={Boolean(user?.id) && cameraUser === String(user?.id)} staffTrackingAllowed={staffTrackingAllowed} officeReceptionAllowed={officeReceptionAllowed}
      />
    </div>
  );
}

