// ============================================================================
// MINUTESMASTER - PUBLIC ACTION ITEM UPDATE PAGE (PostgreSQL Version)
// ============================================================================
// This page allows external users to update their action items via email links
// Uses the external API endpoints (no authentication required)
// ============================================================================

import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { externalApi } from '../../../services/apiService';

// ============================================================================
// TYPES
// ============================================================================

type ActionItem = {
  id?: string;
  title?: string;
  description?: string;
  owner?: string;
  ownerEmail?: string;
  dueDate?: string;
  status?: string;
  remarks?: string;
  relatedDiscussionPoint?: string;
};

// ============================================================================
// COMPONENT
// ============================================================================

const UpdateActionItem: React.FC = () => {
  const location = useLocation();

  const params = new URLSearchParams(location.search);
  const meetingId = params.get('meetingId');
  const actionItemId = params.get('actionItemId');
  const token = params.get('token'); // New: Token-based access

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [actionItem, setActionItem] = useState<ActionItem | null>(null);
  const [meetingTitle, setMeetingTitle] = useState<string>('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);

  // ============================================================================
  // FETCH ACTION ITEM
  // ============================================================================

  useEffect(() => {
    const fetchActionItem = async () => {
      console.log('📥 UPDATE PAGE: Fetching action item...');
      console.log('   Meeting ID:', meetingId);
      console.log('   Action Item ID:', actionItemId);
      console.log('   Token:', token ? 'Present' : 'Not present');

      // Validate we have the required parameters
      if (!token && (!meetingId || !actionItemId)) {
        setError('Invalid action item link. Missing required parameters.');
        setLoading(false);
        return;
      }

      try {
        let response;

        // Try token-based access first
        if (token) {
          response = await externalApi.getActionItem(token);
        } else {
          // Fallback to legacy ID-based validation
          response = await externalApi.validateActionItem(meetingId!, actionItemId!);
        }

        if (!response.success || !response.data) {
          setError(response.error || 'Action item not found. The link may be expired or invalid.');
          setLoading(false);
          return;
        }

        const data = response.data as any;
        
        // Handle API response format: data.actionItem contains the action item details
        // The backend returns { actionItem: {...}, remarks: [...] }
        const ai = data.actionItem || data.action_item || data;
        
        const item: ActionItem = {
          id: ai.id || actionItemId,
          description: ai.description,
          owner: ai.owner_name || ai.owner,
          ownerEmail: ai.owner_email,
          dueDate: ai.due_date?.split('T')[0],
          status: ai.status,
          remarks: ai.latest_remark || '',
        };

        setMeetingTitle(ai.meeting_title || data.meeting?.title || 'Meeting');
        setActionItem(item);
        setRemarks(item.remarks || '');

        console.log('✅ UPDATE PAGE: Action item loaded:', item);
        console.log('   Description:', item.description);
        console.log('   Owner:', item.owner);
        console.log('   Due Date:', item.dueDate);
      } catch (err) {
        console.error('Error fetching action item:', err);
        setError('Failed to load action item. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchActionItem();
  }, [meetingId, actionItemId, token]);

  // ============================================================================
  // SAVE REMARKS
  // ============================================================================

  const handleSave = async () => {
    if (!remarks.trim()) {
      alert('Please enter some remarks before saving.');
      return;
    }

    try {
      setSaving(true);

      let response;

      // Try token-based update first
      if (token) {
        response = await externalApi.updateRemarks(token, remarks);
      } else if (meetingId && actionItemId) {
        // Fallback to legacy ID-based update
        response = await externalApi.updateDirect(meetingId, actionItemId, remarks);
      } else {
        throw new Error('Missing required parameters');
      }

      if (!response.success) {
        throw new Error(response.error || 'Failed to save remarks');
      }

      console.log('✅ UPDATE PAGE: Remarks saved successfully');
      setSaved(true);
    } catch (err: any) {
      console.error('Error updating remarks:', err);
      alert(`Failed to update remarks: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // ============================================================================
  // SUCCESS SCREEN
  // ============================================================================

  if (saved) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Remarks Updated!</h2>
          <p className="text-slate-400">
            Your remarks have been saved successfully. The admin will see your update in real-time.
          </p>
          <p className="text-slate-500 text-sm">
            You can close this page now.
          </p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // LOADING STATE
  // ============================================================================

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="text-center space-y-4">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-slate-400">Loading action item...</p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ERROR STATE
  // ============================================================================

  if (error || !actionItem) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6">
        <div className="bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Error</h2>
          <p className="text-slate-400">{error}</p>
          <p className="text-slate-500 text-sm">
            Please contact your administrator if this issue persists.
          </p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // MAIN UI
  // ============================================================================

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
      <div className="bg-slate-900 rounded-xl shadow-xl max-w-xl w-full p-6 space-y-5">
        {/* Header with Meeting Context */}
        <div className="border-b border-slate-700 pb-4">
          <p className="text-blue-400 text-sm font-medium mb-1">
            📋 {meetingTitle}
          </p>
          <h2 className="text-xl font-bold text-white">
            Update Your Action Item
          </h2>
        </div>

        {/* Action Item Description */}
        <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
          <p className="text-white font-medium">{actionItem.description || actionItem.title}</p>
        </div>

        {/* Read-only fields */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="bg-slate-800/30 rounded-lg p-3">
            <span className="text-slate-500 block text-xs mb-1">Assigned To</span>
            <span className="text-white">{actionItem.owner || 'Unknown'}</span>
          </div>
          <div className="bg-slate-800/30 rounded-lg p-3">
            <span className="text-slate-500 block text-xs mb-1">Due Date</span>
            <span className="text-white">{actionItem.dueDate || 'Not set'}</span>
          </div>
          <div className="bg-slate-800/30 rounded-lg p-3">
            <span className="text-slate-500 block text-xs mb-1">Status</span>
            <span className={`font-medium ${
              actionItem.status === 'COMPLETED' ? 'text-green-400' :
              actionItem.status === 'IN_PROGRESS' ? 'text-yellow-400' :
              actionItem.status === 'OVERDUE' ? 'text-red-400' : 'text-blue-400'
            }`}>{actionItem.status || 'OPEN'}</span>
          </div>
          <div className="bg-slate-800/30 rounded-lg p-3">
            <span className="text-slate-500 block text-xs mb-1">Email</span>
            <span className="text-white text-xs">{actionItem.ownerEmail || 'Not set'}</span>
          </div>
        </div>

        {/* Editable Remarks */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">
            Remarks / Updates
          </label>
          <textarea
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            rows={4}
            className="w-full rounded-lg bg-slate-800 border border-slate-700 text-white p-3 focus:outline-none focus:ring-2 focus:ring-blue-600"
            placeholder="Add comments, blockers, or progress updates..."
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50 transition-colors"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Saving...
              </span>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpdateActionItem;
