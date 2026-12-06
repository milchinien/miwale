import { MessageFlags } from 'discord.js';

// YouTube videos for the videos channel. Each one is posted once, silently (no ping, no push notification).
export const VIDEOS = [
  { id: '9Q0i25CSiyE', title: 'I Let AI BUILD My GAME… 🤖😀🤝 | Devlog #1' },
];

export function videoPost(v) {
  return {
    content: `🎬 **${v.title}**\nhttps://www.youtube.com/watch?v=${v.id}`,
    flags: MessageFlags.SuppressNotifications,
    allowedMentions: { parse: [] },
  };
}
