import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder,
  TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, PermissionFlagsBits as P } from 'discord.js';
import { STATUSES } from './store.mjs';

export const color = 0x27d6d2;
export const row = (...components) => new ActionRowBuilder().addComponents(...components);
export const button = (id,label,style=ButtonStyle.Primary) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
export const safe = text => text.replace(/@/g,'＠');
export function welcomePayload(member, cfg, helpChannel) {
  return {content:`Welcome aboard, <@${member.id}>! 🐳`,allowedMentions:{users:[member.id],parse:[],roles:[]},
    embeds:[new EmbedBuilder().setColor(color).setTitle('Your next adventure starts here').setThumbnail(member.user.displayAvatarURL()).setDescription(
      `Glad to have you in the **miwale harbor**!\n\n📜 Start with <#${cfg.rules}>.\n💬 Introduce yourself in <#${cfg.chat}>.\n💡 Share your ideas in <#${cfg.ideas}>.\n${cfg.jamChat?`🕹️ Weekly game jams: <#${cfg.jamChat}>.\n`:''}🎫 Need help? Visit <#${helpChannel}>.\n\n**English only** in public text and voice channels. Have fun, be kind and enjoy the games!`)],
    components:[row(new ButtonBuilder().setLabel('Play miwale games').setStyle(ButtonStyle.Link).setURL('https://miwale.com'))]};
}
export function isStaff(member, ownerId, modRoleId) {
  return member.id === ownerId || member.roles.cache.has(modRoleId);
}
export function ticketOverwrites(guildId, botId, modId, ownerId) {
  const readWrite = [P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles,P.EmbedLinks];
  const entries = [
    {id:guildId,deny:[P.ViewChannel]},
    {id:botId,allow:readWrite},
    {id:modId,allow:readWrite}
  ];
  if(ownerId) entries.push({id:ownerId,allow:readWrite,deny:[P.CreatePublicThreads]});
  return entries;
}
export function modal(kind) {
  const suggestion = kind==='suggestion';
  return new ModalBuilder().setCustomId(`${kind}:submit`).setTitle(suggestion?'Suggest an improvement':'Contact the harbor crew').addComponents(
    row(new TextInputBuilder().setCustomId('title').setLabel(suggestion?'Give your idea a short title':'What do you need help with?').setStyle(TextInputStyle.Short).setMinLength(3).setMaxLength(100).setRequired(true)),
    row(new TextInputBuilder().setCustomId('detail').setLabel(suggestion?'Describe the idea and why it would help':'Describe the issue (no passwords or secrets)').setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(2000).setRequired(true))
  );
}
export function panel(kind) {
  return kind==='ideas' ? {
    embeds:[new EmbedBuilder().setColor(color).setTitle('💡 Shape the future of miwale').setDescription('Have an idea for a game or the community? Submit it below, then vote on suggestions you like.\n\nUse English and keep it constructive. One idea per suggestion. Staff can update its status; votes do not guarantee implementation.')],
    components:[row(button('suggestion:new','Submit a suggestion'))]
  } : {
    embeds:[new EmbedBuilder().setColor(color).setTitle('🎫 Need a hand?').setDescription('Open a private ticket to contact miwale and the Harbor Mods. Please use English.\n\nOnly you, authorized staff and the bot can access your ticket (server administrators can always access channels). Never share passwords or tokens. One open ticket per person. Closed tickets stay private for staff follow-up.')],
    components:[row(button('ticket:new','Open a private ticket'))]
  };
}
export function suggestionPost(s, counts) {
  const colours={'Open':color,'Planned':0x5865f2,'In Progress':0xfee75c,'Released':0x57f287,'Declined':0xed4245};
  return {
    embeds:[new EmbedBuilder().setColor(colours[s.status]).setTitle(`💡 #${s.id} · ${safe(s.title)}`).setDescription(safe(s.detail)).addFields(
      {name:'Submitted by',value:`<@${s.author}>`,inline:true}, {name:'Status',value:s.status,inline:true},
      {name:'Votes',value:`👍 ${counts.yes}   ·   👎 ${counts.no}`,inline:true}
    ).setFooter({text:'One vote per member. Change or remove your vote at any time.'}).setTimestamp(s.created)],
    components:[row(button(`vote:${s.id}:1`,'👍 Support',ButtonStyle.Success),button(`vote:${s.id}:-1`,'👎 Oppose',ButtonStyle.Secondary),button(`vote:${s.id}:0`,'Remove my vote',ButtonStyle.Secondary)),
      row(new StringSelectMenuBuilder().setCustomId(`status:${s.id}`).setPlaceholder('Staff: update suggestion status').addOptions(STATUSES.map(label=>({label,value:label,default:label===s.status}))))]
  };
}
export function ticketPost(t) {
  return {content:`<@${t.owner}>`,allowedMentions:{users:[t.owner],roles:[],parse:[]},
    embeds:[new EmbedBuilder().setColor(color).setTitle(`🎫 Ticket #${t.id} · ${safe(t.subject)}`).setDescription(safe(t.detail)).setFooter({text:'Please use English. Close this ticket when your issue is resolved. The conversation remains private.'})],
    components:[row(button(`ticket:close:${t.id}`,'Close ticket',ButtonStyle.Danger))]};
}

export const MEDALS = {1:'🥇',2:'🥈',3:'🥉'};
export function jamPanel(cfg) {
  const buttons=[button('jam:join',"🕹️ I'm a jammer",ButtonStyle.Success),button('jam:leave','Remove jammer role',ButtonStyle.Secondary)];
  if(cfg.jamUrl) buttons.push(new ButtonBuilder().setLabel('Jam page on itch.io').setStyle(ButtonStyle.Link).setURL(cfg.jamUrl));
  return {embeds:[new EmbedBuilder().setColor(0xff8c42).setTitle('🕹️ Weekly miwale Game Jams').setDescription(
    `Every week a new theme, a new deadline and a lot of fresh games.

📢 Jam updates, themes and results land here.
💬 Chat, find teammates and share progress in ${cfg.jamChat?`<#${cfg.jamChat}>`:'the jam chat'}.
🏆 Places 1–3 of every jam receive the **Jam Champion** role.

Joined from itch.io? Grab the **Jammer** role below so you never miss a jam.`)],
    components:[row(...buttons)]};
}
export function championPost(c, count) {
  const place={1:'1st',2:'2nd',3:'3rd'}[c.place];
  const embed=new EmbedBuilder().setColor(0xf1c40f).setTitle(`${MEDALS[c.place]} ${place} place · ${safe(c.jam)}`)
    .setDescription(`Congratulations <@${c.user}>! You are now a **Jam Champion** 🏆${count>1?`
That makes **${count}** podium finishes!`:''}`).setTimestamp(c.created);
  const payload={content:`<@${c.user}>`,allowedMentions:{users:[c.user],parse:[],roles:[]},embeds:[embed]};
  if(c.game) payload.components=[row(new ButtonBuilder().setLabel('Play the game').setStyle(ButtonStyle.Link).setURL(c.game))];
  return payload;
}
