
import React, { useState, useRef } from 'react';
import { Upload, FileType, Check, Loader2, Save, X, FileSpreadsheet, Clipboard, Video, Play } from 'lucide-react';
import { parseMeetingFile, parseMeetingVideo } from '../services/geminiService';
import { Meeting, ActionStatus } from '../types';
import { useMoM } from '../context/MoMContext';
import { useNavigate } from 'react-router-dom';

const UploadMoM: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'upload' | 'paste' | 'video'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [rawText, setRawText] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedData, setParsedData] = useState<Partial<Meeting> | null>(null);
  
  const videoInputRef = useRef<HTMLInputElement>(null);
  const { addMeeting } = useMoM();
  const navigate = useNavigate();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setParsedData(null); 
    }
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const vFile = e.target.files[0];
      setVideoFile(vFile);
      setVideoPreview(URL.createObjectURL(vFile));
      setParsedData(null);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = error => reject(error);
    });
  };

  const processVideo = async () => {
    if (!videoFile) return;
    setIsProcessing(true);
    try {
      const base64 = await fileToBase64(videoFile);
      const result = await parseMeetingVideo(base64, videoFile.type);
      handleParsedResult(result, videoFile.name);
    } catch (error) {
      alert("Failed to process video. Large files may take longer or exceed limits.");
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleParsedResult = (result: any, sourceName: string) => {
    const newMeeting: Meeting = {
      id: crypto.randomUUID(),
      title: result.title || "Untitled Meeting",
      date: result.date || new Date().toISOString().split('T')[0],
      organizer: result.organizer || "Unknown",
      attendees: result.attendees || [],
      agenda: result.agenda || "No agenda extracted",
      discussionPoints: result.discussionPoints || [],
      actionItems: (result.actionItems || []).map((item: any) => ({
        id: crypto.randomUUID(),
        description: item.description,
        owner: item.owner || 'Unassigned',
        ownerEmail: item.ownerEmail || '',
        dueDate: item.dueDate,
        status: mapStatus(item.status),
        relatedDiscussionPoint: item.relatedDiscussionPoint
      })),
      createdAt: new Date().toISOString(),
      originalFileName: sourceName,
      logs: []
    };
    setParsedData(newMeeting);
  };

  const downloadTemplate = () => {
    const templateRows = [
      "--- Meeting Details ---,,,",
      "Title,,,",
      "Date,,,",
      "Organizer,,,",
      "Agenda,,,",
      ",,,",
      "--- Invitees List ---,,,",
      "Name,Email,,",
      ",,,",
      ",,,",
      ",,,",
      "--- Action Items & Discussion ---,,,",
      "Sr. No,Discussion Points,Action Point,Tentive Timeline",
      "1,,,",
      "2,,,",
      "3,,,",
      "4,,,"
    ];

    const csvContent = templateRows.join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "MoM_Template.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const processFileContent = async (content: string, sourceName: string) => {
    setIsProcessing(true);
    try {
      const result = await parseMeetingFile(content);
      handleParsedResult(result, sourceName);
    } catch (error) {
      alert("Failed to process content. Please try again.");
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcessFile = () => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result;
      if (typeof text === 'string') {
        await processFileContent(text, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleProcessText = async () => {
    if (!rawText.trim()) return;
    await processFileContent(rawText, "Raw Text Input");
  };

  const mapStatus = (status: string): ActionStatus => {
    const s = status ? status.toUpperCase() : 'OPEN';
    if (s.includes('COMPLET')) return ActionStatus.COMPLETED;
    if (s.includes('PROGRESS')) return ActionStatus.IN_PROGRESS;
    if (s.includes('OVERDUE')) return ActionStatus.OVERDUE;
    return ActionStatus.OPEN;
  };

  const handleSave = () => {
    if (parsedData) {
      addMeeting(parsedData as Meeting);
      navigate('/meetings');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
            <h1 className="text-3xl font-bold text-gray-900">Add Meeting Notes</h1>
            <p className="text-gray-500">Upload CSV, paste text, or process a meeting video recording.</p>
        </div>
        <button 
            onClick={downloadTemplate}
            className="flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2.5 rounded-lg font-medium transition-colors shadow-sm"
        >
            <FileSpreadsheet size={18} className="text-green-600" />
            Download MoM Template
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
              activeTab === 'upload' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Upload size={18} />
            Upload File
          </button>
          <button
            onClick={() => setActiveTab('paste')}
            className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
              activeTab === 'paste' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Clipboard size={18} />
            Paste Text
          </button>
          <button
            onClick={() => setActiveTab('video')}
            className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
              activeTab === 'video' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Video size={18} />
            Upload Video
          </button>
        </div>

        <div className="p-8">
          {activeTab === 'upload' && (
            <>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-blue-500 transition-colors bg-gray-50">
                <input 
                  type="file" 
                  id="file-upload" 
                  className="hidden" 
                  accept=".csv,.txt,.md,.json"
                  onChange={handleFileChange}
                />
                <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center gap-4">
                  <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
                    {file ? <FileType size={32} /> : <Upload size={32} />}
                  </div>
                  <div>
                    {file ? (
                      <p className="text-lg font-medium text-gray-900">{file.name}</p>
                    ) : (
                      <>
                        <p className="text-lg font-medium text-gray-900">Click to upload document</p>
                        <p className="text-sm text-gray-500">Supported: CSV, TXT, MD</p>
                      </>
                    )}
                  </div>
                </label>
              </div>
              <div className="mt-6 flex justify-end">
                <button 
                  onClick={handleProcessFile}
                  disabled={!file || isProcessing}
                  className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium text-white transition-all
                    ${!file || isProcessing ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200'}
                  `}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="animate-spin" size={20} />
                      Processing...
                    </>
                  ) : (
                    <>
                      <span>Process File</span>
                      <Check size={20} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {activeTab === 'paste' && (
            <>
              <div className="relative">
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste your raw meeting notes here..."
                  className="w-full h-64 p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-mono bg-gray-50"
                />
              </div>
              <div className="mt-6 flex justify-end">
                <button 
                  onClick={handleProcessText}
                  disabled={!rawText.trim() || isProcessing}
                  className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium text-white transition-all
                    ${!rawText.trim() || isProcessing ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200'}
                  `}
                >
                  {isProcessing ? (
                    <><Loader2 className="animate-spin" size={20} /> Analyzing Text...</>
                  ) : (
                    <><Check size={20} /> Analyze Text</>
                  )}
                </button>
              </div>
            </>
          )}

          {activeTab === 'video' && (
            <>
              <div className="space-y-6">
                <div 
                  className={`border-2 border-dashed rounded-lg p-10 text-center transition-colors 
                    ${videoFile ? 'border-blue-300 bg-blue-50' : 'border-gray-300 bg-gray-50 hover:border-blue-500'}`}
                >
                  <input 
                    type="file" 
                    ref={videoInputRef}
                    className="hidden" 
                    accept="video/mp4,video/webm,video/ogg"
                    onChange={handleVideoChange}
                  />
                  
                  {videoPreview ? (
                    <div className="space-y-4">
                        <video 
                          src={videoPreview} 
                          controls 
                          className="max-h-64 mx-auto rounded-lg shadow-md border border-white"
                        />
                        <div className="flex items-center justify-center gap-4">
                           <p className="text-sm font-medium text-gray-700">{videoFile?.name}</p>
                           <button 
                             onClick={() => { setVideoFile(null); setVideoPreview(null); }}
                             className="text-xs text-red-600 hover:underline font-medium"
                           >
                             Remove
                           </button>
                        </div>
                    </div>
                  ) : (
                    <button 
                      onClick={() => videoInputRef.current?.click()}
                      className="flex flex-col items-center gap-4 w-full cursor-pointer"
                    >
                      <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
                        <Video size={32} />
                      </div>
                      <div>
                        <p className="text-lg font-medium text-gray-900">Upload Meeting Recording</p>
                        <p className="text-sm text-gray-500">MP4, WebM preferred</p>
                      </div>
                    </button>
                  )}
                </div>

                <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg flex gap-3 items-start">
                   <Play size={18} className="text-amber-600 mt-0.5" />
                   <p className="text-xs text-amber-800 leading-relaxed">
                     <strong>Multimodal AI Processing:</strong> The AI will listen to the audio and watch the visual cues (shared screens, speaker faces) to extract participants and key discussion points automatically.
                   </p>
                </div>

                <div className="flex justify-end">
                  <button 
                    onClick={processVideo}
                    disabled={!videoFile || isProcessing}
                    className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium text-white transition-all
                      ${!videoFile || isProcessing ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200'}
                    `}
                  >
                    {isProcessing ? (
                      <><Loader2 className="animate-spin" size={20} /> Analysing Video...</>
                    ) : (
                      <><Video size={20} /> Process Meeting Video</>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {parsedData && (
        <div className="bg-white rounded-xl shadow-lg border border-blue-100 overflow-hidden animate-fade-in-up">
          <div className="bg-blue-50 px-6 py-4 border-b border-blue-100 flex justify-between items-center">
            <h2 className="text-lg font-bold text-blue-900">Preview Parsed Data</h2>
            <button onClick={() => setParsedData(null)} className="text-blue-400 hover:text-blue-600">
                <X size={20} />
            </button>
          </div>
          
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
                <div>
                    <label className="text-xs font-bold text-gray-400 uppercase">Meeting Title</label>
                    <p className="text-lg font-medium text-gray-900">{parsedData.title}</p>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-400 uppercase">Date</label>
                    <p className="text-gray-700">{parsedData.date}</p>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-400 uppercase">Organizer</label>
                    <p className="text-gray-700">{parsedData.organizer}</p>
                </div>
                 <div>
                    <label className="text-xs font-bold text-gray-400 uppercase">Attendees</label>
                    <div className="flex flex-wrap gap-2 mt-1">
                        {parsedData.attendees?.map((att, i) => (
                            <span key={i} className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600">{att}</span>
                        ))}
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                 <div>
                    <label className="text-xs font-bold text-gray-400 uppercase">Agenda</label>
                    <p className="text-gray-700 bg-gray-50 p-3 rounded text-sm italic border">{parsedData.agenda}</p>
                </div>
                 <div>
                    <label className="text-xs font-bold text-gray-400 uppercase">Discussion Points</label>
                    <ul className="list-disc list-inside text-sm text-gray-700 space-y-1 mt-1 max-h-48 overflow-y-auto">
                        {parsedData.discussionPoints?.map((p, i) => (
                            <li key={i}>{p}</li>
                        ))}
                    </ul>
                </div>
            </div>
          </div>

          <div className="px-6 pb-6">
            <h3 className="font-semibold text-gray-800 mb-3">Extracted Action Items & Context</h3>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 border">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Task</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase w-1/3">Context (Discussion)</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Owner</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Due</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                        {parsedData.actionItems?.map((item, idx) => (
                            <tr key={idx}>
                                <td className="px-4 py-2 text-sm text-gray-900 font-medium">{item.description}</td>
                                <td className="px-4 py-2 text-xs text-gray-500 italic">{item.relatedDiscussionPoint || "No specific context"}</td>
                                <td className="px-4 py-2 text-sm text-gray-500">{item.owner}</td>
                                <td className="px-4 py-2 text-sm text-gray-500">{item.dueDate}</td>
                                <td className="px-4 py-2 text-sm">
                                    <span className={`px-2 py-0.5 rounded text-xs font-medium 
                                      ${item.status === ActionStatus.COMPLETED ? 'bg-green-100 text-green-800' : 
                                        item.status === ActionStatus.OVERDUE ? 'bg-red-100 text-red-800' : 
                                        'bg-blue-100 text-blue-800'}`}>
                                      {item.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
          </div>

          <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex justify-end">
             <button 
                onClick={handleSave}
                className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
             >
                <Save size={18} />
                Confirm & Save to Repository
             </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadMoM;
