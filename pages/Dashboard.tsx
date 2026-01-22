import React, { useMemo } from 'react';
import { useMoM } from '../context/MoMContext';
import { ActionStatus } from '../types';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { AlertCircle, CheckCircle2, Clock, ListTodo } from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

const Dashboard: React.FC = () => {
  const { meetings } = useMoM();

  const stats = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let completed = 0;
    let overdue = 0;

    if (!meetings || !Array.isArray(meetings)) {
      return { open: 0, inProgress: 0, completed: 0, overdue: 0, total: 0 };
    }

    meetings.forEach(m => {
      if (!m.actionItems || !Array.isArray(m.actionItems)) return;
      
      m.actionItems.forEach(a => {
        if (a.status === ActionStatus.OPEN) open++;
        if (a.status === ActionStatus.IN_PROGRESS) inProgress++;
        if (a.status === ActionStatus.COMPLETED) completed++;
        if (a.status === ActionStatus.OVERDUE) overdue++;
      });
    });

    return { open, inProgress, completed, overdue, total: open + inProgress + completed + overdue };
  }, [meetings]);

  const pieData = [
    { name: 'Open', value: stats.open },
    { name: 'In Progress', value: stats.inProgress },
    { name: 'Completed', value: stats.completed },
    { name: 'Overdue', value: stats.overdue },
  ];

  // Last 5 meetings action item count
  const barData = (meetings && Array.isArray(meetings) ? meetings.slice(0, 5) : []).map(m => ({
    name: m.title.substring(0, 15) + '...',
    actions: (m.actionItems || []).length,
    date: m.date
  })).reverse();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard title="Open Actions" value={stats.open} icon={<ListTodo className="text-blue-600" />} color="bg-blue-50 border-blue-200" />
        <StatCard title="In Progress" value={stats.inProgress} icon={<Clock className="text-amber-600" />} color="bg-amber-50 border-amber-200" />
        <StatCard title="Completed" value={stats.completed} icon={<CheckCircle2 className="text-green-600" />} color="bg-green-50 border-green-200" />
        <StatCard title="Overdue" value={stats.overdue} icon={<AlertCircle className="text-red-600" />} color="bg-red-50 border-red-200" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold mb-4 text-gray-800">Action Item Status Distribution</h3>
          <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
             </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold mb-4 text-gray-800">Actions per Recent Meeting</h3>
           <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{fill: 'transparent'}} />
                <Bar dataKey="actions" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
           </div>
        </div>
      </div>
      
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-800">Recent Critical Items (Overdue)</h3>
            <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">View All</button>
        </div>
        <div className="divide-y divide-gray-100">
            {(meetings && Array.isArray(meetings) ? meetings : [])
              .filter(m => m.actionItems && Array.isArray(m.actionItems))
              .flatMap(m => m.actionItems.map(a => ({...a, meetingTitle: m.title})))
              .filter(a => a.status === ActionStatus.OVERDUE)
              .slice(0, 3)
              .map((item, idx) => (
                <div key={idx} className="p-4 flex items-center justify-between hover:bg-gray-50">
                    <div className="flex items-start gap-3">
                        <div className="mt-1 p-1 bg-red-100 rounded text-red-600">
                            <AlertCircle size={16} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-900">{item.description}</p>
                            <p className="text-xs text-gray-500">Meeting: {item.meetingTitle} • Owner: {item.owner}</p>
                        </div>
                    </div>
                    <span className="text-xs font-semibold text-red-600 bg-red-50 px-2 py-1 rounded border border-red-100">
                        Due: {item.dueDate}
                    </span>
                </div>
            ))}
            {(meetings && Array.isArray(meetings) ? meetings : [])
              .filter(m => m.actionItems && Array.isArray(m.actionItems))
              .flatMap(m => m.actionItems)
              .filter(a => a.status === ActionStatus.OVERDUE).length === 0 && (
                <div className="p-8 text-center text-gray-500">No overdue items. Great job!</div>
            )}
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, color }: { title: string, value: number, icon: React.ReactNode, color: string }) => (
  <div className={`p-6 rounded-xl border ${color} flex items-center justify-between`}>
    <div>
      <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
      <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
    </div>
    <div className="p-3 bg-white bg-opacity-60 rounded-full shadow-sm">
      {icon}
    </div>
  </div>
);

export default Dashboard;
