import { Chat } from '../models/Chat.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { publishMatchEvent } from '../websocket/eventPublisher.js';
import { moderateMessage } from './moderationService.js';

export async function postChatMessage({ matchId, user, text }) {
  const match = await Match.exists({ matchId });
  if (!match) {
    throw ApiError.notFound(`Match "${matchId}" not found.`);
  }

  const moderation = await moderateMessage(text);
  if (!moderation.allowed) {
    throw ApiError.unprocessable(
      moderation.reason || 'Message blocked by AI moderation.'
    );
  }

  // Persist ONLY accepted messages.
  const chatDoc = await Chat.create({
    userId: user.id,
    matchId,
    text,
  });

  const messagePayload = {
    id: String(chatDoc._id),
    matchId,
    userId: String(user.id),
    sender: user.name,
    role: user.role,
    text: chatDoc.text,
    createdAt: chatDoc.createdAt.toISOString(),
    timestamp: chatDoc.createdAt.toISOString(),
  };

  publishMatchEvent(matchId, {
    type: 'chat',
    matchId,
    message: messagePayload,
  });

  return {
    message: messagePayload,
  };
}
