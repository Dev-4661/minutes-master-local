
import React, { useState } from 'react';
import { useMoM } from '../context/MoMContext';
import { Link } from 'react-router-dom';
import { Calendar, Search, Users, ChevronRight, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Meeting } from '../types';

const MoMList: React.FC = () => {
  const { meetings } = useMoM();
  const [searchTerm, setSearchTerm] = useState('');

  // Log all meeting IDs to help identify sample vs real meetings
  console.log('📋 ALL MEETINGS IN LIST:');
  meetings.forEach(m => {
    console.log(`   ${m.id.length <= 3 ? '🧪 SAMPLE' : '📄 REAL'} - ID: ${m.id}, Title: ${m.title}`);
  });

  const filteredMeetings = meetings.filter(m => 
    m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.agenda.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const downloadAsExcel = (meeting: Meeting) => {
    // Generate a structured CSV that opens perfectly in Excel
    const headers = ["Section", "Detail", "Owner", "Due Date", "Status", "Context/Discussion"];
    const rows: string[][] = [
      ["MEETING DETAILS", "", "", "", "", ""],
      ["Title", meeting.title, "", "", "", ""],
      ["Date", meeting.date, "", "", "", ""],
      ["Organizer", meeting.organizer, "", "", "", ""],
      ["Attendees", meeting.attendees.join('; '), "", "", "", ""],
      ["Agenda", meeting.agenda, "", "", "", ""],
      ["", "", "", "", "", ""],
      ["DISCUSSION POINTS", "", "", "", "", ""],
      ...meeting.discussionPoints.map((p, i) => [`Point ${i + 1}`, p, "", "", "", ""]),
      ["", "", "", "", "", ""],
      ["ACTION ITEMS", "Description", "Owner", "Due Date", "Status", "Related Discussion"],
      ...meeting.actionItems.map(a => [
        "Task", 
        a.description, 
        a.owner, 
        a.dueDate, 
        a.status, 
        a.relatedDiscussionPoint || ""
      ])
    ];

    const csvContent = "\uFEFF" + rows.map(r => r.map(cell => `"${(cell || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `${meeting.title.replace(/\s+/g, '_')}_MoM.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadAsPDF = (meeting: Meeting) => {
    // For PDF without external heavy libraries, the most reliable cross-browser way is window.print()
    // We navigate to the detail page and trigger print, or create a temporary printable view.
    // In this implementation, we will open a new window with a print-ready version of the meeting.
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const actionItemsHtml = meeting.actionItems.map(a => `
      <tr>
        <td style="border: 1px solid #ddd; padding: 8px;">${a.description}</td>
        <td style="border: 1px solid #ddd; padding: 8px;">${a.owner}</td>
        <td style="border: 1px solid #ddd; padding: 8px;">${a.dueDate}</td>
        <td style="border: 1px solid #ddd; padding: 8px;">${a.status}</td>
      </tr>
    `).join('');

    const discussionHtml = meeting.discussionPoints.map(p => `<li>${p}</li>`).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>${meeting.title} - MoM</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; }
            h1 { color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 10px; }
            .meta { margin-bottom: 30px; }
            .meta p { margin: 5px 0; }
            .section { margin-bottom: 25px; }
            .section-title { font-weight: bold; text-transform: uppercase; font-size: 14px; color: #666; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background-color: #f3f4f6; text-align: left; border: 1px solid #ddd; padding: 8px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <h1>Minutes of Meeting: ${meeting.title}</h1>
          <div class="meta">
            <p><strong>Date:</strong> ${meeting.date}</p>
            <p><strong>Organizer:</strong> ${meeting.organizer}</p>
            <p><strong>Attendees:</strong> ${meeting.attendees.join(', ')}</p>
          </div>
          
          <div class="section">
            <div class="section-title">Agenda</div>
            <p>${meeting.agenda}</p>
          </div>

          <div class="section">
            <div class="section-title">Discussion Points</div>
            <ul>${discussionHtml}</ul>
          </div>

          <div class="section">
            <div class="section-title">Action Items</div>
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Owner</th>
                  <th>Due Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>${actionItemsHtml}</tbody>
            </table>
          </div>
          
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const downloadRepository = () => {
    // Flatten all data for CSV export - Master Action Tracker
    const headers = [
      'Meeting Title',
      'Date',
      'Organizer',
      'Task Description',
      'Related Discussion Point',
      'Owner',
      'Due Date',
      'Status',
      'Remarks'
    ];

    const rows: string[] = [];

    meetings.forEach(m => {
      if (m.actionItems && m.actionItems.length > 0) {
        m.actionItems.forEach(a => {
          const row = [
            `"${m.title.replace(/"/g, '""')}"`,
            `"${m.date}"`,
            `"${m.organizer.replace(/"/g, '""')}"`,
            `"${a.description.replace(/"/g, '""')}"`,
            `"${(a.relatedDiscussionPoint || '').replace(/"/g, '""')}"`,
            `"${a.owner.replace(/"/g, '""')}"`,
            `"${a.dueDate}"`,
            `"${a.status}"`,
            `"${(a.remarks || '').replace(/"/g, '""')}"`
          ];
          rows.push(row.join(','));
        });
      } else {
        const row = [
          `"${m.title.replace(/"/g, '""')}"`,
          `"${m.date}"`,
          `"${m.organizer.replace(/"/g, '""')}"`,
          "", "", "", "", "", ""
        ];
        rows.push(row.join(','));
      }
    });

    const csvContent = "\uFEFF" + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Master_Action_Tracker_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
           <h1 className="text-2xl font-bold text-gray-900">Meeting Repository</h1>
           <p className="text-gray-500">Manage minutes and track history.</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:flex-none">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input 
              type="text"
              placeholder="Search meetings..."
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-full md:w-64"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button 
             onClick={downloadRepository}
             className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
             title="Download All Meetings (Excel/CSV)"
          >
             <FileSpreadsheet size={18} className="text-green-600" />
             <span className="hidden md:inline">Export Repository</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {filteredMeetings.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            No meetings found. Upload a new one to get started.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredMeetings.map((meeting) => (
              <div key={meeting.id} className="p-6 hover:bg-gray-50 transition-colors group">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                        <Link to={`/meetings/${meeting.id}`}>{meeting.title}</Link>
                      </h3>
                      {meeting.originalFileName && (
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                           File: {meeting.originalFileName}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-600 text-sm mb-3 line-clamp-2">{meeting.agenda}</p>
                    
                    <div className="flex items-center gap-6 text-sm text-gray-500">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={16} />
                        {meeting.date}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users size={16} />
                        {meeting.attendees.length} Attendees
                      </div>
                      <div className="flex items-center gap-1.5">
                         <span className={`w-2 h-2 rounded-full ${
                             (meeting.actionItems || []).some(a => a.status === 'OVERDUE') ? 'bg-red-500' : 
                             (meeting.actionItems || []).every(a => a.status === 'COMPLETED') ? 'bg-green-500' : 'bg-blue-500'
                         }`} />
                         {(meeting.actionItems || []).length} Actions
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                     <button 
                        onClick={() => downloadAsExcel(meeting)}
                        className="p-2.5 text-gray-400 hover:text-green-600 border border-gray-200 rounded-lg hover:border-green-200 transition-colors bg-white shadow-sm" 
                        title="Download as Excel"
                     >
                        <FileSpreadsheet size={18} />
                     </button>
                     <button 
                        onClick={() => downloadAsPDF(meeting)}
                        className="p-2.5 text-gray-400 hover:text-red-600 border border-gray-200 rounded-lg hover:border-red-200 transition-colors bg-white shadow-sm" 
                        title="Download as PDF"
                     >
                        <FileText size={18} />
                     </button>
                     <div className="w-px h-8 bg-gray-100 mx-1 hidden md:block"></div>
                     <Link 
                        to={`/meetings/${meeting.id}`}
                        className="flex items-center gap-1 bg-white border border-gray-300 px-4 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all shadow-sm"
                     >
                        View Details
                        <ChevronRight size={16} />
                     </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MoMList;
