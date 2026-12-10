const recipient = 'info@permitengineeringgroup.com';
const sender = 'Permit Engineering Group <info@permitengineeringgroup.com>';

export type ConsultationRequest = {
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
    throw new Error(`Resend request failed (${response.status})`);
  }
}
