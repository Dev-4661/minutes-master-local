// ============================================================================
// MINUTESMASTER - CONTEXT (PostgreSQL Version)
// ============================================================================
// This context now uses the API service instead of Firebase
// ============================================================================

import React, { createContext, useContext, useState, useEffect, PropsWithChildren } from 'react';
import { Meeting, ActionStatus } from '../types';
import apiService, { 
  authApi, 
  meetingsApi, 
  actionItemsApi,
  emailApi,
  subscribeMeetings,
  refreshMeetings,
  getAuthToken,
  setAuthToken
} from '../services/apiService';

// ============================================================================
// CONTEXT TYPE
// ============================================================================

interface MoMContextType {
  meetings: Meeting[];
  addMeeting: (meeting: Meeting) => void;
  updateActionItem: (meetingId: string, actionId: string, updates: { 
    description?: string; 
    owner?: string; 
    ownerEmail?: string; 
    status?: ActionStatus; 
    remarks?: string; 
    dueDate?: string 
  }) => void;
  deleteActionItem: (meetingId: string, actionId: string) => void;
  deleteMeeting: (id: string) => void;
  logActivity: (meetingId: string, message: string) => void;
  isLoading: boolean;
  isLoggedIn: boolean;
  currentUser: { id: string; email: string; full_name: string; role: string } | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, fullName: string) => Promise<boolean>;
  logout: () => void;
  refreshData: () => Promise<void>;
}

const MoMContext = createContext<MoMContextType | undefined>(undefined);

// ============================================================================
// SAMPLE DATA (for initial seeding if database is empty)
// ============================================================================

const SAMPLE_DATA: Meeting[] = [
  {
    id: 'sample-1',
    title: 'Q1 Product Strategy Review',
    date: '2026-01-15',
    organizer: 'sarah.connor@techcorp.com',
    attendees: ['john.doe@techcorp.com', 'jane.smith@techcorp.com', 'demo@minutesmaster.com'],
    agenda: 'Review Q1 roadmap and key deliverables',
    discussionPoints: ['Marketing budget needs approval', 'Feature X delayed by 2 weeks', 'UI/UX improvements needed'],
    actionItems: [
      { 
        id: 'a1', 
        description: 'Finalize Q1 Marketing Budget', 
        owner: 'John Doe', 
        ownerEmail: 'john.doe@techcorp.com',
        dueDate: '2026-01-25', 
        status: ActionStatus.COMPLETED, 
        remarks: 'Approved by finance team.',
        relatedDiscussionPoint: 'Marketing budget needs approval'
      },
      { 
        id: 'a2', 
        description: 'Hire Senior React Developer', 
        owner: 'Jane Smith', 
        ownerEmail: 'jane.smith@techcorp.com',
        dueDate: '2026-02-01', 
        status: ActionStatus.IN_PROGRESS,
        remarks: 'Interviewing 3 candidates this week',
        relatedDiscussionPoint: 'Feature X delayed by 2 weeks'
      },
      { 
        id: 'a3', 
        description: 'Redesign Dashboard UI', 
        owner: 'Demo User', 
        ownerEmail: 'demo@minutesmaster.com',
        dueDate: '2026-01-20', 
        status: ActionStatus.OVERDUE,
        remarks: 'Waiting for design approval',
        relatedDiscussionPoint: 'UI/UX improvements needed'
      }
    ],
    createdAt: new Date('2026-01-15').toISOString(),
    logs: [
      { id: 'l1', timestamp: new Date('2026-01-15').toISOString(), message: 'Meeting created', type: 'INFO' },
      { id: 'l2', timestamp: new Date('2026-01-16').toISOString(), message: 'Budget action item marked as completed', type: 'UPDATE' }
    ]
  },
  {
    id: 'sample-2',
    title: 'Sprint Planning - Week 4',
    date: '2026-01-20',
    organizer: 'demo@minutesmaster.com',
    attendees: ['john.doe@techcorp.com', 'jane.smith@techcorp.com', 'bob.wilson@techcorp.com'],
    agenda: 'Plan sprint 4 deliverables and assign tasks',
    discussionPoints: ['Backend API integration delays', 'Testing coverage needs improvement', 'Deploy to staging environment'],
    actionItems: [
      { 
        id: 'a4', 
        description: 'Complete API integration for user module', 
        owner: 'Bob Wilson', 
        ownerEmail: 'bob.wilson@techcorp.com',
        dueDate: '2026-01-30', 
        status: ActionStatus.OPEN,
        relatedDiscussionPoint: 'Backend API integration delays'
      },
      { 
        id: 'a5', 
        description: 'Write unit tests for authentication flow', 
        owner: 'Jane Smith', 
        ownerEmail: 'jane.smith@techcorp.com',
        dueDate: '2026-01-28', 
        status: ActionStatus.IN_PROGRESS,
        remarks: 'Currently at 60% coverage',
        relatedDiscussionPoint: 'Testing coverage needs improvement'
      },
      { 
        id: 'a6', 
        description: 'Setup staging environment on AWS', 
        owner: 'John Doe', 
        ownerEmail: 'john.doe@techcorp.com',
        dueDate: '2026-01-18', 
        status: ActionStatus.OVERDUE,
        remarks: 'Blocked by infrastructure team',
        relatedDiscussionPoint: 'Deploy to staging environment'
      }
    ],
    createdAt: new Date('2026-01-20').toISOString(),
    logs: [
      { id: 'l3', timestamp: new Date('2026-01-20').toISOString(), message: 'Sprint planning meeting created', type: 'INFO' }
    ]
  },
  {
    id: 'sample-3',
    title: 'Client Feedback Session',
    date: '2026-01-22',
    organizer: 'jane.smith@techcorp.com',
    attendees: ['demo@minutesmaster.com', 'client@example.com'],
    agenda: 'Review client feedback and prioritize changes',
    discussionPoints: ['Mobile responsiveness issues', 'Need dark mode support', 'Export functionality requested'],
    actionItems: [
      { 
        id: 'a7', 
        description: 'Fix mobile layout bugs on iPad', 
        owner: 'Demo User', 
        ownerEmail: 'demo@minutesmaster.com',
        dueDate: '2026-01-26', 
        status: ActionStatus.OPEN,
        relatedDiscussionPoint: 'Mobile responsiveness issues'
      },
      { 
        id: 'a8', 
        description: 'Implement dark mode theme', 
        owner: 'Demo User', 
        ownerEmail: 'demo@minutesmaster.com',
        dueDate: '2026-02-05', 
        status: ActionStatus.OPEN,
        relatedDiscussionPoint: 'Need dark mode support'
      }
    ],
    createdAt: new Date('2026-01-22').toISOString(),
    logs: [
      { id: 'l4', timestamp: new Date('2026-01-22').toISOString(), message: 'Client feedback meeting recorded', type: 'INFO' }
    ]
  }
];

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

export const MoMProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string; full_name: string; role: string } | null>(null);

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  useEffect(() => {
    const initializeAuth = async () => {
      // Check for existing token
      const token = getAuthToken();
      
      if (token) {
        console.log('🔄 [AUTH] Found existing token, validating...');
        // Validate token by fetching profile
        const response = await authApi.getProfile();
        if (response.success && response.data) {
          setIsLoggedIn(true);
          setCurrentUser(response.data as any);
          console.log('✅ [AUTH] Token valid, user restored:', (response.data as any).email);
        } else {
          // Token invalid, clear it
          console.log('❌ [AUTH] Token invalid, clearing...');
          setAuthToken(null);
          localStorage.removeItem('mom_auth');
          localStorage.removeItem('mom_token');
        }
      } else {
        console.log('📋 [AUTH] No token found, user needs to login');
        // Clear any stale legacy auth
        localStorage.removeItem('mom_auth');
        localStorage.removeItem('mom_token');
      }

      setIsLoading(false);
    };

    initializeAuth();
  }, []);

  // ============================================================================
  // SUBSCRIBE TO MEETINGS
  // ============================================================================

  useEffect(() => {
    if (!isLoggedIn) {
      setMeetings([]);
      return;
    }

    console.log('📡 CONTEXT: Setting up API subscription...');

    // Subscribe to meetings updates (polling-based)
    const unsubscribe = subscribeMeetings((apiMeetings) => {
      console.log('🔔 CONTEXT: Received update from API');
      console.log('   Meetings count:', apiMeetings.length);
      
      if (apiMeetings.length > 0) {
        setMeetings(apiMeetings);
      }
      setIsLoading(false);
    });

    return () => {
      console.log('📡 CONTEXT: Cleaning up subscription');
      unsubscribe();
    };
  }, [isLoggedIn]);

  // ============================================================================
  // AUTHENTICATION
  // ============================================================================

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      // Clear any existing token before login to prevent using old user's token
      setAuthToken(null);
      localStorage.removeItem('mom_auth');
      localStorage.removeItem('mom_token');
      
      const response = await authApi.login(email, password);
      
      if (response.success && response.data) {
        setIsLoggedIn(true);
        setCurrentUser(response.data.user);
        console.log('✅ [AUTH] Login successful:', response.data.user.email);
        console.log('✅ [AUTH] User role:', response.data.user.role);
        return true;
      }
      
      console.error('❌ [AUTH] Login failed:', response.error);
      return false;
    } catch (error) {
      console.error('❌ [AUTH] Login error:', error);
      return false;
    }
  };

  const register = async (email: string, password: string, fullName: string): Promise<boolean> => {
    try {
      // Clear any existing token before registration
      setAuthToken(null);
      localStorage.removeItem('mom_auth');
      localStorage.removeItem('mom_token');
      
      const response = await authApi.register(email, password, fullName);
      
      if (response.success && response.data) {
        setIsLoggedIn(true);
        setCurrentUser(response.data.user);
        console.log('✅ [AUTH] Registration successful:', response.data.user.email);
        return true;
      }
      
      console.error('❌ [AUTH] Registration failed:', response.error);
      return false;
    } catch (error) {
      console.error('❌ [AUTH] Registration error:', error);
      return false;
    }
  };

  const logout = () => {
    authApi.logout();
    setIsLoggedIn(false);
    setCurrentUser(null);
    setMeetings([]);
    // Clear both token storage keys (legacy and current)
    localStorage.removeItem('mom_auth');
    localStorage.removeItem('mom_token');
  };

  // ============================================================================
  // MEETING OPERATIONS
  // ============================================================================

  const addMeeting = async (meeting: Meeting) => {
    if (!meeting.logs) meeting.logs = [];
    meeting.logs.push({
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      message: `Meeting created from file: ${meeting.originalFileName || 'Manual Entry'}`,
      type: 'INFO'
    });

    console.log('📝 [CONTEXT] Adding meeting:', meeting.title);
    console.log('📝 [CONTEXT] Action items count:', meeting.actionItems?.length || 0);

    try {
      const response = await meetingsApi.create(meeting);
      
      if (response.success) {
        console.log('✅ [CONTEXT] Meeting added via API');
        // Refresh to get the new meeting with server-generated ID and action items
        await refreshMeetings();
      } else {
        console.error('❌ [CONTEXT] Failed to add meeting:', response.error);
        // Fallback: Add to local state
        setMeetings(prev => [{ ...meeting, id: crypto.randomUUID() }, ...prev]);
      }
    } catch (error) {
      console.error('❌ [CONTEXT] Error adding meeting:', error);
      setMeetings(prev => [{ ...meeting, id: crypto.randomUUID() }, ...prev]);
    }
  };

  const deleteMeeting = async (id: string) => {
    try {
      const response = await meetingsApi.delete(id);
      
      if (response.success) {
        console.log('✅ Meeting deleted via API');
        await refreshMeetings();
      } else {
        // Fallback: Remove from local state
        setMeetings(prev => prev.filter(m => m.id !== id));
      }
    } catch (error) {
      console.error('Error deleting meeting:', error);
      setMeetings(prev => prev.filter(m => m.id !== id));
    }
  };

  const refreshData = async () => {
    await refreshMeetings();
  };

  // ============================================================================
  // ACTION ITEM OPERATIONS
  // ============================================================================

  const updateActionItem = async (
    meetingId: string, 
    actionId: string, 
    updates: { 
      description?: string; 
      owner?: string; 
      ownerEmail?: string; 
      status?: ActionStatus; 
      remarks?: string; 
      dueDate?: string 
    }
  ) => {
    console.log('🔄 CONTEXT: Updating action item via API');
    console.log('   Meeting ID:', meetingId);
    console.log('   Action ID:', actionId);
    console.log('   Updates:', updates);

    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) {
      console.error('Meeting not found:', meetingId);
      return;
    }

    try {
      // Update the action item via API (including owner name and email)
      const response = await actionItemsApi.update(actionId, {
        description: updates.description,
        owner: updates.owner,           // Include owner name
        ownerEmail: updates.ownerEmail, // Include owner email
        dueDate: updates.dueDate,
        status: updates.status,
      });

      // If there are remarks, add them separately
      if (updates.remarks) {
        await actionItemsApi.addRemark(actionId, updates.remarks);
      }

      if (response.success) {
        console.log('✅ [CONTEXT] Action item updated via API');
        // Refresh to get updated data
        await refreshMeetings();
      } else {
        console.error('❌ [CONTEXT] Failed to update action item:', response.error);
        // Fallback: Update local state
        updateLocalActionItem(meetingId, actionId, updates);
      }
    } catch (error) {
      console.error('Error updating action item:', error);
      updateLocalActionItem(meetingId, actionId, updates);
    }
  };

  // Local state update fallback
  const updateLocalActionItem = (
    meetingId: string, 
    actionId: string, 
    updates: any
  ) => {
    setMeetings(prev => prev.map(m => {
      if (m.id !== meetingId) return m;
      
      return {
        ...m,
        actionItems: m.actionItems.map(a => 
          a.id === actionId ? { ...a, ...updates } : a
        ),
        logs: [
          {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            message: `Action item updated (offline)`,
            type: 'UPDATE'
          },
          ...(m.logs || [])
        ]
      };
    }));
  };

  const deleteActionItem = async (meetingId: string, actionId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) return;

    const actionItem = meeting.actionItems.find(a => a.id === actionId);
    if (!actionItem) return;

    try {
      const response = await actionItemsApi.delete(actionId);
      
      if (response.success) {
        console.log('✅ Action item deleted via API');
        await refreshMeetings();
      } else {
        // Fallback: Remove from local state
        setMeetings(prev => prev.map(m => {
          if (m.id !== meetingId) return m;
          return {
            ...m,
            actionItems: m.actionItems.filter(a => a.id !== actionId)
          };
        }));
      }
    } catch (error) {
      console.error('Error deleting action item:', error);
      setMeetings(prev => prev.map(m => {
        if (m.id !== meetingId) return m;
        return {
          ...m,
          actionItems: m.actionItems.filter(a => a.id !== actionId)
        };
      }));
    }
  };

  // ============================================================================
  // ACTIVITY LOGGING
  // ============================================================================

  const logActivity = async (meetingId: string, message: string) => {
    // Activity logs are now handled automatically by the backend
    // This function is kept for compatibility but just logs locally
    console.log(`📝 [ACTIVITY] ${meetingId}: ${message}`);
    
    // Update local state to show log immediately
    setMeetings(prev => prev.map(m => {
      if (m.id === meetingId) return m;
      return {
        ...m,
        logs: [
          {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            message,
            type: 'INFO'
          },
          ...(m.logs || [])
        ]
      };
    }));
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <MoMContext.Provider value={{ 
      meetings, 
      addMeeting, 
      updateActionItem, 
      deleteActionItem, 
      deleteMeeting, 
      logActivity, 
      isLoading, 
      isLoggedIn, 
      currentUser,
      login, 
      register,
      logout,
      refreshData
    }}>
      {children}
    </MoMContext.Provider>
  );
};

// ============================================================================
// HOOK
// ============================================================================

export const useMoM = () => {
  const context = useContext(MoMContext);
  if (!context) throw new Error("useMoM must be used within a MoMProvider");
  return context;
};
