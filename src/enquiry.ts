/* Where enquiries go. Set VITE_ENQUIRY_ENDPOINT to any URL that accepts a JSON POST and the form is live.
   Field names match the documents the current site saves in its Firebase "teabench" collection. */
export interface Lead { name: string; phone: string; email: string; region: string; location: string; format: string; message: string }
const ENDPOINT = import.meta.env.VITE_ENQUIRY_ENDPOINT as string | undefined;
export type Result = 'sent' | 'preview' | 'not-connected' | 'failed';

export async function sendLead(l: Lead): Promise<Result> {
  const d = new Date();
  const body = { actlead: 'Teabenchfranchise.in', leadfrom: l.name, email: l.email, number: l.phone, region: l.region, location: l.location, outlet: l.format, message: l.message, date: `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`, actdate: d.getTime() };
  if (!ENDPOINT) { if (import.meta.env.DEV) { console.info('[enquiry] no endpoint yet, would send', body); return 'preview'; } return 'not-connected'; }
  try { const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.ok ? 'sent' : 'failed'; } catch { return 'failed'; }
}
export const mailto = (l: Lead) => `mailto:support@teabench.in?subject=${encodeURIComponent('Franchise enquiry from ' + l.name)}&body=${encodeURIComponent(`Name: ${l.name}\nPhone: ${l.phone}\nEmail: ${l.email}\nRegion: ${l.region}\nLocation: ${l.location}\nOutlet: ${l.format || 'Not sure yet'}\n\n${l.message}`)}`;
