
import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMoM } from '../context/MoMContext';
import { ActionStatus, ActionItem } from '../types';
import { notificationService } from '../services/notificationService';
import { 
  ArrowLeft, Calendar, Mail, User, Trash2, History, 
  Clock, X, Edit3, Send, FileText, Loader2, Check, ShieldCheck, Plus, AlertTriangle 
} from 'lucide-react';
import { actionItemsApi } from '../services/apiService';

const MoMDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { meetings, updateActionItem, deleteActionItem, deleteMeeting, logActivity, refreshData } = useMoM();
  const [emailSent, setEmailSent] = useState(false);
  
  // Notification Loading States
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [lastNotifiedId, setLastNotifiedId] = useState<string | null>(null);

  // Modal State
  const [selectedAction, setSelectedAction] = useState<ActionItem | null>(null);
  const [editDescription, setEditDescription] = useState<string>('');
  const [editOwner, setEditOwner] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editStatus, setEditStatus] = useState<ActionStatus>(ActionStatus.OPEN);
  const [editRemarks, setEditRemarks] = useState<string>('');
  const [editDueDate, setEditDueDate] = useState<string>('');

  // Add Action Item Modal State
  const [showAddActionModal, setShowAddActionModal] = useState(false);
  const [newActionDescription, setNewActionDescription] = useState<string>('');
  const [newActionOwner, setNewActionOwner] = useState<string>('');
  const [newActionEmail, setNewActionEmail] = useState<string>('');
  const [newActionDueDate, setNewActionDueDate] = useState<string>('');
  const [isCreatingAction, setIsCreatingAction] = useState(false);

  // Validation Popup State
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [showValidationPopup, setShowValidationPopup] = useState(false);
  const [editValidationErrors, setEditValidationErrors] = useState<string[]>([]);
  const [showEditValidationPopup, setShowEditValidationPopup] = useState(false);

  // Bulk Notification Validation State
  const [showBulkEmailValidationPopup, setShowBulkEmailValidationPopup] = useState(false);
  const [invalidEmailItems, setInvalidEmailItems] = useState<{description: string; owner: string; issue: string}[]>([]);

  const meeting = meetings.find(m => m.id === id);

  if (!meeting) {
    return <div className="p-8 text-center text-gray-500">Meeting not found</div>;
  }

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this meeting?')) {
      deleteMeeting(meeting.id);
      navigate('/meetings');
    }
  };

  const handleBulkReminders = async () => {
    // Validate all action items have valid email IDs
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalidItems: {description: string; owner: string; issue: string}[] = [];

    if (meeting.actionItems && meeting.actionItems.length > 0) {
      meeting.actionItems.forEach((item) => {
        if (!item.ownerEmail || item.ownerEmail.trim() === '') {
          invalidItems.push({
            description: item.description.substring(0, 50) + (item.description.length > 50 ? '...' : ''),
            owner: item.owner || 'Unassigned',
            issue: 'Missing email ID'
          });
        } else if (!emailRegex.test(item.ownerEmail.trim())) {
          invalidItems.push({
            description: item.description.substring(0, 50) + (item.description.length > 50 ? '...' : ''),
            owner: item.owner || 'Unassigned',
            issue: 'Invalid email format'
          });
        }
      });
    }

    // Block notification if any invalid emails found
    if (invalidItems.length > 0) {
      setInvalidEmailItems(invalidItems);
      setShowBulkEmailValidationPopup(true);
      return;
    }

    setNotifyingId('bulk');
    
    const htmlBody = `
      <div style="font-family: sans-serif; color: #333; max-width: 600px;">
        <h2 style="color: #2563eb;">Meeting Action Items Reminder</h2>
        <p>Hello Team,</p>
        <p>This is an automated reminder regarding the action items from our meeting: <strong>${meeting.title}</strong> held on ${meeting.date}.</p>
        <p>Please log in to the MinutesMaster repository to update your task status.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #666;">This email was sent automatically by the MinutesMaster AI System.</p>
      </div>
    `;

    try {
      const response = await notificationService.sendEmail({
        to: meeting.attendees.join(', '),
        subject: `[MinutesMaster] Automated Reminder: ${meeting.title}`,
        body: htmlBody,
        actionItemId: 'bulk-notification',
        meetingId: meeting.id
      });

      if (response.success) {
        logActivity(meeting.id, `Bulk automated reminders dispatched via System Gateway (${notificationService.getSystemRelay()}). Message-ID: ${response.messageId}`);
        setEmailSent(true);
        setTimeout(() => setEmailSent(false), 3000);
      } else {
        alert('Failed to send bulk notification. Please check the email server.');
        logActivity(meeting.id, `Failed to send bulk notification. Server may be offline or credentials invalid.`);
      }
    } catch (err) {
      console.error("Bulk Notify Error:", err);
      alert('Error sending bulk notification. Check console for details.');
      logActivity(meeting.id, `Error sending bulk notification: ${err}`);
    } finally {
      setNotifyingId(null);
    }
  };

  const openEditModal = (item: ActionItem) => {
    setSelectedAction(item);
    setEditDescription(item.description);
    setEditOwner(item.owner);
    setEditEmail(item.ownerEmail || '');
    setEditStatus(item.status);
    setEditRemarks(item.remarks || '');
    setEditDueDate(item.dueDate);
    setEditValidationErrors([]);
    setShowEditValidationPopup(false);
  };

  const closeEditModal = () => {
    setSelectedAction(null);
    setEditValidationErrors([]);
    setShowEditValidationPopup(false);
  };

  const handleDeleteActionItem = (item: ActionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (window.confirm(`Are you sure you want to delete this action item?\n\n"${item.description}"`)) {
      deleteActionItem(meeting.id, item.id);
    }
  };

  const saveActionChanges = () => {
    if (selectedAction) {
      const errors: string[] = [];
      
      // Validate required fields
      if (!editDescription.trim()) {
        errors.push('Task Description is required');
      }
      if (!editOwner.trim()) {
        errors.push('Owner Name is required');
      }
      if (!editEmail.trim()) {
        errors.push('Owner Email is required');
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editEmail)) {
        errors.push('Please enter a valid email address');
      }
      if (!editDueDate) {
        errors.push('Due Date is required');
      }

      // Show validation popup if there are errors
      if (errors.length > 0) {
        setEditValidationErrors(errors);
        setShowEditValidationPopup(true);
        return;
      }

      setShowEditValidationPopup(false);
      
      console.log('💾 SAVE: Saving action item changes');
      console.log('   Meeting ID:', meeting.id);
      console.log('   Action ID:', selectedAction.id);
      console.log('   Updates:', {
        description: editDescription,
        owner: editOwner,
        ownerEmail: editEmail,
        status: editStatus,
        remarks: editRemarks,
        dueDate: editDueDate
      });
      
      updateActionItem(meeting.id, selectedAction.id, {
        description: editDescription,
        owner: editOwner,
        ownerEmail: editEmail,
        status: editStatus,
        remarks: editRemarks,
        dueDate: editDueDate
      });
      closeEditModal();
    }
  };

  const handleSendIndividualReminder = async (item: ActionItem, e: React.MouseEvent) => {
    e.stopPropagation(); 
    
    console.log('📧 SENDING NOTIFICATION:');
    console.log('   Meeting ID:', meeting.id);
    console.log('   Meeting Title:', meeting.title);
    console.log('   Action Item ID:', item.id);
    console.log('   Action Item Description:', item.description);
    console.log('   Recipient:', item.ownerEmail || item.owner);
    console.log('   URL will be: http://localhost:5173/update-action-item?meetingId=' + meeting.id + '&actionItemId=' + item.id);
    
    const recipient = item.ownerEmail || item.owner;
    setNotifyingId(item.id);

    const htmlBody = `
      <div style="font-family: sans-serif; color: #333; max-width: 600px; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px;">
        <h2 style="color: #2563eb; margin-top: 0;">Task Notification</h2>
        <p>Hi <strong>${item.owner}</strong>,</p>
        <p>You have an assigned action item from the meeting: <strong>${meeting.title}</strong>.</p>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; font-weight: bold; color: #111827;">${item.description}</p>
          <p style="margin: 8px 0 0 0; font-size: 14px; color: #4b5563;"><strong>Due Date:</strong> ${item.dueDate}</p>
          <p style="margin: 4px 0 0 0; font-size: 14px; color: #4b5563;"><strong>Current Status:</strong> ${item.status}</p>
        </div>
        ${item.relatedDiscussionPoint ? `<p style="font-size: 14px; color: #6b7280; font-style: italic;">Context: ${item.relatedDiscussionPoint}</p>` : ''}
        <p>Please update the repository once you make progress.</p>
        <p style="margin-top: 32px; font-size: 12px; color: #9ca3af;">Sent automatically via MinutesMaster AI Relay (${notificationService.getSystemRelay()})</p>
      </div>
    `;
    
    try {
      const response = await notificationService.sendEmail({
        to: recipient,
        subject: `[Action Required] Task Reminder: ${item.description.substring(0, 40)}...`,
        body: htmlBody,
        actionItemId: item.id,
        meetingId: meeting.id
      });

      if (response.success) {
        logActivity(meeting.id, `Automated notification sent to ${item.owner} (${recipient}) via Relay: ${notificationService.getSystemRelay()}. ID: ${response.messageId}`);
        setLastNotifiedId(item.id);
        setTimeout(() => setLastNotifiedId(null), 3000);
      } else {
        alert(`Failed to send email to ${recipient}. Please check the email server logs.`);
        logActivity(meeting.id, `Failed to send notification to ${item.owner} (${recipient}). Server may be offline or credentials invalid.`);
      }
    } catch (err) {
      console.error("Notify Error:", err);
      alert(`Error sending email to ${recipient}. Check console for details.`);
      logActivity(meeting.id, `Error sending notification to ${item.owner} (${recipient}): ${err}`);
    } finally {
      setNotifyingId(null);
    }
  };

  const isDateChanged = selectedAction && editDueDate !== selectedAction.dueDate;

  // Handle Add Action Item
  const handleOpenAddModal = () => {
    setNewActionDescription('');
    setNewActionOwner('');
    setNewActionEmail('');
    setNewActionDueDate('');
    setValidationErrors([]);
    setShowValidationPopup(false);
    setShowAddActionModal(true);
  };

  const handleCloseAddModal = () => {
    setShowAddActionModal(false);
    setNewActionDescription('');
    setNewActionOwner('');
    setNewActionEmail('');
    setNewActionDueDate('');
    setValidationErrors([]);
    setShowValidationPopup(false);
  };

  // Email validation helper
  const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleAddActionItem = async () => {
    const errors: string[] = [];
    
    // Validate required fields
    if (!newActionDescription.trim()) {
      errors.push('Task Description is required');
    }
    if (!newActionOwner.trim()) {
      errors.push('Owner Name is required');
    }
    if (!newActionEmail.trim()) {
      errors.push('Owner Email is required');
    } else if (!isValidEmail(newActionEmail)) {
      errors.push('Please enter a valid email address');
    }
    if (!newActionDueDate) {
      errors.push('Due Date is required');
    }

    // Show validation popup if there are errors
    if (errors.length > 0) {
      setValidationErrors(errors);
      setShowValidationPopup(true);
      return;
    }

    setShowValidationPopup(false);
    setIsCreatingAction(true);
    try {
      const response = await actionItemsApi.create(meeting.id, {
        description: newActionDescription,
        owner: newActionOwner || undefined,
        ownerEmail: newActionEmail || undefined,
        dueDate: newActionDueDate || undefined,
        status: ActionStatus.OPEN,
      });

      if (response.success) {
        logActivity(meeting.id, `New action item added: "${newActionDescription.substring(0, 50)}..."`);
        await refreshData();
        handleCloseAddModal();
      } else {
        alert(`Failed to add action item: ${response.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error adding action item:', error);
      alert('An error occurred while adding the action item. Please try again.');
    } finally {
      setIsCreatingAction(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fade-in pb-12 relative">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-gray-800 transition-colors">
          <ArrowLeft size={20} />
          Back to List
        </button>
        <div className="flex items-center gap-3">
             {emailSent && (
                <span className="text-green-600 text-sm font-medium animate-pulse flex items-center gap-1.5">
                    <ShieldCheck size={16} />
                    Relay Notifications Dispatched!
                </span>
             )}
             <button 
                onClick={handleBulkReminders}
                disabled={notifyingId === 'bulk'}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md shadow-blue-200"
             >
                {notifyingId === 'bulk' ? <Loader2 size={18} className="animate-spin" /> : <Mail size={18} />}
                Notify All Attendees
             </button>
             <button 
                onClick={handleDelete}
                className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-lg hover:bg-red-100 transition-colors border border-red-200"
             >
                <Trash2 size={18} />
                Delete
             </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-8 border-b border-gray-100">
           <h1 className="text-3xl font-bold text-gray-900 mb-2">{meeting.title}</h1>
           <div className="flex flex-wrap gap-6 text-gray-500 mt-4">
              <div className="flex items-center gap-2">
                 <Calendar size={18} className="text-blue-500" />
                 <span>{meeting.date}</span>
              </div>
              <div className="flex items-center gap-2">
                 <User size={18} className="text-blue-500" />
                 <span>Org: {meeting.organizer}</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full border border-blue-100">
                 <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                 Active Relay: {notificationService.getSystemRelay()}
              </div>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-100">
           {/* Left Col: Agenda & Discussion */}
           <div className="md:col-span-1 p-8 bg-gray-50 space-y-8">
              <div>
                 <h3 className="font-bold text-gray-900 uppercase text-xs tracking-wider mb-3">Agenda</h3>
                 <p className="text-gray-700 text-sm leading-relaxed bg-white p-4 rounded border border-gray-200">
                    {meeting.agenda}
                 </p>
              </div>
              
              <div>
                 <h3 className="font-bold text-gray-900 uppercase text-xs tracking-wider mb-3">Discussion Points</h3>
                 <ul className="space-y-2">
                    {meeting.discussionPoints.map((point, idx) => (
                        <li key={idx} className="flex gap-2 text-sm text-gray-700">
                            <span className="text-blue-400 font-bold">•</span>
                            {point}
                        </li>
                    ))}
                 </ul>
              </div>

               <div>
                 <h3 className="font-bold text-gray-900 uppercase text-xs tracking-wider mb-3">Attendees</h3>
                 <div className="flex flex-wrap gap-2">
                    {meeting.attendees.map((att, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 bg-white border border-gray-200 px-2 py-1 rounded text-xs text-gray-600">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-400"></div>
                            {att.includes('@') ? att.split('@')[0] : att}
                        </div>
                    ))}
                 </div>
              </div>
           </div>

           {/* Right Col: Action Items */}
           <div className="md:col-span-2 p-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                   Action Items
                   <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full">{meeting.actionItems.length}</span>
                </h3>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-normal text-gray-400">Click to update status</span>
                  <button
                    onClick={handleOpenAddModal}
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors shadow-sm text-sm font-medium"
                    title="Add New Action Item"
                  >
                    <Plus size={16} />
                    Add Action Item
                  </button>
                </div>
              </div>
              
              <div className="space-y-4">
                 {meeting.actionItems.map((item) => (
                    <div 
                        key={item.id} 
                        onClick={() => openEditModal(item)}
                        className="group p-4 rounded-lg border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all bg-white cursor-pointer relative"
                    >
                        <div className="flex justify-between items-start mb-2 pr-8">
                            <div>
                                <p className="font-medium text-gray-900">{item.description}</p>
                                {item.relatedDiscussionPoint && (
                                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                                       <span className="font-semibold text-blue-500">Context:</span> 
                                       {item.relatedDiscussionPoint}
                                    </p>
                                )}
                                {item.remarks && (
                                    <p className="text-xs text-amber-600 mt-1 italic">Note: {item.remarks}</p>
                                )}
                            </div>
                            <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ml-2
                                ${item.status === ActionStatus.COMPLETED ? 'bg-green-100 text-green-700' : ''}
                                ${item.status === ActionStatus.OPEN ? 'bg-blue-100 text-blue-700' : ''}
                                ${item.status === ActionStatus.IN_PROGRESS ? 'bg-amber-100 text-amber-700' : ''}
                                ${item.status === ActionStatus.OVERDUE ? 'bg-red-100 text-red-700' : ''}
                            `}>
                                {item.status}
                            </span>
                        </div>
                        
                        <div className="flex items-center gap-4 text-xs text-gray-500 mt-2 pt-2 border-t border-gray-50">
                             <div className="flex items-center gap-1">
                                <User size={14} />
                                {item.owner}
                             </div>
                             <div className="flex items-center gap-1">
                                <Calendar size={14} />
                                <span className={item.status === ActionStatus.OVERDUE ? 'text-red-600 font-bold' : ''}>
                                    Due: {item.dueDate}
                                </span>
                             </div>
                             <button 
                                onClick={(e) => handleSendIndividualReminder(item, e)}
                                disabled={notifyingId === item.id}
                                className={`ml-auto flex items-center gap-1.5 font-bold px-3 py-1 rounded transition-all border
                                  ${lastNotifiedId === item.id 
                                    ? 'bg-green-50 text-green-600 border-green-200' 
                                    : 'text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-transparent hover:border-blue-100'}
                                  ${notifyingId === item.id ? 'opacity-70 cursor-wait bg-blue-50' : ''}
                                `}
                             >
                                {notifyingId === item.id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                ) : lastNotifiedId === item.id ? (
                                    <Check size={12} />
                                ) : (
                                    <Send size={12} />
                                )}
                                {lastNotifiedId === item.id ? 'Dispatched' : 'Notify'}
                             </button>
                        </div>

                        {/* Hover Actions */}
                        <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button 
                                onClick={() => openEditModal(item)}
                                className="p-1.5 bg-blue-50 text-blue-600 rounded-full hover:bg-blue-100 border border-blue-200 shadow-sm transition-colors"
                                title="Edit action item"
                             >
                                <Edit3 size={14} />
                             </button>
                             <button 
                                onClick={(e) => handleDeleteActionItem(item, e)}
                                className="p-1.5 bg-red-50 text-red-600 rounded-full hover:bg-red-100 border border-red-200 shadow-sm transition-colors"
                                title="Delete action item"
                             >
                                <Trash2 size={14} />
                             </button>
                        </div>
                    </div>
                 ))}
                 {meeting.actionItems.length === 0 && (
                    <p className="text-gray-400 text-center italic py-8">No action items recorded.</p>
                 )}
              </div>
           </div>
        </div>
      </div>

      {/* Activity Log Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-8 py-5 border-b border-gray-100 flex items-center gap-2">
           <History size={20} className="text-gray-400" />
           <h3 className="text-lg font-bold text-gray-900">Activity Log & Audit Trail</h3>
        </div>
        <div className="p-8">
           <div className="space-y-6 border-l-2 border-gray-100 ml-3 pl-8">
              {meeting.logs && meeting.logs.length > 0 ? (
                 meeting.logs.map((log) => (
                    <div key={log.id} className="relative">
                       <div className={`absolute -left-[41px] top-1 w-5 h-5 rounded-full border-2 border-white 
                          ${log.type === 'UPDATE' || log.type === 'ALERT' ? 'bg-amber-400' : 'bg-blue-400'}
                       `}></div>
                       <p className="text-sm text-gray-800 font-medium">{log.message}</p>
                       <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                          <Clock size={12} />
                          {new Date(log.timestamp).toLocaleString()}
                       </p>
                    </div>
                 ))
              ) : (
                  <p className="text-gray-400 italic">No activity recorded yet.</p>
              )}
           </div>
        </div>
      </div>

      {/* Edit Action Item Modal */}
      {selectedAction && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up flex flex-col max-h-[95vh] border border-gray-200">
                <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-white">
                    <h3 className="font-bold text-xl text-slate-800">Update Action Item</h3>
                    <button onClick={closeEditModal} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X size={24} />
                    </button>
                </div>
                
                <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
                    {/* Validation Error Popup */}
                    {showEditValidationPopup && editValidationErrors.length > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-xl p-4 animate-shake">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-red-100 rounded-lg">
                            <AlertTriangle size={20} className="text-red-600" />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-bold text-red-800 mb-2">Please fill in the required fields</h4>
                            <ul className="space-y-1">
                              {editValidationErrors.map((error, index) => (
                                <li key={index} className="text-sm text-red-700 flex items-center gap-2">
                                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                                  {error}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <button 
                            onClick={() => setShowEditValidationPopup(false)}
                            className="text-red-400 hover:text-red-600 transition-colors"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Context Block */}
                    <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-5 shadow-sm">
                         <div className="flex items-center gap-2 text-blue-700 mb-3">
                             <FileText size={16} />
                             <span className="text-[10px] font-bold uppercase tracking-widest">Discussion Context</span>
                         </div>
                         <p className="text-sm font-semibold text-blue-900 leading-relaxed">
                             {selectedAction.relatedDiscussionPoint || "No specific discussion point linked."}
                         </p>
                    </div>

                    <div className="space-y-2">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Task Description <span className="text-red-500">*</span></label>
                        <textarea
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className={`w-full p-4 border rounded-xl text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-24 resize-none bg-white transition-all ${!editDescription.trim() && showEditValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-200'}`}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                             <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Owner <span className="text-red-500">*</span></label>
                             <div className="relative group">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors">
                                    <User size={16} />
                                </div>
                                <input 
                                    type="text"
                                    value={editOwner}
                                    onChange={(e) => setEditOwner(e.target.value)}
                                    className={`w-full pl-10 pr-4 py-3 border rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-800 ${!editOwner.trim() && showEditValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-100 bg-slate-50/50'}`}
                                />
                             </div>
                        </div>
                        <div className="space-y-2">
                             <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Due Date <span className="text-red-500">*</span></label>
                             <div className="relative">
                                <input 
                                    type="date"
                                    value={editDueDate}
                                    onChange={(e) => setEditDueDate(e.target.value)}
                                    className={`w-full px-4 py-3 border rounded-xl text-sm font-medium bg-slate-800 text-slate-300 focus:ring-2 focus:ring-blue-500 outline-none transition-all appearance-none ${!editDueDate && showEditValidationPopup ? 'border-red-500' : 'border-slate-700'}`}
                                />
                             </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                         <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Owner Email <span className="text-red-500">*</span></label>
                         <div className="relative group">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors">
                                <Mail size={16} />
                            </div>
                            <input 
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                placeholder="owner@company.com"
                                className={`w-full pl-10 pr-4 py-3 border rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-800 ${(!editEmail.trim() || (showEditValidationPopup && editValidationErrors.some(e => e.includes('email')))) && showEditValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-100 bg-slate-50/50'}`}
                            />
                         </div>
                    </div>

                    <div className="space-y-2">
                        <label className="block text-sm font-semibold text-slate-700">Current Status</label>
                        <div className="relative">
                            <select
                                value={editStatus}
                                onChange={(e) => setEditStatus(e.target.value as ActionStatus)}
                                className="w-full p-3.5 border border-slate-700 bg-slate-800 text-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none appearance-none cursor-pointer"
                            >
                                {Object.values(ActionStatus).map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                <Clock size={16} />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className={`block text-sm font-semibold ${isDateChanged ? 'text-amber-600' : 'text-slate-700'}`}>
                            {isDateChanged ? 'Reason for Rescheduling' : 'Remarks / Updates'}
                        </label>
                        <textarea
                            value={editRemarks}
                            onChange={(e) => setEditRemarks(e.target.value)}
                            placeholder={isDateChanged ? "Explain why the date is being changed..." : "Add comments, blockers, or progress updates..."}
                            className={`w-full p-4 border rounded-xl text-sm font-medium focus:ring-2 outline-none h-28 resize-none transition-all ${
                                isDateChanged 
                                    ? 'border-amber-300 focus:ring-amber-500 bg-amber-50 text-slate-800' 
                                    : 'border-slate-700 bg-slate-800 text-slate-300 focus:ring-blue-500 placeholder:text-slate-500'
                            }`}
                        />
                    </div>
                </div>

                <div className="px-6 py-5 bg-slate-50 border-t border-gray-100 flex justify-end gap-3 shrink-0">
                    <button 
                        onClick={(e) => handleSendIndividualReminder(selectedAction, e)}
                        disabled={notifyingId === selectedAction.id}
                        className={`mr-auto flex items-center gap-2 px-4 py-2.5 font-bold text-sm rounded-xl transition-all shadow-sm
                          ${lastNotifiedId === selectedAction.id 
                            ? 'bg-green-100 text-green-700 border border-green-200' 
                            : 'bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-100'}
                          ${notifyingId === selectedAction.id ? 'opacity-70 cursor-wait bg-blue-50' : ''}
                        `}
                    >
                        {notifyingId === selectedAction.id ? (
                            <Loader2 size={16} className="animate-spin" />
                        ) : lastNotifiedId === selectedAction.id ? (
                            <Check size={16} />
                        ) : (
                            <Send size={16} />
                        )}
                        {lastNotifiedId === selectedAction.id ? 'Sent via Relay' : 'Notify Owner'}
                    </button>
                    <button 
                        onClick={closeEditModal}
                        className="px-6 py-2.5 text-slate-600 font-bold text-sm hover:bg-slate-200 rounded-xl transition-all active:scale-95"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={saveActionChanges}
                        className="px-8 py-2.5 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/20 active:scale-95"
                    >
                        Save Changes
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Add Action Item Modal */}
      {showAddActionModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up flex flex-col max-h-[95vh] border border-gray-200">
            <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-white">
              <h3 className="font-bold text-xl text-slate-800">Add New Action Item</h3>
              <button 
                onClick={handleCloseAddModal} 
                disabled={isCreatingAction}
                className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
              {/* Validation Error Popup */}
              {showValidationPopup && validationErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 animate-shake">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-red-100 rounded-lg">
                      <AlertTriangle size={20} className="text-red-600" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-red-800 mb-2">Please fill in the required fields</h4>
                      <ul className="space-y-1">
                        {validationErrors.map((error, index) => (
                          <li key={index} className="text-sm text-red-700 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                            {error}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button 
                      onClick={() => setShowValidationPopup(false)}
                      className="text-red-400 hover:text-red-600 transition-colors"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  Task Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={newActionDescription}
                  onChange={(e) => setNewActionDescription(e.target.value)}
                  placeholder="Enter the action item description..."
                  className={`w-full p-4 border rounded-xl text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-24 resize-none bg-white transition-all ${!newActionDescription.trim() && showValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-200'}`}
                  disabled={isCreatingAction}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">Owner Name <span className="text-red-500">*</span></label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors">
                      <User size={16} />
                    </div>
                    <input 
                      type="text"
                      value={newActionOwner}
                      onChange={(e) => setNewActionOwner(e.target.value)}
                      placeholder="Owner name"
                      className={`w-full pl-10 pr-4 py-3 border rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-800 ${!newActionOwner.trim() && showValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-100 bg-slate-50/50'}`}
                      disabled={isCreatingAction}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">Due Date <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <input 
                      type="date"
                      value={newActionDueDate}
                      onChange={(e) => setNewActionDueDate(e.target.value)}
                      className={`w-full px-4 py-3 border rounded-xl text-sm font-medium bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none transition-all ${!newActionDueDate && showValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-200'}`}
                      disabled={isCreatingAction}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">Owner Email <span className="text-red-500">*</span></label>
                <div className="relative group">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors">
                    <Mail size={16} />
                  </div>
                  <input 
                    type="email"
                    value={newActionEmail}
                    onChange={(e) => setNewActionEmail(e.target.value)}
                    placeholder="owner@company.com"
                    className={`w-full pl-10 pr-4 py-3 border rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-slate-800 ${(!newActionEmail.trim() || (showValidationPopup && validationErrors.some(e => e.includes('email')))) ? (showValidationPopup ? 'border-red-300 bg-red-50/30' : 'border-gray-100 bg-slate-50/50') : 'border-gray-100 bg-slate-50/50'}`}
                    disabled={isCreatingAction}
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-5 bg-slate-50 border-t border-gray-100 flex justify-end gap-3 shrink-0">
              <button 
                onClick={handleCloseAddModal}
                disabled={isCreatingAction}
                className="px-6 py-2.5 text-slate-600 font-bold text-sm hover:bg-slate-200 rounded-xl transition-all active:scale-95 disabled:opacity-50"
              >
                Cancel
              </button>
              <button 
                onClick={handleAddActionItem}
                disabled={isCreatingAction}
                className="px-8 py-2.5 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isCreatingAction ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Plus size={16} />
                    Add Action Item
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Email Validation Popup */}
      {showBulkEmailValidationPopup && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in-up border border-gray-200">
            <div className="px-6 py-5 border-b border-red-100 flex justify-between items-center bg-red-50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertTriangle size={24} className="text-red-600" />
                </div>
                <h3 className="font-bold text-lg text-red-800">Cannot Send Notifications</h3>
              </div>
              <button 
                onClick={() => setShowBulkEmailValidationPopup(false)} 
                className="text-red-400 hover:text-red-600 transition-colors"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-700 font-medium">
                Add valid email IDs to all action items to notify attendees.
              </p>
              
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 max-h-60 overflow-y-auto">
                <p className="text-xs font-bold text-red-800 uppercase tracking-wider mb-3">
                  Action Items with Invalid Emails ({invalidEmailItems.length})
                </p>
                <ul className="space-y-3">
                  {invalidEmailItems.map((item, index) => (
                    <li key={index} className="bg-white p-3 rounded-lg border border-red-100 shadow-sm">
                      <div className="flex items-start gap-2">
                        <Mail size={14} className="text-red-500 mt-0.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{item.description}</p>
                          <p className="text-xs text-gray-500 mt-1">Owner: {item.owner}</p>
                          <p className="text-xs text-red-600 font-medium mt-1">{item.issue}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-gray-500">
                Click on each action item above to edit and add a valid email address.
              </p>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
              <button 
                onClick={() => setShowBulkEmailValidationPopup(false)}
                className="px-6 py-2.5 bg-red-600 text-white font-bold text-sm rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-900/20 active:scale-95"
              >
                Got it, I'll fix the emails
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MoMDetail;
