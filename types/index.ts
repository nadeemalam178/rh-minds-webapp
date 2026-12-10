export type UserRole = "employee" | "manager" | "owner_admin";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  roleLabel: string;
  title: string;
  department: string;
  team: string;
  employeeCode: string;
  avatarInitials: string;
  managerName?: string;
  location: string;
  joinedDate: string;
}

export type AttendanceStatus =
  | "present"
  | "late"
  | "absent"
  | "on_leave"
  | "incomplete"
  | "weekly_off"
  | "holiday"
  | "checked_out";

export type WorkMode = "Office" | "Remote";

export type GpsCaptureState =
  | "permission_required"
  | "capturing"
  | "captured"
  | "permission_denied"
  | "unavailable";

export interface GpsCoordinate {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: string;
  source: "browser" | "simulated";
}

export interface ActiveAttendanceSession {
  dateKey: string; // YYYY-MM-DD
  checkInIso: string;
  checkInDisplay: string;
  checkOutIso: string | null;
  checkOutDisplay: string | null;
  workMode: WorkMode;
  isLate: boolean;
  status: "active" | "completed" | "incomplete";
  checkInGps: GpsCoordinate | null;
  checkOutGps: GpsCoordinate | null;
  gpsState: GpsCaptureState;
  simulatedOffsetMinutes: number; // Demo-only helper to test 9h eligibility
}

export interface TodayAttendance {
  status: AttendanceStatus;
  checkInTime: string | null;
  checkOutTime: string | null;
  workedMinutes: number;
  targetMinutes: number; // 540 = 9 hours
  workMode: WorkMode;
  shiftLabel: string;
}

export interface AttendanceRecord {
  id: string;
  dateKey: string; // YYYY-MM-DD
  date: string;
  day: string;
  checkIn: string;
  checkOut: string;
  totalHours: string;
  elapsedMinutes: number;
  status: AttendanceStatus;
  workMode: WorkMode | "—";
  location: string;
  gpsSummary?: string;
}

export type CorrectionType =
  | "Missed Check-In"
  | "Missed Check-Out"
  | "Late Justification"
  | "Work Mode Update";

export interface CorrectionRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeInitials: string;
  team: string;
  dateKey: string;
  dateLabel: string;
  correctionType: CorrectionType;
  originalSummary: string;
  requestedChange: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  decisionNote?: string;
}

export interface HolidayItem {
  id: string;
  name: string;
  date: string;
  day: string;
  type: "Public Holiday" | "Company Holiday";
  daysRemaining: number;
}

export type NotificationCategory =
  | "meeting"
  | "attendance"
  | "leave"
  | "holiday"
  | "team";

export type NotificationAudienceScope =
  | "company"
  | "department"
  | "team"
  | "individual";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  timestamp: string;
  read: boolean;
  senderRole: "owner_admin" | "manager" | "system";
  senderName: string;
  audienceScope: NotificationAudienceScope;
  targetRoles: UserRole[];
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeInitials: string;
  department: string;
  team: string;
  leaveType: "Annual Leave" | "Sick Leave" | "Casual Leave" | "WFH Request";
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
}

export interface TeamMemberStatus {
  id: string;
  name: string;
  initials: string;
  title: string;
  status: AttendanceStatus;
  checkInTime: string | null;
  workMode: "Office" | "Remote";
  hoursLogged: string;
  gpsLabel: string;
}

export interface TeamActivityItem {
  id: string;
  actorName: string;
  actorInitials: string;
  action: string;
  time: string;
  type: "checkin" | "leave" | "correction" | "update";
}

export interface DepartmentOverview {
  id: string;
  name: string;
  headName: string;
  totalEmployees: number;
  presentCount: number;
  lateCount: number;
  onLeaveCount: number;
  attendanceRate: number;
}

export interface AttendanceTrendPoint {
  day: string;
  date: string;
  presentPct: number;
  latePct: number;
  absentPct: number;
  presentCount: number;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  summary: string;
  publishedBy: string;
  publishedAt: string;
  audience: string;
  priority: "normal" | "important";
}

export type EmploymentStatus = "active" | "inactive";

export interface DirectoryEmployee {
  id: string; // stable internal ID
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  teamId: string | null;
  designation: string;
  managerId: string | null;
  joiningDate: string;
  status: EmploymentStatus;
  avatarInitials: string;
  location: string;
  role: UserRole;
  todayStatus: AttendanceStatus;
  checkInTime: string | null;
  workMode: WorkMode;
  hoursLogged: string;
}

export interface Department {
  id: string;
  name: string;
  headId: string | null;
  description: string;
  isActive: boolean;
}

export interface Team {
  id: string;
  name: string;
  departmentId: string;
  managerId: string | null;
  memberIds: string[];
  description: string;
}

export type LeaveCategoryCode = "CL" | "SL" | "EL" | "LWP" | "OTHER";

export interface LeavePolicy {
  code: LeaveCategoryCode;
  name: string;
  annualQuota: number;
  carryForwardMax: number;
  allowHalfDay: boolean;
  excludeSundays: boolean;
  excludeHolidays: boolean;
  isPaid: boolean;
  isActive: boolean;
}

export type HolidayCategory =
  | "National Holiday"
  | "State Holiday"
  | "Company Holiday"
  | "Department Holiday";

export interface CompanyHoliday {
  id: string;
  name: string;
  dateKey: string; // YYYY-MM-DD
  dateLabel: string;
  day: string;
  type: HolidayCategory;
  description: string;
  departmentId?: string;
  isActive: boolean;
}

export interface LeaveAdjustment {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveCode: LeaveCategoryCode;
  delta: number;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface LeaveBalanceEntry {
  code: LeaveCategoryCode;
  total: number;
  used: number;
}

export interface LeaveAuditEntry {
  action: string;
  by: string;
  at: string;
  note?: string;
}

export interface LeaveApplication {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeInitials: string;
  departmentId: string;
  teamId: string | null;
  leaveCode: LeaveCategoryCode;
  leaveName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dayMode: "full" | "half";
  days: number;
  reason: string;
  attachmentName?: string;
  contactDuringLeave?: string;
  status: "pending" | "approved" | "rejected" | "info_requested" | "cancelled";
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  decisionNote?: string;
  auditTrail: LeaveAuditEntry[];
}

export type ConversationType = "direct" | "group";

export interface MessageAttachment {
  id: string;
  name: string;
  sizeLabel: string;
  mimeType: string;
  storagePath?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  body: string;
  createdAt: string;
  attachment?: MessageAttachment;
  readBy: string[];
}

export interface Conversation {
  id: string;
  type: ConversationType;
  name?: string;
  participantIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementStatus =
  | "draft"
  | "scheduled"
  | "published"
  | "archived";

export type AnnouncementCategory =
  | "Company Policy"
  | "Townhall & Events"
  | "HR & Payroll"
  | "Operations"
  | "Team Update";

export type AnnouncementTargetScope =
  | "organization"
  | "department"
  | "team"
  | "employees";

export interface AnnouncementAcknowledgement {
  employeeId: string;
  employeeName: string;
  acknowledgedAt: string;
}

export interface AnnouncementAuditEntry {
  action: string;
  by: string;
  at: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  summary: string;
  body: string;
  category: AnnouncementCategory;
  priority: "normal" | "important" | "urgent";
  pinned: boolean;
  status: AnnouncementStatus;
  scheduledFor?: string;
  publishedAt?: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  targetScope: AnnouncementTargetScope;
  targetIds: string[];
  requiresAcknowledgement: boolean;
  readBy: string[];
  acknowledgedBy: AnnouncementAcknowledgement[];
  auditTrail: AnnouncementAuditEntry[];
}

export interface OrganizationSettings {
  companyName: string;
  legalName?: string;
  logoUrl?: string;
  tagline: string;
  headquarters: string;
  address?: string;
  website?: string;
  timezone: string;
  currency?: string;
  contactEmail: string;
  contactPhone?: string;
  organizationStatus?: string;
  shiftStartTime: string;
  lateThresholdTime: string;
  minimumShiftMinutes: number;
  includeBreaksInShift: boolean;
  weeklyOffDay: "Sunday" | "Saturday & Sunday";
  allowRemoteCheckIn: boolean;
  captureGpsOnEvents: boolean;
  reservedGeofenceRadiusMeters: number;
  allowEmployeeDirectoryView: boolean;
  allowManagerLeaveApproval: boolean;
  allowManagerCorrectionReview: boolean;
  emailDigestEnabled: boolean;
  attendanceRemindersEnabled: boolean;
  leaveDecisionAlertsEnabled: boolean;
  announcementPushEnabled: boolean;
  compactTables: boolean;
  dateFormat: "MMM DD, YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
  lastUpdatedAt: string;
  lastUpdatedBy: string;
}

export interface EmployeeDashboardData {
  today: TodayAttendance;
  recentAttendance: AttendanceRecord[];
  upcomingHoliday: HolidayItem;
  leaveBalance: {
    annual: number;
    sick: number;
    casual: number;
  };
}

export interface ManagerDashboardData {
  teamName: string;
  teamSize: number;
  presentToday: number;
  absentToday: number;
  lateArrivals: number;
  incompleteToday: number;
  pendingLeaveRequests: number;
  teamMembers: TeamMemberStatus[];
  leaveRequests: LeaveRequest[];
  recentActivity: TeamActivityItem[];
}

export interface OwnerAdminDashboardData {
  totalEmployees: number;
  presentToday: number;
  absentToday: number;
  lateArrivals: number;
  onLeaveToday: number;
  pendingApprovalsCount: number;
  departments: DepartmentOverview[];
  attendanceTrend: AttendanceTrendPoint[];
  announcements: AnnouncementItem[];
  pendingApprovals: LeaveRequest[];
}
