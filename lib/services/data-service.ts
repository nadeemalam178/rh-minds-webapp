import {
  MOCK_ATTENDANCE_TREND,
  MOCK_DEPARTMENTS,
  MOCK_INITIAL_CORRECTIONS,
  MOCK_MONTHLY_ATTENDANCE,
  MOCK_TEAM_MEMBERS,
  MOCK_TODAY_ATTENDANCE,
  MOCK_UPCOMING_HOLIDAY,
} from "@/lib/mock-data/attendance";
import {
  MOCK_ANNOUNCEMENTS,
  MOCK_LEAVE_REQUESTS,
  MOCK_NOTIFICATIONS,
  MOCK_TEAM_ACTIVITY,
} from "@/lib/mock-data/notifications";
import { DEMO_USERS } from "@/lib/mock-data/users";
import type {
  AttendanceRecord,
  CorrectionRequest,
  EmployeeDashboardData,
  ManagerDashboardData,
  NotificationItem,
  OwnerAdminDashboardData,
  UserProfile,
  UserRole,
} from "@/types";

/**
 * Data-service boundary for RH Minds.
 * Uses local mock data + demo localStorage persistence in Phase 2.
 */
export const dataService = {
  getDemoUsers(): Record<UserRole, UserProfile> {
    return DEMO_USERS;
  },

  getEmployeeDashboardData(): EmployeeDashboardData {
    return {
      today: MOCK_TODAY_ATTENDANCE,
      recentAttendance: MOCK_MONTHLY_ATTENDANCE.slice(0, 5),
      upcomingHoliday: MOCK_UPCOMING_HOLIDAY,
      leaveBalance: {
        annual: 12,
        sick: 5,
        casual: 4,
      },
    };
  },

  getMonthlyAttendance(): AttendanceRecord[] {
    return MOCK_MONTHLY_ATTENDANCE;
  },

  getInitialCorrections(): CorrectionRequest[] {
    return MOCK_INITIAL_CORRECTIONS;
  },

  getManagerDashboardData(): ManagerDashboardData {
    const presentToday = MOCK_TEAM_MEMBERS.filter(
      (m) => m.status === "present" || m.status === "late"
    ).length;
    const lateArrivals = MOCK_TEAM_MEMBERS.filter(
      (m) => m.status === "late"
    ).length;
    const incompleteToday = MOCK_TEAM_MEMBERS.filter(
      (m) => m.status === "incomplete"
    ).length;
    const absentToday = MOCK_TEAM_MEMBERS.filter(
      (m) => m.status === "absent" || m.status === "on_leave"
    ).length;

    return {
      teamName: "Core Experience",
      teamSize: MOCK_TEAM_MEMBERS.length,
      presentToday,
      absentToday,
      lateArrivals,
      incompleteToday,
      pendingLeaveRequests: MOCK_LEAVE_REQUESTS.filter(
        (r) => r.status === "pending"
      ).length,
      teamMembers: MOCK_TEAM_MEMBERS,
      leaveRequests: MOCK_LEAVE_REQUESTS,
      recentActivity: MOCK_TEAM_ACTIVITY,
    };
  },

  getOwnerAdminDashboardData(): OwnerAdminDashboardData {
    const totalEmployees = MOCK_DEPARTMENTS.reduce(
      (sum, d) => sum + d.totalEmployees,
      0
    );
    const presentToday = MOCK_DEPARTMENTS.reduce(
      (sum, d) => sum + d.presentCount,
      0
    );
    const lateArrivals = MOCK_DEPARTMENTS.reduce(
      (sum, d) => sum + d.lateCount,
      0
    );
    const onLeaveToday = MOCK_DEPARTMENTS.reduce(
      (sum, d) => sum + d.onLeaveCount,
      0
    );
    const absentToday = Math.max(
      0,
      totalEmployees - presentToday - lateArrivals - onLeaveToday
    );

    return {
      totalEmployees,
      presentToday: presentToday + lateArrivals,
      absentToday,
      lateArrivals,
      onLeaveToday,
      pendingApprovalsCount: MOCK_LEAVE_REQUESTS.filter(
        (r) => r.status === "pending"
      ).length,
      departments: MOCK_DEPARTMENTS,
      attendanceTrend: MOCK_ATTENDANCE_TREND,
      announcements: MOCK_ANNOUNCEMENTS,
      pendingApprovals: MOCK_LEAVE_REQUESTS,
    };
  },

  getNotificationsForRole(role: UserRole): NotificationItem[] {
    return MOCK_NOTIFICATIONS.filter((n) => n.targetRoles.includes(role));
  },
};
