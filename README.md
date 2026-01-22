# MinutesMaster AI 📋

AI-powered meeting minutes management system with automated action item tracking, real-time collaboration, and email notifications.

## 🌟 Features

### Core Features
- **AI-Powered Parsing**: Upload meeting transcripts and let Google Gemini AI extract action items, discussion points, and attendees
- **Real-time Sync**: Firebase Firestore integration for live updates across all users
- **Email Notifications**: Automated reminders sent to action item owners
- **Action Item Tracking**: Track status (Open, In Progress, Completed, Overdue)
- **Dashboard Analytics**: Visual insights with charts and statistics
- **Email-based Updates**: Users can update remarks via email links without logging in

### Technical Features
- React 19 + TypeScript for type-safe development
- Vite for lightning-fast builds
- Firebase Firestore for real-time database
- Google Gemini AI for intelligent parsing
- Nodemailer for email delivery
- Responsive UI with Tailwind CSS

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ installed
- Gmail account with App Password enabled
- Google Gemini API key
- Firebase project

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/Dev-4661/Minutes-Master.git
cd Minutes-Master
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
```bash
# Copy the example file
cp .env.example .env

# Edit .env and add your credentials:
# - EMAIL_PASSWORD: Your Gmail app password
# - VITE_API_KEY: Your Google Gemini API key
```

4. **Set up Firebase**
- Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
- Enable Firestore Database
- Copy your Firebase config to `services/firebaseConfig.ts`

5. **Run the application**

**Terminal 1 - Frontend:**
```bash
npm run dev
```

**Terminal 2 - Email Server:**
```bash
npm run server
```

**Terminal 3 - Build (optional):**
```bash
npm run build
```

6. **Access the app**
- Frontend: http://localhost:5173
- Email API: http://localhost:3001

## 📧 Email Configuration

### Gmail Setup
1. Enable 2-Factor Authentication on your Google account
2. Generate App Password: https://myaccount.google.com/apppasswords
3. Copy the 16-character password to `.env` file

### Supported Email Providers
- ✅ Gmail (tested)
- ✅ Outlook/Hotmail (recipients)
- ✅ Any SMTP-compatible provider

## 🔑 API Keys

### Google Gemini AI
1. Visit: https://makersuite.google.com/app/apikey
2. Create an API key
3. Add to `.env` as `VITE_API_KEY`

## 📁 Project Structure

```
Minutes-Master/
├── components/          # Reusable React components
│   └── Layout.tsx      # Main app layout with sidebar
├── context/            # React Context for state management
│   └── MoMContext.tsx  # Meeting minutes global state
├── pages/              # Main application pages
│   ├── Dashboard.tsx   # Analytics dashboard
│   ├── MoMList.tsx     # Meeting list view
│   ├── MoMDetail.tsx   # Meeting detail with action items
│   ├── UploadMoM.tsx   # AI-powered file upload
│   ├── Login.tsx       # Simple authentication
│   └── src/pages/
│       └── UpdateActionItem.tsx  # Public action item update page
├── services/           # Backend integrations
│   ├── firebaseConfig.ts        # Firebase initialization
│   ├── firestoreService.ts      # Firestore CRUD operations
│   ├── geminiService.ts         # Google Gemini AI integration
│   └── notificationService.ts   # Email notification handler
├── server.tsx          # Express email relay server
├── App.tsx             # Main React app with routing
└── types.ts            # TypeScript type definitions
```

## 🛠️ Tech Stack

### Frontend
- **React 19** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool
- **React Router v6** - Navigation
- **Tailwind CSS** - Styling
- **Lucide React** - Icons

### Backend Services
- **Firebase Firestore** - Real-time NoSQL database
- **Express.js** - Email API server
- **Nodemailer** - Email delivery
- **Google Gemini AI** - AI-powered parsing

## 🎯 Usage

### 1. Upload Meeting Minutes
- Go to "Upload & Parse" page
- Upload a .txt file with meeting transcript
- AI extracts action items automatically

### 2. Manage Action Items
- View all action items on Dashboard
- Edit owner, due date, status, remarks
- Changes sync in real-time

### 3. Send Notifications
- Click "Notify" button next to any action item
- Email sent with update link
- User can update remarks without logging in

### 4. Track Progress
- Dashboard shows visual analytics
- Filter by status (Open/In Progress/Completed/Overdue)
- Export meetings to Excel/CSV

## 🔐 Security

- **Environment Variables**: Never commit `.env` files
- **Firebase Rules**: Configure appropriate read/write rules
- **Email Validation**: Regex validation for email addresses
- **Public Routes**: Only UpdateActionItem page is public

## 📊 Firebase Firestore Structure

```
meetings/
  ├── {meetingId}
      ├── id: string
      ├── title: string
      ├── date: string
      ├── organizer: string
      ├── attendees: string[]
      ├── agenda: string
      ├── discussionPoints: string[]
      ├── actionItems: ActionItem[]
      │   ├── id: string
      │   ├── description: string
      │   ├── owner: string
      │   ├── ownerEmail: string
      │   ├── dueDate: string
      │   ├── status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE'
      │   └── remarks: string
      ├── logs: Log[]
      ├── createdAt: Timestamp
      └── updatedAt: Timestamp
```

## 🐛 Troubleshooting

### Email Not Sending
- Check EMAIL_PASSWORD in .env
- Ensure email server is running: `npm run server`
- Verify Gmail app password is correct
- Check console for SMTP errors

### Firebase Connection Issues
- Verify firebaseConfig.ts has correct credentials
- Check Firestore rules allow read/write
- Ensure Firebase project is active

### AI Parsing Issues
- Verify VITE_API_KEY is correct
- Check API quota at Google AI Studio
- Ensure meeting transcript is in plain text

## 📝 License

MIT License - feel free to use this project for personal or commercial purposes.

## 👥 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues or questions, please open an issue on GitHub.

---

Built with ❤️ using React, TypeScript, and Firebase
