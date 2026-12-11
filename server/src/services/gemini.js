import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.js';

const ai = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function extractErrorDetails(err) {
  const status = err?.status || err?.statusCode || err?.error?.code || 0;
  const msg = String(err?.message || err?.error?.message || '');
  return { status: Number(status) || 0, msg };
}

function isNotFoundError(err) {
  const { status, msg } = extractErrorDetails(err);
  return status === 404 || msg.includes('NOT_FOUND') || msg.includes('"code":404');
}

function isTransientError(err) {
  const { status, msg } = extractErrorDetails(err);
  if (status === 503 || status === 429) return true;
  const upper = msg.toUpperCase();
  return (
    upper.includes('UNAVAILABLE') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('503') ||
    upper.includes('429') ||
    upper.includes('TIMEOUT') ||
    upper.includes('ETIMEDOUT') ||
    upper.includes('ECONNRESET') ||
    upper.includes('FETCH FAILED')
  );
}

async function generateWithFallback({ contents, config }) {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const models = env.GEMINI_FALLBACK_MODELS?.length
    ? env.GEMINI_FALLBACK_MODELS
    : [env.GEMINI_MODEL || 'gemini-3.5-flash-lite'];

  let lastError = null;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });
      console.log(`[gemini] Success using model: ${model}`);
      return { response, model_used: model };
    } catch (err) {
      lastError = err;
      const { status, msg } = extractErrorDetails(err);

      if (isNotFoundError(err)) {
        console.warn(`[gemini] Model ${model} returned 404/NOT_FOUND, skipping to next fallback.`);
        continue;
      }

      if (isTransientError(err)) {
        console.warn(
          `[gemini] Transient error on ${model} (status=${status || 'unknown'}): ${msg}. Waiting 600ms before trying next model...`
        );
        if (i < models.length - 1) {
          await sleep(600);
        }
        continue;
      }

      // Non-transient error (e.g. invalid API key 401/403 or malformed request)
      throw err;
    }
  }

  const finalErr = new Error(
    'AI service is temporarily busy across backup models. Please retry in a few seconds.'
  );
  finalErr.status = 503;
  finalErr.cause = lastError;
  throw finalErr;
}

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

  const { response, model_used } = await generateWithFallback({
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
  parsed.model_used = model_used;
  return parsed;
}

const duplicateCheckSchema = {
  type: Type.OBJECT,
  properties: {
    is_duplicate: {
      type: Type.BOOLEAN,
      description: 'True if the new complaint describes the exact same physical civic issue as one of the candidate clusters.',
    },
    matched_cluster_id: {
      type: Type.STRING,
      nullable: true,
      description: 'UUID of the matching candidate cluster, or null if not a duplicate.',
    },
    confidence: {
      type: Type.NUMBER,
      description: 'Confidence score between 0 and 1.',
    },
    reason: {
      type: Type.STRING,
      description: 'Short explanation of why it matches or does not match.',
    },
  },
  required: ['is_duplicate', 'matched_cluster_id', 'confidence', 'reason'],
};

export async function verifyDuplicateIssue({ newDescription, newSummary, candidateClusters }) {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!candidateClusters?.length) {
    return { is_duplicate: false, matched_cluster_id: null, confidence: 0, reason: 'No nearby candidates.' };
  }

  const candidateList = candidateClusters
    .map(
      (c) =>
        `- id: "${c.id}", ticket: "${c.ticket_code}", area: "${c.area_name}", distance_m: ${Math.round(
          c.distanceMeters
        )}, summary: "${c.ai_summary}"`
    )
    .join('\n');

  const prompt = [
    'You are deduplicating civic complaints for Davangere Municipal Corporation.',
    'Compare the NEW complaint against the NEARBY open complaints in the same category (within 100 meters).',
    'Return is_duplicate=true ONLY if they clearly refer to the exact same physical problem at the same spot.',
    '',
    `NEW COMPLAINT SUMMARY: ${newSummary}`,
    `NEW COMPLAINT DESCRIPTION: ${newDescription}`,
    '',
    'NEARBY CANDIDATE CLUSTERS:',
    candidateList,
  ].join('\n');

  const { response, model_used } = await generateWithFallback({
    contents: [{ text: prompt }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: duplicateCheckSchema,
      temperature: 0.1,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    return {
      is_duplicate: false,
      matched_cluster_id: null,
      confidence: 0,
      reason: 'Empty AI response.',
      model_used,
    };
  }
  const parsed = JSON.parse(rawText);
  parsed.model_used = model_used;
  return parsed;
}
