import React from "react";
import {
  Calendar,
  CheckSquare,
  Clock,
  Home,
  LayoutDashboard,
  Settings,
  User,
  Users,
} from "lucide-react";
import type { NavItem } from "@/lib/navigation";

export function NavIcon({
  name,
  className = "h-4 w-4",
}: {
  name: NavItem["icon"];
  className?: string;
}) {
  switch (name) {
    case "home":
      return <Home className={className} />;
    case "dashboard":
      return <LayoutDashboard className={className} />;
    case "clock":
      return <Clock className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "users":
      return <Users className={className} />;
    case "check-square":
      return <CheckSquare className={className} />;
    case "user":
      return <User className={className} />;
    case "settings":
      return <Settings className={className} />;
    default:
      return <LayoutDashboard className={className} />;
  }
}
