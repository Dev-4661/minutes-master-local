import { 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  Timestamp,
  setDoc
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { Meeting, ActionItem, ActionStatus } from '../types';

const MEETINGS_COLLECTION = 'meetings';

/**
 * Convert Firestore timestamp to ISO string
 */
const timestampToISO = (timestamp: any): string => {
  if (timestamp?.toDate) {
    return timestamp.toDate().toISOString();
  }
  return timestamp || new Date().toISOString();
};

/**
 * Add a new meeting to Firestore
 */
export const addMeeting = async (meeting: Meeting): Promise<string> => {
  try {
    // If meeting has an ID, use setDoc to preserve it, otherwise use addDoc
    if (meeting.id) {
      const docRef = doc(db, MEETINGS_COLLECTION, meeting.id);
      await setDoc(docRef, {
        ...meeting,
        createdAt: meeting.createdAt || new Date().toISOString()
      });
      return meeting.id;
    } else {
      const docRef = await addDoc(collection(db, MEETINGS_COLLECTION), {
        ...meeting,
        createdAt: Timestamp.now()
      });
      return docRef.id;
    }
  } catch (error) {
    console.error('Error adding meeting:', error);
    throw error;
  }
};

/**
 * Get all meetings from Firestore
 */
export const getMeetings = async (): Promise<Meeting[]> => {
  try {
    const q = query(collection(db, MEETINGS_COLLECTION), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: timestampToISO(doc.data().createdAt),
      logs: doc.data().logs || []
    } as Meeting));
  } catch (error) {
    console.error('Error getting meetings:', error);
    throw error;
  }
};

/**
 * Subscribe to real-time meeting updates
 */
export const subscribeMeetings = (callback: (meetings: Meeting[]) => void): (() => void) => {
  const q = query(collection(db, MEETINGS_COLLECTION), orderBy('createdAt', 'desc'));
  
  console.log('📡 FIRESTORE: Setting up real-time subscription...');
  
  return onSnapshot(q, (snapshot) => {
    console.log('📡 FIRESTORE: Snapshot received at', new Date().toLocaleTimeString());
    console.log('   Document count:', snapshot.docs.length);
    console.log('   Document IDs:', snapshot.docs.map(d => d.id));
    
    const meetings = snapshot.docs.map(doc => {
      const data = doc.data();
      console.log(`   Processing doc ${doc.id}, has actionItems:`, !!data.actionItems);
      
      return {
        id: doc.id,
        title: data.title,
        date: data.date,
        organizer: data.organizer,
        attendees: data.attendees || [],
        agenda: data.agenda,
        discussionPoints: data.discussionPoints || [],
        actionItems: (data.actionItems || []).map((item: any) => ({
          id: item.id,
          description: item.description,
          owner: item.owner,
          ownerEmail: item.ownerEmail || '',
          dueDate: item.dueDate,
          status: item.status,
          remarks: item.remarks || '',
          relatedDiscussionPoint: item.relatedDiscussionPoint || ''
        })),
        createdAt: timestampToISO(data.createdAt),
        originalFileName: data.originalFileName || '',
        logs: data.logs || []
      } as Meeting;
    });
    
    console.log('📡 FIRESTORE: Calling callback with', meetings.length, 'meetings');
    callback(meetings);
  }, (error) => {
    console.error('❌ FIRESTORE: Error in meetings subscription:', error);
  });
};

/**
 * Update a meeting in Firestore
 */
export const updateMeeting = async (meetingId: string, updates: Partial<Meeting>): Promise<void> => {
  try {
    const startTime = Date.now();
    console.log('🔥 FIRESTORE: Starting update at', new Date().toLocaleTimeString());
    console.log('   Meeting ID:', meetingId);
    console.log('   Update keys:', Object.keys(updates));
    
    const meetingRef = doc(db, MEETINGS_COLLECTION, meetingId);
    
    // CRITICAL: Always include updatedAt to guarantee onSnapshot triggers
    // Firestore may not fire listeners for nested array-only changes
    const updatesWithTimestamp = {
      ...updates,
      updatedAt: new Date().toISOString()
    };
    
    await setDoc(meetingRef, updatesWithTimestamp, { merge: true });
    
    const elapsed = Date.now() - startTime;
    console.log('✅ FIRESTORE: Update completed in', elapsed, 'ms');
  } catch (error) {
    console.error('❌ FIRESTORE: Error updating meeting:', error);
    throw error;
  }
};

/**
 * Delete a meeting from Firestore
 */
export const deleteMeeting = async (meetingId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, MEETINGS_COLLECTION, meetingId));
  } catch (error) {
    console.error('Error deleting meeting:', error);
    throw error;
  }
};

/**
 * Update a specific action item in a meeting
 */
export const updateActionItem = async (
  meetingId: string, 
  actionId: string, 
  updates: Partial<ActionItem>,
  meeting: Meeting
): Promise<void> => {
  const updatedActionItems = meeting.actionItems.map(item => 
    item.id === actionId ? { ...item, ...updates } : item
  );
  
  await updateMeeting(meetingId, { actionItems: updatedActionItems });
};

/**
 * Add a log entry to a meeting
 */
export const addLogEntry = async (
  meetingId: string, 
  message: string,
  meeting: Meeting,
  type: 'INFO' | 'ALERT' | 'UPDATE' = 'INFO'
): Promise<void> => {
  const newLog = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    message,
    type
  };
  
  const updatedLogs = [newLog, ...(meeting.logs || [])];
  await updateMeeting(meetingId, { logs: updatedLogs });
};
