// ============================================================================
// MINUTESMASTER - TYPE DEFINITIONS
// ============================================================================

import { Request } from 'express';

// ============================================================================
// ENUMS (matching PostgreSQL enum types)
// ============================================================================

export enum ActionStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  OVERDUE = 'OVERDUE'
}

export enum LogType {
  INFO = 'INFO',
  UPDATE = 'UPDATE',
  ALERT = 'ALERT'
}

export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  USER = 'user'
}

// ============================================================================
// DATABASE ENTITIES
// ============================================================================

export interface User {
  id: string;
  email: string;
  full_name: string;
  password_hash?: string;
  role: UserRole;
  department?: string;
  is_active: boolean;
  last_login_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface Meeting {
  id: string;
  title: string;
  meeting_date: Date;
  organizer_id: string;
  agenda?: string;
  original_file_name?: string;
  is_archived: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface MeetingAttendee {
  id: string;
  meeting_id: string;
  user_id: string;
  attended: boolean;
  created_at: Date;
}

export interface DiscussionPoint {
  id: string;
  meeting_id: string;
  content: string;
  display_order: number;
  created_at: Date;
}

export interface ActionItem {
  id: string;
  meeting_id: string;
  description: string;
  owner_id?: string;
  owner_name?: string;      // Direct storage for external users
  owner_email?: string;     // Direct storage for external users
  due_date?: Date;
  status: ActionStatus;
  related_discussion_point_id?: string;
  created_at: Date;
  updated_at: Date;
}

export interface ActionItemRemark {
  id: string;
  action_item_id: string;
  user_id?: string;
  content: string;
  is_external: boolean;
  created_at: Date;
}

export interface ActivityLog {
  id: string;
  meeting_id: string;
  user_id?: string;
  action_item_id?: string;
  log_type: LogType;
  message: string;
  metadata?: Record<string, unknown>;
  created_at: Date;
}

export interface UserSession {
  id: string;
  user_id: string;
  token_hash: string;
  ip_address?: string;
  user_agent?: string;
  expires_at: Date;
  created_at: Date;
}

export interface ExternalUpdateToken {
  id: string;
  action_item_id: string;
  token_hash: string;
  expires_at: Date;
  used_at?: Date;
  created_at: Date;
}

export interface EmailNotification {
  id: string;
  action_item_id?: string;
  recipient_email: string;
  subject: string;
  message_id?: string;
  status: 'pending' | 'sent' | 'failed';
  error_message?: string;
  sent_at?: Date;
  created_at: Date;
}

// ============================================================================
// API REQUEST/RESPONSE TYPES
// ============================================================================

// Extended Express Request with authenticated user
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    full_name: string;
    role: UserRole;
  };
}

// Login request body
export interface LoginRequest {
  email: string;
  password: string;
}

// Register request body
export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  department?: string;
}

// JWT Payload
export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// Create meeting request
export interface CreateMeetingRequest {
  title: string;
  meeting_date: string;
  agenda?: string;
  attendee_ids?: string[];
  discussion_points?: string[];
  original_file_name?: string;
}

// Update meeting request
export interface UpdateMeetingRequest {
  title?: string;
  meeting_date?: string;
  agenda?: string;
  is_archived?: boolean;
}

// Create action item request
export interface CreateActionItemRequest {
  description: string;
  owner_id?: string;
  owner_name?: string;      // For external users not in the system
  owner_email?: string;     // For external users not in the system
  due_date?: string;
  status?: ActionStatus;
  related_discussion_point_id?: string;
}

// Update action item request
export interface UpdateActionItemRequest {
  description?: string;
  owner_id?: string;
  owner_name?: string;      // For external users not in the system
  owner_email?: string;     // For external users not in the system
  due_date?: string;
  status?: ActionStatus;
}

// Add remark request
export interface AddRemarkRequest {
  content: string;
}

// External update request (via email link)
export interface ExternalUpdateRequest {
  token: string;
  remarks: string;
}

// Send email request
export interface SendEmailRequest {
  to: string;
  subject: string;
  body: string;
  actionItemId?: string;
  meetingId?: string;
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Dashboard statistics
export interface DashboardStats {
  totalMeetings: number;
  totalActionItems: number;
  openActions: number;
  inProgressActions: number;
  completedActions: number;
  overdueActions: number;
  recentMeetings: MeetingWithDetails[];
}

// Meeting with related data
export interface MeetingWithDetails extends Meeting {
  organizer_name: string;
  organizer_email: string;
  attendees: Array<{
    id: string;
    full_name: string;
    email: string;
  }>;
  discussion_points: DiscussionPoint[];
  action_items: ActionItemWithDetails[];
  activity_logs: ActivityLog[];
}

// Action item with related data
export interface ActionItemWithDetails extends ActionItem {
  owner_name?: string;
  owner_email?: string;
  meeting_title?: string;
  related_discussion_point?: string;
  latest_remark?: string;
  remarks: ActionItemRemark[];
}
