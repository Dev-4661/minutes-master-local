// ============================================================================
// MINUTESMASTER - API SERVICE (Replaces Firebase)
// ============================================================================
// This service handles all API calls to the Express backend
// which in turn communicates with PostgreSQL
// ============================================================================

import { Meeting, ActionItem, ActionStatus } from '../types';

// ============================================================================
// CONFIGURATION
// ============================================================================

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

// ============================================================================
// TOKEN MANAGEMENT
// ============================================================================

let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
  if (token) {
    localStorage.setItem('mom_token', token);
  } else {
    localStorage.removeItem('mom_token');
  }
};

export const getAuthToken = (): string | null => {
  if (!authToken) {
    authToken = localStorage.getItem('mom_token');
  }
  return authToken;
};

// ============================================================================
// HTTP HELPER
// ============================================================================

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

const apiRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> => {
  const token = getAuthToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      console.error(`❌ [API] ${options.method || 'GET'} ${endpoint}:`, data.error);
      return {
        success: false,
        error: data.error || `Request failed with status ${response.status}`,
      };
    }

    return data;
  } catch (error: any) {
    console.error(`❌ [API] Network error for ${endpoint}:`, error.message);
    return {
      success: false,
      error: error.message || 'Network error. Please check your connection.',
    };
  }
};

// ============================================================================
// AUTHENTICATION API
// ============================================================================

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    email: string;
    full_name: string;
    role: string;
    department?: string;
  };
}

export const authApi = {
  login: async (email: string, password: string): Promise<ApiResponse<LoginResponse>> => {
    const response = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    if (response.success && response.data?.token) {
      setAuthToken(response.data.token);
    }
    
    return response;
  },

  register: async (email: string, password: string, fullName: string, department?: string): Promise<ApiResponse<LoginResponse>> => {
    const response = await apiRequest<LoginResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ 
        email, 
        password, 
        full_name: fullName,
        department 
      }),
    });
    
    if (response.success && response.data?.token) {
      setAuthToken(response.data.token);
    }
    
    return response;
  },

  logout: async (): Promise<void> => {
    await apiRequest('/auth/logout', { method: 'POST' });
    setAuthToken(null);
  },

  getProfile: async () => {
    return apiRequest('/auth/me');
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    return apiRequest('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
};

// ============================================================================
// MEETINGS API
// ============================================================================

// Transform API meeting to frontend Meeting type
const transformMeeting = (apiMeeting: any): Meeting => {
  return {
    id: apiMeeting.id,
    title: apiMeeting.title,
    date: apiMeeting.meeting_date?.split('T')[0] || apiMeeting.meeting_date,
    organizer: apiMeeting.organizer_email || apiMeeting.organizer_name || '',
    attendees: (apiMeeting.attendees || []).map((a: any) => a.email || a),
    agenda: apiMeeting.agenda || '',
    discussionPoints: (apiMeeting.discussion_points || []).map((dp: any) => 
      typeof dp === 'string' ? dp : dp.content
    ),
    actionItems: (apiMeeting.action_items || []).map((ai: any) => ({
      id: ai.id,
      description: ai.description,
      owner: ai.owner_name || ai.owner || '',
      ownerEmail: ai.owner_email || '',
      dueDate: ai.due_date?.split('T')[0] || ai.due_date || '',
      status: ai.status as ActionStatus,
      // latest_remark is a string from backend, remarks is an array - use latest_remark
      remarks: ai.latest_remark || (typeof ai.remarks === 'string' ? ai.remarks : '') || '',
      relatedDiscussionPoint: ai.related_discussion_point || '',
    })),
    createdAt: apiMeeting.created_at,
    originalFileName: apiMeeting.original_file_name || '',
    logs: (apiMeeting.activity_logs || []).map((log: any) => ({
      id: log.id,
      timestamp: log.created_at,
      message: log.message,
      type: log.log_type || 'INFO',
    })),
  };
};

export const meetingsApi = {
  // Get all meetings
  getAll: async (): Promise<ApiResponse<Meeting[]>> => {
    const response = await apiRequest<any[]>('/meetings');
    
    if (response.success && response.data) {
      return {
        ...response,
        data: response.data.map(transformMeeting),
      };
    }
    
    return response as ApiResponse<Meeting[]>;
  },

  // Get single meeting with full details
  getById: async (id: string): Promise<ApiResponse<Meeting>> => {
    const response = await apiRequest<any>(`/meetings/${id}`);
    
    if (response.success && response.data) {
      return {
        ...response,
        data: transformMeeting(response.data),
      };
    }
    
    return response as ApiResponse<Meeting>;
  },

  // Get dashboard statistics
  getDashboard: async () => {
    return apiRequest('/meetings/dashboard');
  },

  // Create new meeting (including action items)
  create: async (meeting: Partial<Meeting>): Promise<ApiResponse<Meeting>> => {
    const payload = {
      title: meeting.title,
      meeting_date: meeting.date,
      agenda: meeting.agenda,
      original_file_name: meeting.originalFileName,
      discussion_points: meeting.discussionPoints,
      // attendee_ids would need to be resolved from emails
    };

    console.log('📝 [API] Creating meeting:', payload.title);

    const response = await apiRequest<any>('/meetings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (response.success && response.data) {
      const newMeetingId = response.data.id;
      console.log('✅ [API] Meeting created with ID:', newMeetingId);

      // Create action items if any
      if (meeting.actionItems && meeting.actionItems.length > 0) {
        console.log(`📝 [API] Creating ${meeting.actionItems.length} action items...`);
        
        for (const actionItem of meeting.actionItems) {
          try {
            const actionResponse = await apiRequest(`/action-items/meeting/${newMeetingId}`, {
              method: 'POST',
              body: JSON.stringify({
                description: actionItem.description,
                owner_id: null,
                owner_name: actionItem.owner || null,       // Send owner name from MoM
                owner_email: actionItem.ownerEmail || null, // Send owner email from MoM
                due_date: actionItem.dueDate,
                status: actionItem.status || 'OPEN',
              }),
            });
            
            if (actionResponse.success) {
              console.log(`  ✅ Action item created: "${actionItem.description?.substring(0, 40)}..." (Owner: ${actionItem.owner || 'Unassigned'})`);
            } else {
              console.error(`  ❌ Failed to create action item:`, actionResponse.error);
            }
          } catch (error) {
            console.error(`  ❌ Error creating action item:`, error);
          }
        }
        
        console.log('✅ [API] All action items processed');
      }

      return {
        ...response,
        data: transformMeeting(response.data),
      };
    }

    console.error('❌ [API] Failed to create meeting:', response.error);
    return response as ApiResponse<Meeting>;
  },

  // Update meeting
  update: async (id: string, updates: Partial<Meeting>): Promise<ApiResponse<Meeting>> => {
    const payload: any = {};
    if (updates.title) payload.title = updates.title;
    if (updates.date) payload.meeting_date = updates.date;
    if (updates.agenda) payload.agenda = updates.agenda;

    const response = await apiRequest<any>(`/meetings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    if (response.success && response.data) {
      return {
        ...response,
        data: transformMeeting(response.data),
      };
    }

    return response as ApiResponse<Meeting>;
  },

  // Delete meeting
  delete: async (id: string): Promise<ApiResponse> => {
    return apiRequest(`/meetings/${id}`, { method: 'DELETE' });
  },
};

// ============================================================================
// ACTION ITEMS API
// ============================================================================

export const actionItemsApi = {
  // Get all action items (with optional filters)
  getAll: async (filters?: { status?: string; meetingId?: string }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.meetingId) params.append('meeting_id', filters.meetingId);
    
    const query = params.toString() ? `?${params.toString()}` : '';
    return apiRequest(`/action-items${query}`);
  },

  // Get current user's action items
  getMyTasks: async () => {
    return apiRequest('/action-items/my-tasks');
  },

  // Get single action item
  getById: async (id: string) => {
    return apiRequest(`/action-items/${id}`);
  },

  // Create action item for a meeting
  create: async (meetingId: string, actionItem: Partial<ActionItem>): Promise<ApiResponse> => {
    return apiRequest(`/action-items/meeting/${meetingId}`, {
      method: 'POST',
      body: JSON.stringify({
        description: actionItem.description,
        owner_id: null,
        owner_name: actionItem.owner || null,       // Send owner name for external users
        owner_email: actionItem.ownerEmail || null, // Send owner email for external users
        due_date: actionItem.dueDate,
        status: actionItem.status || 'OPEN',
      }),
    });
  },

  // Update action item
  update: async (id: string, updates: Partial<ActionItem>): Promise<ApiResponse> => {
    const payload: any = {};
    if (updates.description) payload.description = updates.description;
    if (updates.owner) payload.owner_name = updates.owner;        // Send owner name
    if (updates.ownerEmail) payload.owner_email = updates.ownerEmail; // Send owner email
    if (updates.dueDate) payload.due_date = updates.dueDate;
    if (updates.status) payload.status = updates.status;

    console.log('📝 [API] Updating action item:', id, payload);

    const response = await apiRequest(`/action-items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    if (response.success) {
      console.log('✅ [API] Action item updated successfully');
    } else {
      console.error('❌ [API] Failed to update action item:', response.error);
    }

    return response;
  },

  // Delete action item
  delete: async (id: string): Promise<ApiResponse> => {
    return apiRequest(`/action-items/${id}`, { method: 'DELETE' });
  },

  // Add remark to action item
  addRemark: async (id: string, content: string): Promise<ApiResponse> => {
    return apiRequest(`/action-items/${id}/remarks`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  // Get remarks for action item
  getRemarks: async (id: string) => {
    return apiRequest(`/action-items/${id}/remarks`);
  },
};

// ============================================================================
// EXTERNAL API (Public - No Auth Required)
// ============================================================================

export const externalApi = {
  // Get action item via token (for email links)
  getActionItem: async (token: string) => {
    return apiRequest(`/external/action-item?token=${token}`);
  },

  // Update remarks via token
  updateRemarks: async (token: string, remarks: string) => {
    return apiRequest('/external/update-remarks', {
      method: 'POST',
      body: JSON.stringify({ token, remarks }),
    });
  },

  // Legacy: Get action item by IDs (for existing email links)
  validateActionItem: async (meetingId: string, actionItemId: string) => {
    return apiRequest(`/external/validate?meetingId=${meetingId}&actionItemId=${actionItemId}`);
  },

  // Legacy: Update directly by IDs
  updateDirect: async (meetingId: string, actionItemId: string, remarks: string) => {
    return apiRequest('/external/update-direct', {
      method: 'POST',
      body: JSON.stringify({ meetingId, actionItemId, remarks }),
    });
  },
};

// ============================================================================
// EMAIL API
// ============================================================================

export const emailApi = {
  // Send notification to action item owner
  notifyOwner: async (actionItemId: string) => {
    return apiRequest('/email/notify-owner', {
      method: 'POST',
      body: JSON.stringify({ actionItemId }),
    });
  },

  // Send bulk notification to all attendees
  notifyAttendees: async (meetingId: string) => {
    return apiRequest('/email/notify-attendees', {
      method: 'POST',
      body: JSON.stringify({ meetingId }),
    });
  },

  // Send custom email (legacy support)
  send: async (to: string, subject: string, body: string, actionItemId?: string, meetingId?: string) => {
    return apiRequest('/send-email', {
      method: 'POST',
      body: JSON.stringify({ to, subject, body, actionItemId, meetingId }),
    });
  },
};

// ============================================================================
// USERS API
// ============================================================================

export const usersApi = {
  getAll: async (search?: string) => {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiRequest(`/users${query}`);
  },

  getById: async (id: string) => {
    return apiRequest(`/users/${id}`);
  },
};

// ============================================================================
// POLLING FOR REAL-TIME UPDATES (Replaces Firebase onSnapshot)
// ============================================================================

let pollingInterval: number | null = null;
let pollingCallback: ((meetings: Meeting[]) => void) | null = null;

export const subscribeMeetings = (callback: (meetings: Meeting[]) => void): (() => void) => {
  console.log('📡 API: Setting up polling for meetings...');
  
  pollingCallback = callback;

  // Initial fetch
  const fetchMeetings = async () => {
    const response = await meetingsApi.getAll();
    if (response.success && response.data) {
      console.log('📡 API: Received', response.data.length, 'meetings');
      callback(response.data);
    }
  };

  fetchMeetings();

  // Poll every 5 seconds for updates
  pollingInterval = window.setInterval(fetchMeetings, 5000);

  // Return unsubscribe function
  return () => {
    console.log('📡 API: Stopping polling');
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
    pollingCallback = null;
  };
};

// Force refresh meetings
export const refreshMeetings = async () => {
  if (pollingCallback) {
    const response = await meetingsApi.getAll();
    if (response.success && response.data) {
      pollingCallback(response.data);
    }
  }
};

// ============================================================================
// LEGACY COMPATIBILITY LAYER
// Matches the old firestoreService interface for easy migration
// ============================================================================

export const legacyApi = {
  // Add meeting (matches firestoreService.addMeeting)
  addMeeting: async (meeting: Meeting): Promise<string> => {
    const response = await meetingsApi.create(meeting);
    if (response.success && response.data) {
      await refreshMeetings();
      return response.data.id;
    }
    throw new Error(response.error || 'Failed to create meeting');
  },

  // Get meetings (matches firestoreService.getMeetings)
  getMeetings: async (): Promise<Meeting[]> => {
    const response = await meetingsApi.getAll();
    if (response.success && response.data) {
      return response.data;
    }
    return [];
  },

  // Subscribe to meetings (matches firestoreService.subscribeMeetings)
  subscribeMeetings,

  // Update meeting (matches firestoreService.updateMeeting)
  updateMeeting: async (meetingId: string, updates: Partial<Meeting>): Promise<void> => {
    await meetingsApi.update(meetingId, updates);
    await refreshMeetings();
  },

  // Delete meeting (matches firestoreService.deleteMeeting)
  deleteMeeting: async (meetingId: string): Promise<void> => {
    await meetingsApi.delete(meetingId);
    await refreshMeetings();
  },

  // Add log entry
  addLogEntry: async (meetingId: string, message: string): Promise<void> => {
    // Logs are now handled automatically by the backend
    console.log(`[LOG] ${meetingId}: ${message}`);
  },
};

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

export default {
  auth: authApi,
  meetings: meetingsApi,
  actionItems: actionItemsApi,
  external: externalApi,
  email: emailApi,
  users: usersApi,
  legacy: legacyApi,
  setAuthToken,
  getAuthToken,
  subscribeMeetings,
  refreshMeetings,
};
