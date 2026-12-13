import { MessageFlags } from 'discord.js';

// YouTube videos for the videos channel. Each one is posted once, silently (no ping, no push notification).
export const VIDEOS = [
  { id: '9Q0i25CSiyE', title: 'I Let AI BUILD My GAME… 🤖😀🤝 | Devlog #1' },
  { id: 'qGagk60jQ5o', title: 'I Turned a Pile of Popcorn Into a Movie Palace' },
];

export function videoPost(v) {
  return {
    content: `🎬 **${v.title}**\nhttps://www.youtube.com/watch?v=${v.id}`,
    flags: MessageFlags.SuppressNotifications,
    allowedMentions: { parse: [] },
  };
}
