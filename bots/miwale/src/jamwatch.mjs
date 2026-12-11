import { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } from 'discord.js';

const H = 3_600_000;
const COPY = {
  start: j => ({ color: 0x2ecc71, title: `🚀 ${j.name} has started!`, text: `The jam is on. ${j.thema ? `Theme: **${j.thema}**.` : 'The theme is shown on the jam page.'} Deadline <t:${ts(j.abgabe)}:F> (<t:${ts(j.abgabe)}:R>).` }),
  reminder: j => ({ color: 0xf39c12, title: `⏰ 24 hours left · ${j.name}`, text: `Submissions close <t:${ts(j.abgabe)}:R>. Upload your game on itch.io before the deadline!` }),
  end: j => ({ color: 0xe74c3c, title: `🏁 ${j.name} is over`, text: `Thanks to everyone who took part! Results and ratings follow on itch.io.` }),
};
const ts = iso => Math.floor(new Date(iso).getTime() / 1000);

// Which announcements are due right now? Old jams outside their window stay silent.
export function dueEvents(jams, now, wasSent) {
  const out = [];
  for (const j of jams || []) {
    const start = Date.parse(j.start), end = Date.parse(j.abgabe);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    const plan = [
      ['start', now >= start && now < start + 36 * H],
      ['reminder', now >= end - 24 * H && now < end],
      ['end', now >= end && now < end + 36 * H],
    ];
    for (const [type, due] of plan) {
      const key = `jamwatch:${j.id}:${type}`;
      if (due && !wasSent(key)) out.push({ key, type, jam: j });
    }
  }
  return out;
}

export function jamAnnouncement(type, jam, roleId) {
  const c = COPY[type](jam);
  const embed = new EmbedBuilder().setColor(c.color).setTitle(c.title).setDescription(c.text);
  if (jam.host) embed.setFooter({ text: `Hosted by ${jam.host}` });
  const payload = { embeds: [embed] };
  if (roleId && type !== 'end') { payload.content = `<@&${roleId}>`; payload.allowedMentions = { roles: [roleId], parse: [] }; }
  else payload.allowedMentions = { parse: [] };
  if (/^https:\/\//.test(jam.itch || '')) payload.components = [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Jam page on itch.io').setStyle(ButtonStyle.Link).setURL(jam.itch))];
  return payload;
}

// The weekly miwale jam: starts every Friday 18:00 and ends every Sunday 18:00 (Europe/Berlin).
// Jam #2 started 2026-11-20; the number counts up weekly. itch.io slug: miwale-weekly-ai-game-jam-<n>.
const ANCHOR = { n: 2, y: 2026, m: 11, d: 20 };
// Single jams that run longer than the weekend. Deadline in Berlin time: [year, month, day, hour].
const LONGER = {
  4: [2026, 12, 9, 18],  // #4: 5 days, Fri 2026-12-04 to Wed 2026-12-09
  5: [2026, 12, 16, 18], // #5: 5 days, Fri 2026-12-11 to Wed 2026-12-16
};
function berlinOffset(utcMs) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(utcMs).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(utcMs / 60_000) * 60_000;
}
export function berlinToUtc(y, m, d, h) {
  const guess = Date.UTC(y, m - 1, d, h);
  let utc = guess - berlinOffset(guess);
  utc = guess - berlinOffset(utc);
  return utc;
}
export function weeklyJams(now) {
  const base = Date.UTC(ANCHOR.y, ANCHOR.m - 1, ANCHOR.d);
  const week = Math.floor((now - base) / (7 * 24 * H));
  const out = [];
  for (let k = week - 1; k <= week + 1; k++) {
    const fri = new Date(base + k * 7 * 24 * H), sun = new Date(base + (k * 7 + 2) * 24 * H);
    const n = ANCHOR.n + k;
    if (n < ANCHOR.n) continue;
    out.push({
      id: `weekly-${n}`, name: `miwale Weekly AI Game Jam #${n}`, host: 'miwale Games',
      itch: `https://itch.io/jam/miwale-weekly-ai-game-jam-${n}`,
      start: new Date(berlinToUtc(fri.getUTCFullYear(), fri.getUTCMonth() + 1, fri.getUTCDate(), 18)).toISOString(),
      abgabe: new Date(LONGER[n] ? berlinToUtc(...LONGER[n]) : berlinToUtc(sun.getUTCFullYear(), sun.getUTCMonth() + 1, sun.getUTCDate(), 18)).toISOString(),
    });
  }
  return out;
}

// Only announce a jam whose itch.io page really exists (it is created by hand).
export async function pageExists(url) {
  try { return (await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15_000) })).ok; }
  catch { return false; }
}
