const recipient = 'info@permitengineeringgroup.com';
const sender = 'Permit Engineering Group <info@permitengineeringgroup.com>';

type ConsultationRequest = {
  name: string;
  email: string;
  phone: string;
  service: string;
  date: string;
  description: string;
};

function field(value: unknown, max: number, keepLines = false) {
  const text = String(value ?? '');
  const normalized = keepLines ? text.replace(/\r\n/g, '\n') : text.replace(/[\r\n]+/g, ' ');
  return normalized.trim().slice(0, max);
}

export function readConsultation(input: unknown): ConsultationRequest | string {
  if (!input || typeof input !== 'object') return 'Please complete every field.';
  const data = input as Record<string, unknown>;
  const request = {
    name: field(data.name, 120),
    email: field(data.email, 254),
    phone: field(data.phone, 40),
    service: field(data.service, 160),
    date: field(data.date, 10),
    description: field(data.description, 2500, true),
  };

  if (!request.name || !request.email || !request.phone || !request.service || !request.date) {
    return 'Please complete every field.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.email)) return 'Enter a valid email address.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date)) return 'Choose a preferred date.';
  if (request.description.length < 10) return 'Add a short project description.';

  const chosen = new Date(`${request.date}T00:00:00Z`);
  const now = new Date();
  const earliest = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  if (Number.isNaN(chosen.getTime()) || chosen < earliest) return 'Choose a current or future date.';

  return request;
}

export async function sendConsultation(request: ConsultationRequest, apiKey: string) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: sender,
      to: [recipient],
      reply_to: request.email,
      subject: `Consultation request — ${request.name}`,
      text: [
        `Name: ${request.name}`,
        `Email: ${request.email}`,
        `Phone: ${request.phone}`,
        `Service: ${request.service}`,
        `Preferred date: ${request.date}`,
        '',
        'Project description:',
        request.description,
        '',
        'This preferred date is a request only, not a confirmed booking.',
      ].join('\n'),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error('Resend error', response.status, detail);
    throw new Error(`Resend request failed (${response.status})`);
  }
}

async function resultFor(input: unknown) {
  const request = readConsultation(input);
  if (typeof request === 'string') return { status: 400, body: { error: request } };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { status: 500, body: { error: 'Email is not configured.' } };

  try {
    await sendConsultation(request, apiKey);
    return { status: 200, body: { ok: true } };
  } catch (error) {
    console.error(error);
    return {
      status: 502,
      body: { error: 'The request could not be sent. Please try again or email info@permitengineeringgroup.com.' },
    };
  }
}

type NodeResponse = {
  status: (code: number) => { json: (body: unknown) => void };
  setHeader: (name: string, value: string) => void;
};

export async function POST(request: Request) {
  let input: unknown = {};
  try {
    input = await request.json();
  } catch {
    input = {};
  }
  const result = await resultFor(input);
  return Response.json(result.body, { status: result.status });
}

export default async function handler(
  req: Request | { method?: string; body?: unknown },
  res?: NodeResponse,
) {
  if (!res || typeof res.status !== 'function') {
    const request = req instanceof Request
      ? req
      : new Request('https://permitengineeringgroup.com/api/consultation', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(req.body ?? {}),
        });
    return POST(request);
  }

  if (req instanceof Request || req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const result = await resultFor(req.body);
  return res.status(result.status).json(result.body);
}
