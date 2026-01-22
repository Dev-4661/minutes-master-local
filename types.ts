
export enum ActionStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  OVERDUE = 'OVERDUE'
}

export interface ActionItem {
  id: string;
  description: string;
  owner: string; // Name
  ownerEmail?: string; // Email for notifications
  dueDate: string; // ISO Date string
  status: ActionStatus;
  remarks?: string;
  relatedDiscussionPoint?: string; // New field for traceability
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'INFO' | 'UPDATE' | 'ALERT';
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  organizer: string;
  attendees: string[];
  agenda: string;
  discussionPoints: string[];
  actionItems: ActionItem[];
  createdAt: string;
  originalFileName?: string;
  logs: LogEntry[];
}

export interface GeminiParsedResponse {
  title: string;
  date: string;
  organizer: string;
  attendees: string[];
  agenda: string;
  discussionPoints: string[];
  actionItems: {
    description: string;
    owner: string;
    ownerEmail?: string;
    dueDate: string;
    status: string;
    relatedDiscussionPoint: string;
  }[];
}
