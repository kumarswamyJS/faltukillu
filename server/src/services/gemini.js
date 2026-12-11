import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.js';

const ai = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;

const complaintAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      enum: [
        'Roads / Pothole',
        'Sanitation / Garbage',
        'Water Supply / Leakage',
        'Electricity / Broken Streetlight',
        'Stormwater / Open Drain',
        'Other',
      ],
    },
    severity: {
      type: Type.STRING,
      enum: ['High', 'Medium', 'Low'],
    },
    severity_score: {
      type: Type.INTEGER,
      description: 'Integer severity rating from 1 (minor) to 10 (critical hazard).',
    },
    department: {
      type: Type.STRING,
      enum: [
        'Public Works / Roads',
        'Sanitation',
        'Water Supply',
        'Electrical',
        'Stormwater & Drainage',
      ],
    },
    location_sensitivity: {
      type: Type.STRING,
      description: 'Area context such as Near School/Hospital, Main Road, or Residential.',
    },
    ai_summary: {
      type: Type.STRING,
      description: 'Concise 1-sentence summary of the civic issue.',
    },
    is_valid_civic_issue: {
      type: Type.BOOLEAN,
      description: 'True if the photo and text represent a genuine municipal/civic infrastructure or sanitation issue; false for selfies, memes, blank images, or unrelated content.',
    },
    rejection_reason: {
      type: Type.STRING,
      description: 'If is_valid_civic_issue is false, explain briefly why.',
    },
  },
  required: [
    'category',
    'severity',
    'severity_score',
    'department',
    'location_sensitivity',
    'ai_summary',
    'is_valid_civic_issue',
  ],
};

export async function analyzeComplaint({ description, imageBuffer, mimeType, areaName }) {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const prompt = [
    'You are the AI Civic Complaint Classifier for Davangere Municipal Corporation.',
    'Analyze the attached photo and citizen description carefully.',
    'Determine if this is a valid civic/municipal issue (roads, potholes, garbage, water leakage, broken streetlight, open drain, etc.).',
    'If it is not a valid civic issue (e.g. selfie, indoor personal photo, meme, unrelated object, spam), set is_valid_civic_issue to false and provide a polite rejection_reason.',
    `Reported Area: ${areaName || 'Davangere'}`,
    `Citizen Description: ${description}`,
  ].join('\n');

  const contents = [
    { text: prompt },
    {
      inlineData: {
        data: imageBuffer.toString('base64'),
        mimeType: mimeType || 'image/jpeg',
      },
    },
  ];

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents,
    config: {
      responseMimeType: 'application/json',
      responseSchema: complaintAnalysisSchema,
      temperature: 0.2,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Empty response received from Gemini API.');
  }

  const parsed = JSON.parse(rawText);
  parsed.severity_score = Math.max(1, Math.min(10, Number(parsed.severity_score) || 5));
  return parsed;
}
