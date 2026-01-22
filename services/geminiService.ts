
import { GoogleGenAI, Type } from "@google/genai";
import { GeminiParsedResponse } from "../types";

// Temporary hardcoded API key for debugging
const apiKey = import.meta.env.VITE_API_KEY || "AIzaSyBsdGxsM5OzeDgtEXYJq9F8_giswDoG68U";

console.log('🔑 Gemini API Key check:', apiKey ? 'Found' : 'Missing');
console.log('🔑 API Key (first 10 chars):', apiKey ? apiKey.substring(0, 10) + '...' : 'NONE');
console.log('🔑 import.meta.env:', import.meta.env);

const ai = new GoogleGenAI({ apiKey });

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    date: { type: Type.STRING },
    organizer: { type: Type.STRING },
    attendees: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING } 
    },
    agenda: { type: Type.STRING },
    discussionPoints: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING } 
    },
    actionItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          owner: { type: Type.STRING },
          ownerEmail: { type: Type.STRING, description: "The email of the owner if found in the text, otherwise empty string." },
          dueDate: { type: Type.STRING },
          status: { type: Type.STRING },
          relatedDiscussionPoint: { type: Type.STRING }
        }
      }
    }
  }
};

const SYSTEM_INSTRUCTIONS = `
    You are an expert administrative assistant. 
    Analyze the provided content (text or video) to generate a Minutes of Meeting (MoM) report.
    
    1. **Infer Metadata**: 
       - Title: A professional title for the meeting.
       - Date: The date mentioned or today's date in ISO format.
       - Organizer/Attendees: List of people speaking or mentioned.
    2. **Discussion Points**:
       - Summarize key discussions concisely (max 20 words per point).
    3. **Action Items**:
       - Extract specific tasks, their owners, and due dates.
       - Map each task back to the specific discussion point summary that generated it.
       - Try to identify the email address for each owner if it's available in the attendees list or conversation context.

    General Rules:
    - Status: Default to "OPEN".
    - Dates: ISO format (YYYY-MM-DD).
`;

export const parseMeetingFile = async (fileContent: string): Promise<GeminiParsedResponse> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `${SYSTEM_INSTRUCTIONS}\n\nAnalyze the following text content:\n"""\n${fileContent}\n"""`,
      config: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    return JSON.parse(text) as GeminiParsedResponse;
  } catch (error) {
    console.error("Gemini File Parsing Error:", error);
    throw new Error("Failed to parse meeting notes.");
  }
};

export const parseMeetingVideo = async (base64Video: string, mimeType: string): Promise<GeminiParsedResponse> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          inlineData: {
            mimeType: mimeType,
            data: base64Video,
          },
        },
        {
          text: `${SYSTEM_INSTRUCTIONS}\n\nWatch and listen to this meeting video. Extract the structured MoM data.`,
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    return JSON.parse(text) as GeminiParsedResponse;
  } catch (error) {
    console.error("Gemini Video Parsing Error:", error);
    throw new Error("Failed to analyze meeting video.");
  }
};
