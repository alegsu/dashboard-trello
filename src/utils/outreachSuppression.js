import { createHash } from 'node:crypto';

export function outreachSuppressionKey(workspace, email) {
  const normalize = (value) => String(value).trim().toLowerCase();
  const identity = JSON.stringify([normalize(workspace), normalize(email)]);
  const digest = createHash('sha256').update(identity).digest('hex');
  return `LWA_OUTREACH_SUPPRESSION:${digest}`;
}
