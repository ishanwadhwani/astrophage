"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FileText,
  Store,
  ChartNoAxesCombined,
  NotebookText,
  Settings,
  Cable,
  LogOut,
  X,
  Wallet,
  UsersRound,
  Receipt,
  ChevronDown,
  LifeBuoy,
  PanelLeftClose,
  PanelLeft,
  Bell,
  Building2,
} from "lucide-react";

import { logout } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Tooltip } from "@/components/ui/Tooltip";
import NotificationBell from "./NotificationBell";

const BusinessSwitcher = dynamic(() => import("./BusinessSwitcher"), {
  ssr: false,
});

type StoredUser = {
  name?: string;
  business?: { name?: string; role?: string };
} | null;

const topNavItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Clients", href: "/clients", icon: Users },
  { label: "Invoices", href: "/invoices", icon: FileText },
];

const bottomNavItems = [
  { label: "Cashflow", href: "/cashflow", icon: ChartNoAxesCombined },
  { label: "Reports", href: "/reports", icon: NotebookText },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Help", href: "/help", icon: LifeBuoy },
];

const expenseChildren = [
  { label: "Vendors & Bills", href: "/vendors", icon: Store },
  { label: "Payroll", href: "/expenses/payroll", icon: UsersRound },
  { label: "Other Expenses", href: "/expenses/others", icon: Receipt },
];

interface SidebarProps {
  onClose?: () => void;
  onCollapse?: () => void;
  isCollapsed?: boolean;
}

// Shared icon button used in the collapsed rail
function RailItem({
  icon: Icon,
  label,
  href,
  active = false,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  href?: string;
  active?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}) {
  const cls = `flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200 cursor-pointer ${
    active
      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
      : "text-muted-foreground hover:bg-muted hover:text-foreground"
  }`;
  return (
    <Tooltip content={label} side="right" delay={0}>
      {href ? (
        <Link href={href} onClick={(e) => e.stopPropagation()} className={cls}>
          <Icon className="w-5 h-5 shrink-0" />
        </Link>
      ) : (
        <button onClick={onClick} className={cls}>
          <Icon className="w-5 h-5 shrink-0" />
        </button>
      )}
    </Tooltip>
  );
}

export default function SidebarNew({ onClose, onCollapse, isCollapsed }: SidebarProps) {
  const pathname = usePathname();
  const [user, setUser] = useState<StoredUser>(null);
  const [mounted, setMounted] = useState(false);
  const [manualOverride, setManualOverride] = useState<boolean | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const stored = localStorage.getItem("user");
      if (stored) {
        try { setUser(JSON.parse(stored)); } catch {}
      }
      setMounted(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  const onExpenseRoute = expenseChildren.some((c) => pathname.startsWith(c.href));
  const expensesOpen = manualOverride ?? onExpenseRoute;
  const canSeeSettings = !user || can("settings:edit") || can("team:manage");
  const canSeeExpenses = !user || can("expense:view");
  const filteredBottom = bottomNavItems.filter((item) =>
    item.href === "/settings" ? canSeeSettings : true,
  );
  const expensesGroupActive = expenseChildren.some((c) => isActive(c.href));
  const initial = user?.name?.charAt(0)?.toUpperCase() ?? "U";
  const bizInitial = user?.business?.name?.charAt(0)?.toUpperCase() ?? "B";

  // Expanded nav link renderer
  const renderNavLink = (
    item: { label: string; href: string; icon: typeof LayoutDashboard },
    idx: number,
  ) => {
    const active = isActive(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClose}
        style={{ transitionDelay: mounted ? `${idx * 35}ms` : "0ms" }}
        className={`
          group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium
          transition-all duration-200 overflow-hidden
          ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"}
          ${active
            ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
            : "text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-0.5"
          }
        `}
      >
        {active && <span className="pointer-events-none absolute inset-0 bg-linear-to-r from-white/10 to-transparent" />}
        <Icon className={`w-5 h-5 shrink-0 transition-transform duration-200 ${active ? "text-primary-foreground" : "group-hover:scale-110"}`} />
        <span className="truncate">{item.label}</span>
        {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-foreground/60 shrink-0" />}
      </Link>
    );
  };

  return (
    <aside
      className={`flex h-full w-full flex-col bg-card border-r border-border ${
        isCollapsed ? "cursor-ew-resize" : ""
      }`}
      onClick={isCollapsed ? onCollapse : undefined}
    >
      {/* ── Header ── */}
      {isCollapsed ? (
        <div className="group h-16 shrink-0 flex items-center justify-center border-b border-border">
          <div className="relative flex h-8 w-8 items-center justify-center">
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-primary shadow-md shadow-primary/30 transition-opacity duration-150 group-hover:opacity-0">
              <Cable className="w-4 h-4 text-white" />
            </div>
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity duration-150">
              <PanelLeft className="w-5 h-5" />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary shadow-md shadow-primary/30">
              <Cable className="w-4 h-4 text-white" />
            </div>
            <div className="leading-none">
              <span className="block text-sm font-bold tracking-tight text-foreground">CashFlow</span>
              <span className="block text-[10px] text-muted-foreground mt-0.5">Command</span>
            </div>
          </div>
          {onCollapse && (
            <button onClick={onCollapse} aria-label="Collapse sidebar"
              className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-muted hover:text-foreground">
              <PanelLeftClose className="w-4.5 h-4.5" />
            </button>
          )}
          {onClose && (
            <button onClick={onClose} aria-label="Close sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-muted hover:text-foreground lg:hidden">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* ── Navigation ── */}
      {isCollapsed ? (
        // Collapsed rail: all items as icon-only with instant custom tooltips on the right
        <nav className="flex-1 overflow-y-auto hide-scrollbar py-3 flex flex-col items-center gap-1 px-2.5">
          {topNavItems.map((item) => (
            <RailItem key={item.href} icon={item.icon} label={item.label} href={item.href} active={isActive(item.href)} />
          ))}

          {/* Expense children shown individually — no Wallet accordion needed */}
          {canSeeExpenses && (
            <>
              {/* Subtle visual separator */}
              <div className="w-5 h-px bg-border/60 my-1 shrink-0" />
              {expenseChildren.map((child) => (
                <RailItem key={child.href} icon={child.icon} label={child.label} href={child.href} active={isActive(child.href)} />
              ))}
              <div className="w-5 h-px bg-border/60 my-1 shrink-0" />
            </>
          )}

          {filteredBottom.map((item) => (
            <RailItem key={item.href} icon={item.icon} label={item.label} href={item.href} active={isActive(item.href)} />
          ))}
        </nav>
      ) : (
        // Expanded: full nav with labels
        <nav className="flex-1 overflow-y-auto hide-scrollbar px-3 py-4 space-y-0.5">
          {topNavItems.map((item, idx) => renderNavLink(item, idx))}

          {canSeeExpenses && (
            <div
              style={{ transitionDelay: mounted ? `${topNavItems.length * 35}ms` : "0ms" }}
              className={`transition-all duration-200 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"}`}
            >
              <button
                onClick={() => setManualOverride(!expensesOpen)}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  expensesGroupActive && !expensesOpen
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Wallet className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span className="flex-1 truncate text-left">Expenses</span>
                <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ${expensesOpen ? "rotate-180" : ""}`} />
              </button>

              <div className={`grid transition-all duration-200 ${expensesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                <div className="overflow-hidden">
                  <div className="ml-3 mt-1 space-y-0.5 border-l border-border pl-3">
                    {expenseChildren.map((child) => {
                      const active = isActive(child.href);
                      const ChildIcon = child.icon;
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={onClose}
                          className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
                            active
                              ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-0.5"
                          }`}
                        >
                          <ChildIcon className={`w-4 h-4 shrink-0 transition-transform duration-200 ${active ? "text-primary-foreground" : "group-hover:scale-110"}`} />
                          <span className="truncate">{child.label}</span>
                          {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-foreground/60 shrink-0" />}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {filteredBottom.map((item, idx) => renderNavLink(item, topNavItems.length + 1 + idx))}
        </nav>
      )}

      {/* ── Bottom sections — full only in expanded mode ── */}
      {!isCollapsed && (
        <>
          <div className="border-t border-border px-3 py-2">
            <NotificationBell placement="sidebar" />
          </div>
          <div className="border-t border-border">
            <BusinessSwitcher />
          </div>
        </>
      )}

      {/* ── Bottom icons in collapsed mode ── */}
      {isCollapsed && (
        <div
          className={`border-t border-border flex flex-col items-center gap-2 py-3 transition-all duration-500 ${
            mounted ? "opacity-100" : "opacity-0"
          }`}
        >
          {/* Current business */}
          <Tooltip content={user?.business?.name ?? "Switch business"} side="right" delay={0}>
            <button
              onClick={(e) => { e.stopPropagation(); onCollapse?.(); }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold text-foreground cursor-pointer hover:bg-muted/70 transition-all"
            >
              {user?.business?.name ? bizInitial : <Building2 className="w-4 h-4 text-muted-foreground" />}
            </button>
          </Tooltip>

          {/* Notifications */}
          <Tooltip content="Notifications" side="right" delay={0}>
            <button
              onClick={(e) => { e.stopPropagation(); onCollapse?.(); }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground cursor-pointer hover:bg-muted hover:text-foreground transition-all"
            >
              <Bell className="w-4.5 h-4.5" />
            </button>
          </Tooltip>

          {/* User avatar */}
          <Tooltip content={`${user?.name ?? "User"}${user?.business?.role ? ` · ${user.business.role.toLowerCase()}` : ""}`} side="right" delay={0}>
            <button
              onClick={(e) => { e.stopPropagation(); onCollapse?.(); }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary ring-2 ring-primary/10 cursor-pointer hover:ring-primary/30 transition-all"
            >
              {initial}
            </button>
          </Tooltip>
        </div>
      )}

      {/* ── User card in expanded mode ── */}
      {!isCollapsed && (
        <div
          className={`px-3 py-3 border-t border-border transition-all duration-500 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
          }`}
        >
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 px-3 py-2.5 border border-border/60">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary ring-2 ring-primary/10">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground leading-tight">{user?.name ?? "User"}</p>
              <p className="truncate text-[10px] text-muted-foreground mt-0.5 capitalize">
                {user?.business?.role?.toLowerCase() ?? user?.business?.name ?? ""}
              </p>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="shrink-0 flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
