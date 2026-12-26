import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

// Local baseline abusive/profanity patterns caught immediately before any provider call.
const BLOCKED_PATTERNS = [
  /\b(idiot|moron|stupid|dumbass|bastard|asshole|bitch|fuck|fucking|shit|slut|whore|retard)\b/i,
  /\b(kill yourself|kys|die you|hate you all|scam link|free bitcoin)\b/i,
];

function checkLocalRules(text) {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return { allowed: false, reason: 'Message contains abusive or prohibited language.' };
    }
  }
  return { allowed: true, reason: null };
}

async function checkProviderModeration(text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${env.aiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        temperature: 0,
        max_tokens: 40,
        messages: [
          {
            role: 'system',
            content:
              'You are a strict sports chat moderator. Reply ONLY with JSON: {"allowed": true} or {"allowed": false, "reason": "short reason"}. Block harassment, hate speech, profanity, threats, or spam.',
          },
          { role: 'user', content: text },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Moderation provider returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content?.trim() || '';
    const parsed = JSON.parse(raw);
    return {
      allowed: Boolean(parsed.allowed),
      reason: parsed.reason || 'Message flagged by AI moderation.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Validates chat message via local rules and (when configured) AI moderation.
 * Never silently approves when AI moderation is mandatory and the provider fails.
 */
export async function moderateMessage(text) {
  const local = checkLocalRules(text);
  if (!local.allowed) {
    return local;
  }

  if (!env.aiApiKey) {
    if (env.aiModerationRequired) {
      logger.error('AI moderation required but AI_API_KEY is missing');
      throw ApiError.serviceUnavailable(
        'Chat moderation service is currently unavailable. Please try again shortly.'
      );
    }
    return { allowed: true, reason: null, mode: 'local' };
  }

  try {
    const result = await checkProviderModeration(text);
    return { ...result, mode: 'ai' };
  } catch (err) {
    logger.warn('AI moderation provider failed', { message: err.message });
    if (env.aiModerationRequired) {
      throw ApiError.serviceUnavailable(
        'Chat moderation service is currently unavailable. Message was not posted.'
      );
    }
    // Only fall back to local rules in non-mandatory dev/test mode.
    return { allowed: true, reason: null, mode: 'local-fallback' };
  }
}
