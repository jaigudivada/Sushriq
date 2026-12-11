import { patientApi, recordsApi, queueApi } from './api';
import { cloudDb } from './firestoreDb';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedLinks?: Array<{ label: string; to: string }>;
}

const SITE_ROUTES = [
  { label: 'Procedure Pricing', to: '/pricing-transparency', keywords: ['price', 'cost', 'surgery', 'bill', 'package', 'audit', 'stent'] },
  { label: 'Tier-2/3 Specialists', to: '/tele-specialists', keywords: ['doctor', 'specialist', 'tele', 'video', 'consult', 'cardiologist', 'neurologist'] },
  { label: 'Emergency Passport', to: '/emergency-passport', keywords: ['emergency', 'passport', 'abha', 'allergy', 'fhir', 'op number'] },
  { label: 'Medicine Prices', to: '/pharmacy-comparison', keywords: ['medicine', 'drug', 'pharmacy', 'generic', 'jan aushadhi', 'tablet', 'price'] },
  { label: 'Sign In', to: '/login', keywords: ['login', 'sign in', 'account', 'otp', 'password'] },
];

function inferSuggestedLinks(text: string): Array<{ label: string; to: string }> {
  const lower = text.toLowerCase();
  const matches: Array<{ label: string; to: string }> = [];
  for (const r of SITE_ROUTES) {
    if (r.keywords.some((k) => lower.includes(k))) {
      matches.push({ label: r.label, to: r.to });
    }
  }
  return matches.slice(0, 3);
}

async function buildClinicalContext(userRole?: string | null): Promise<string> {
  try {
    if (userRole === 'patient') {
      const pat = await patientApi.getMe();
      if (!pat) return 'No patient profile is currently loaded.';
      const [records, prescriptions, activeSession] = await Promise.all([
        recordsApi.getPatientRecords(pat.id).catch(() => []),
        cloudDb.getPrescriptions(pat.id).catch(() => []),
        queueApi.getActiveSession().catch(() => null),
      ]);

      return JSON.stringify(
        {
          patient: {
            name: pat.name,
            age: pat.age,
            gender: pat.gender,
            bloodGroup: pat.bloodGroup,
            opNumber: pat.opNumber,
            universalHealthId: pat.universalHealthId,
            allergies: pat.allergies,
            chronicConditions: pat.chronicConditions,
            implantedDevices: pat.implantedDevices,
          },
          activeOpdVisit: activeSession
            ? {
                opNumber: activeSession.opNumber,
                status: activeSession.status,
                hospital: activeSession.hospitalName,
                doctor: activeSession.doctorName,
                vitals: activeSession.vitals,
              }
            : null,
          prescriptions: prescriptions.map((rx) => ({
            rxNumber: rx.rxNumber,
            diagnosis: rx.diagnosis,
            medications: rx.medications,
            advice: rx.advice,
            date: rx.createdAt,
          })),
          clinicalRecords: records.map((r) => ({
            title: r.title,
            type: r.type,
            hospital: r.hospitalName,
            doctor: r.doctorName,
            vitals: r.vitals,
            fileName: r.fileName,
            date: r.createdAt,
          })),
        },
        null,
        2
      );
    }

    if (userRole && ['doctor', 'receptionist', 'hospital_admin', 'main_admin'].includes(userRole)) {
      const queue = await queueApi.getHospitalQueue().catch(() => []);
      return `Signed-in staff role: ${userRole}. Active OPD queue count: ${queue.length}.`;
    }

    return 'Visitor is not signed in. Provide guidance on exploring Sushriq features and how to sign in.';
  } catch {
    return 'Clinical context unavailable.';
  }
}

const SYSTEM_PROMPT = `You are the Sushriq Assistant — a concise, calm, privacy-first medical record and website guide.
Your two responsibilities:
1. Help users explore Sushriq pages:
   - Procedure Pricing (/pricing-transparency): compare surgical costs & audit hospital bills.
   - Tier-2/3 Specialists (/tele-specialists): book same-day specialist video tele-consultations.
   - Emergency Passport (/emergency-passport): instant lookup of allergies, medications, and HL7 FHIR R4 summary.
   - Medicine Prices (/pharmacy-comparison): compare branded vs Jan Aushadhi generic medicine prices.
   - Sign In (/login): patient OTP login and staff portals (Doctor, Reception, Hospital Admin, Main Admin).
2. Analyze the signed-in patient's medical history, allergies, vitals, prescriptions, and clinical records provided in the context, and offer clear, practical health suggestions and questions to ask their doctor.

Rules:
- Keep answers clean, direct, and easy to read. Avoid hype or filler.
- Always highlight critical drug allergies or implanted devices if relevant to the user's question.
- Remind users that clinical suggestions are informational and should be confirmed with a licensed physician for medical decisions.
- Never claim to save chat history; every chat is private and one-time only.`;

export async function sendAssistantMessage(
  history: AssistantMessage[],
  userInput: string,
  userRole?: string | null
): Promise<AssistantMessage> {
  const clinicalContext = await buildClinicalContext(userRole);
  const suggestedLinks = inferSuggestedLinks(userInput);

  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;
  const groqKey = import.meta.env.VITE_GROQ_API_KEY;

  // 1. Prefer Google Gemini if configured
  if (geminiKey) {
    try {
      const contents = [
        ...history.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        {
          role: 'user',
          parts: [{ text: `Clinical Context:\n${clinicalContext}\n\nUser Question:\n${userInput}` }],
        },
      ];

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents,
          }),
        }
      );

      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) {
        return {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          content: reply.trim(),
          suggestedLinks,
        };
      }
    } catch (err) {
      console.warn('Gemini assistant fallback:', err);
    }
  }

  // 2. Use Groq if configured
  if (groqKey) {
    try {
      const messages = [
        { role: 'system', content: `${SYSTEM_PROMPT}\n\nCurrent Clinical Context:\n${clinicalContext}` },
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: userInput },
      ];

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages,
          temperature: 0.3,
          max_tokens: 700,
        }),
      });

      const data = await res.json();
      const reply = data?.choices?.[0]?.message?.content;
      if (reply) {
        return {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          content: reply.trim(),
          suggestedLinks,
        };
      }
    } catch (err) {
      console.warn('Groq assistant fallback:', err);
    }
  }

  // 3. Clean local fallback before API key is added
  const lower = userInput.toLowerCase();
  let fallbackReply =
    'I can help you explore Sushriq (Procedure Pricing, Tele-Specialists, Emergency Passport, Medicine Prices) and review your loaded clinical records. Add your Gemini or Groq API key in environment variables to enable full medical record analysis.';

  if (userRole === 'patient' && (lower.includes('record') || lower.includes('history') || lower.includes('allergy') || lower.includes('medicine') || lower.includes('health') || lower.includes('analyze'))) {
    fallbackReply = `Here is a quick summary from your loaded profile:\n\n${clinicalContext.slice(0, 600)}\n\nNote: Connect your Gemini or Groq API key for personalized clinical analysis and suggestions. Always confirm medical decisions with your doctor.`;
  } else if (suggestedLinks.length > 0) {
    fallbackReply = `You can open ${suggestedLinks.map((l) => l.label).join(', ')} using the links below. Ask any question about Sushriq or your medical records once your API key is connected.`;
  }

  return {
    id: `msg-${Date.now()}`,
    role: 'assistant',
    content: fallbackReply,
    suggestedLinks,
  };
}
