import type {
  AnnouncementRecord,
  AttendanceRecord,
  ChatMessage,
  CompanyHoliday,
  Conversation,
  CorrectionRequest,
  Department,
  DirectoryEmployee,
  LeaveApplication,
  LeavePolicy,
  OrganizationSettings,
  Team,
} from "@/types";

/**
 * Backend-readiness service boundary for upcoming Supabase integration.
 *
 * Phase 1–6 providers persist to versioned localStorage keys:
 * - rhminds_attendance_session_v2 / rhminds_correction_requests_v2
 * - rhminds_workforce_v3
 * - rhminds_leave_v4
 * - rhminds_messages_v5
 * - rhminds_announcements_v5
 * - rhminds_settings_v6
 *
 * In Phase 7, each repository below maps 1:1 to Supabase tables + RLS policies:
 * - employees, departments, teams (WorkforceRepository)
 * - attendance_sessions, attendance_records, attendance_corrections (AttendanceRepository)
 * - leave_policies, leave_balances, leave_applications, leave_adjustments, holidays (LeaveRepository)
 * - conversations, messages, announcements, announcement_acknowledgements (CommunicationRepository)
 * - organization_settings (SettingsRepository)
 */
export interface BackendRepositories {
  workforce: {
    listEmployees: () => Promise<DirectoryEmployee[]>;
    listDepartments: () => Promise<Department[]>;
    listTeams: () => Promise<Team[]>;
  };
  attendance: {
    listHistory: (employeeId: string) => Promise<AttendanceRecord[]>;
    listCorrections: (scopeIds?: string[]) => Promise<CorrectionRequest[]>;
  };
  leave: {
    listApplications: (scopeIds?: string[]) => Promise<LeaveApplication[]>;
    listPolicies: () => Promise<LeavePolicy[]>;
    listHolidays: () => Promise<CompanyHoliday[]>;
  };
  communication: {
    listConversations: (userId: string) => Promise<Conversation[]>;
    listMessages: (conversationId: string) => Promise<ChatMessage[]>;
    listAnnouncements: () => Promise<AnnouncementRecord[]>;
  };
  settings: {
    getOrganizationSettings: () => Promise<OrganizationSettings>;
  };
}
