import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Client, Events, GatewayIntentBits, ChannelType, PermissionFlagsBits as P,
  SlashCommandBuilder, MessageFlags, EmbedBuilder } from 'discord.js';
import { Store, Locks } from './store.mjs';
import { VIDEOS, videoPost } from './videos.mjs';
import { dueEvents, jamAnnouncement, weeklyJams, pageExists } from './jamwatch.mjs';
import { color, isStaff, ticketOverwrites, modal, panel, suggestionPost, ticketPost, row, button, welcomePayload, jamPanel, championPost } from './ui.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const cfg={
  guild:process.env.DISCORD_GUILD_ID || '1564385292125868083',
  welcome:process.env.WELCOME_CHANNEL_ID || '1564396926152212580',
  ideas:process.env.IDEAS_CHANNEL_ID || '1564388555327938580',
  rules:process.env.RULES_CHANNEL_ID || '1564388339615015022',
  chat:process.env.CHAT_CHANNEL_ID || '1564385293061324892',
  mod:process.env.MOD_ROLE_ID,
  modName:process.env.MOD_ROLE_NAME || '🛟 Harbor Mod',
  crewName:process.env.CREW_ROLE_NAME || '🌊 Crew',
  jamUrl:process.env.JAM_URL || '',
  jamChat:null
};
const YT={category:'📺 YOUTUBE',channel:'🎬・videos'};
const JAM={category:'🕹️ GAME JAMS',news:'📢・jam-news',chat:'💬・jam-chat',jammer:'🕹️ Jammer',champion:'🏆 Jam Champion'};
if(!process.env.DISCORD_TOKEN) {
  console.error('Missing DISCORD_TOKEN. Copy .env.example to .env and enter the bot token locally. Never paste it in chat.');
  process.exit(1);
}
mkdirSync(resolve(root,'data'),{recursive:true});
const store=new Store(resolve(root,'data/bot.sqlite'));
const locks=new Locks();
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers],allowedMentions:{parse:[],repliedUser:false}});
let guild,modRole,timer,jamUses=null,tick=0;
const warned=new Set();
const warnOnce=(key,text)=>{ if(!warned.has(key)) { warned.add(key); console.error(text); } };
const quietError = (context,e) => console.error(`${context}: ${e.name || 'Error'}${e.code ? ` (${e.code})` : ''}${process.env.BOT_DEBUG ? '\n'+e.stack : ''}`);
const ephemeral = content => ({content,flags:MessageFlags.Ephemeral});
const textChannel = async id => {
  const c=await guild.channels.fetch(id);
  if(!c || c.type!==ChannelType.GuildText) throw new Error('Configured text channel is unavailable.');
  return c;
};
const staff=async interaction=>isStaff(await guild.members.fetch(interaction.user.id),guild.ownerId,modRole.id);

async function upsertPanel(channel, kind) {
  const key=`panel:${kind}`;
  const id=store.get(key);
  let old;
  if(id) {
    try { old=await channel.messages.fetch(id); }
    catch(e) { if(e.code!==10008) throw e; }
  }
  const payload=kind==='jam' ? jamPanel(cfg) : panel(kind);
  if(old?.author.id===client.user.id) await old.edit(payload);
  else { const sent=await channel.send(payload); store.set(key,sent.id); if(kind==='jam') await sent.pin().catch(()=>{}); }
}

async function setup(interaction) {
  if(interaction.user.id!==guild.ownerId) return interaction.reply(ephemeral('Only the server owner can run setup.'));
  await interaction.deferReply({flags:MessageFlags.Ephemeral});
  await interaction.editReply(await provisionGuild());
}

async function provisionGuild() {
  return locks.run('setup',async()=>{
    const bot=await guild.members.fetchMe();
    for(const permission of [P.ManageChannels,P.ManageRoles]) {
      if(!bot.permissions.has(permission)) throw new Error('The bot needs Manage Channels and Manage Roles to configure private channel permissions.');
    }
    await guild.channels.fetch();
    const welcome=await textChannel(cfg.welcome), ideas=await textChannel(cfg.ideas);
    // A bot cannot grant itself a permission denied by a channel overwrite.
    // The owner grants its welcome-channel exception during installation.
    for(const c of [welcome,ideas]) {
      if(!c.permissionsFor(bot).has([P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory])) {
        throw new Error(`Missing channel access in ${c.id}; the owner must allow the bot to view, send, embed links and read history.`);
      }
    }
    let category=guild.channels.cache.get(store.get('ticketsCategory'));
    if(!category) {
      category=await guild.channels.create({name:'🎫 PRIVATE TICKETS',type:ChannelType.GuildCategory,
        permissionOverwrites:ticketOverwrites(guild.id,bot.id,modRole.id),reason:'miwale bot: private support tickets'});
      store.set('ticketsCategory',category.id);
    }
    if(category.type!==ChannelType.GuildCategory) throw new Error('Ticket category is invalid.');
    let help=guild.channels.cache.get(store.get('helpChannel'));
    if(!help) {
      help=await guild.channels.create({name:'🎫・help-desk',type:ChannelType.GuildText,
        topic:'Need help? Open a private ticket with miwale and the Harbor Mods. English only. Never share passwords or tokens.',
        permissionOverwrites:[
          {id:guild.id,allow:[P.ViewChannel,P.ReadMessageHistory],deny:[P.SendMessages,P.CreatePublicThreads,P.SendMessagesInThreads]},
          {id:modRole.id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]},
          {id:bot.id,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory]}
        ]});
      store.set('helpChannel',help.id);
    }
    if(help.parentId!==welcome.parentId) await help.setParent(welcome.parentId,{lockPermissions:false});
    await upsertPanel(ideas,'ideas');
    await upsertPanel(help,'help');
    const jam=await provisionJam(bot);
    store.set('ready','yes');
    return `Ready! Suggestions: <#${ideas.id}> · Support: <#${help.id}> · Welcomes: <#${welcome.id}>.\nJams: <#${jam.news}> · <#${jam.chat}> · Jam invite for itch.io: https://discord.gg/${jam.invite}${jam.warning?`\n⚠️ ${jam.warning}`:''}\nUse /welcome-preview to check the welcome privately. Disable Discord's native join message after checking the bot to avoid duplicate welcomes.`;
  });
}

const storedRole=key=>guild.roles.cache.get(store.get(key));
const crewRole=()=>guild.roles.cache.find(r=>r.name===cfg.crewName);

async function provisionJam(bot) {
  // Champion first: new roles are created at the bottom, so the later Jammer role ends up below it.
  let champion=storedRole('jamChampionRole');
  if(!champion) { champion=await guild.roles.create({name:JAM.champion,colors:{primaryColor:0xf1c40f},hoist:true,permissions:[],reason:'miwale bot: podium places 1-3 of the weekly jams'}); store.set('jamChampionRole',champion.id); }
  let jammer=storedRole('jamRole');
  if(!jammer) { jammer=await guild.roles.create({name:JAM.jammer,colors:{primaryColor:0xff8c42},permissions:[],reason:'miwale bot: members from the weekly itch.io jams'}); store.set('jamRole',jammer.id); }
  let category=guild.channels.cache.get(store.get('jamCategory'));
  if(!category) {
    const community=guild.channels.cache.get(guild.channels.cache.get(cfg.chat)?.parentId);
    category=await guild.channels.create({name:JAM.category,type:ChannelType.GuildCategory,reason:'miwale bot: weekly game jams'});
    if(community) await category.setPosition(community.position+1);
    store.set('jamCategory',category.id);
  }
  let news=guild.channels.cache.get(store.get('jamNews'));
  if(!news) {
    news=await guild.channels.create({name:JAM.news,type:ChannelType.GuildAnnouncement,parent:category.id,
      topic:'Weekly miwale Game Jam updates: themes, deadlines and results. Only miwale, Harbor Mods and bots post here.',
      permissionOverwrites:[
        {id:guild.id,allow:[P.ViewChannel,P.ReadMessageHistory,P.AddReactions],deny:[P.SendMessages,P.CreatePublicThreads,P.SendMessagesInThreads]},
        {id:modRole.id,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.AttachFiles,P.ReadMessageHistory]},
        {id:bot.id,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory]}
      ],reason:'miwale bot: jam announcements'});
    store.set('jamNews',news.id);
  }
  let chat=guild.channels.cache.get(store.get('jamChat'));
  if(!chat) {
    chat=await guild.channels.create({name:JAM.chat,type:ChannelType.GuildText,parent:category.id,
      topic:'Talk about the weekly miwale Game Jams: ideas, teams, progress and feedback. English only, be kind.',
      permissionOverwrites:[{id:bot.id,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory,P.CreateInstantInvite,P.ManageChannels]}],
      reason:'miwale bot: jam chat'});
    store.set('jamChat',chat.id);
  }
  cfg.jamChat=chat.id;
  let invite=store.get('jamInvite');
  const invites=await chat.fetchInvites(false);
  if(!invite || !invites.has(invite)) {
    const created=await chat.createInvite({maxAge:0,maxUses:0,unique:true,reason:'miwale bot: invite for the itch.io jam pages'});
    invite=created.code; store.set('jamInvite',invite);
  }
  jamUses=await readJamUses().catch(()=>null);
  // Only Harbor Mods and roles above them may post. Everyone else stays read-only.
  const writers=guild.roles.cache.filter(r=>!r.managed && r.id!==guild.id && r.comparePositionTo(modRole)>=0);
  await news.permissionOverwrites.edit(guild.id,{SendMessages:false,CreatePublicThreads:false,SendMessagesInThreads:false,ViewChannel:true,ReadMessageHistory:true});
  for(const r of writers.values()) await news.permissionOverwrites.edit(r,{ViewChannel:true,SendMessages:true,EmbedLinks:true,AttachFiles:true,ReadMessageHistory:true});
  for(const o of news.permissionOverwrites.cache.values()) {
    const role=guild.roles.cache.get(o.id);
    if(role && role.id!==guild.id && !role.managed && !writers.has(role.id) && o.allow.has(P.SendMessages)) await o.delete('Only Harbor Mods and above may post jam news');
  }
  await upsertPanel(news,'jam');
  const crew=crewRole();
  const warning=!crew ? `Role "${cfg.crewName}" not found, so new members only get jam roles.`
    : !crew.editable ? `Drag the "${bot.roles.highest.name}" role above "${crew.name}" in Server Settings > Roles so the bot can give new members the Crew role.` : null;
  return {news:news.id,chat:chat.id,invite,warning};
}

// Uses per tracked jam invite: the bot's own plus extra codes (e.g. the link on the itch.io page).
const extraJamInvites=(process.env.JAM_EXTRA_INVITES ?? 'td5SYvXpq').split(',').map(x=>x.trim()).filter(Boolean);
async function readJamUses() {
  const own=store.get('jamInvite');
  if(!own) return null;
  const codes=new Set([own,...extraJamInvites]);
  let invites;
  try { invites=await guild.invites.fetch(); }
  catch(e) { warnOnce('invites',`Cannot read all server invites (${e.code||e.name}); only the bot jam invite is tracked.`); invites=await guild.channels.cache.get(store.get('jamChat'))?.fetchInvites(false); }
  if(!invites) return null;
  const uses=new Map();
  for(const c of codes) { const i=invites.get(c); if(i) uses.set(c,i.uses ?? 0); }
  return uses;
}

async function trackJoin(member) {
  // Compare the uses of the dedicated jam invite before and after the join.
  return locks.run('joins',async()=>{
    let jam=false;
    try {
      const uses=await readJamUses();
      if(uses) { jam=!!jamUses && [...uses].some(([c,n])=>n>(jamUses.get(c) ?? n)); jamUses=uses; }
    } catch(e) { quietError('Jam invite check',e); }
    store.queueRoles(member.id,member.joinedTimestamp,jam);
  });
}

async function deliverRoles() {
  if(store.get('ready')!=='yes') return;
  await locks.run('roles',async()=>{
    for(const entry of store.pendingRoles()) {
      let member;
      try { member=await guild.members.fetch(entry.user); }
      catch(e) { if(e.code===10007) { store.rolesDone(entry.user,entry.joined); continue; } throw e; }
      if(member.user.bot || member.joinedTimestamp!==entry.joined) { store.rolesDone(entry.user,entry.joined); continue; }
      if(member.pending) continue;
      const wanted=[crewRole(),entry.jam?storedRole('jamRole'):null].filter(Boolean);
      const blocked=wanted.filter(r=>!r.editable);
      if(blocked.length) { warnOnce(`roles:${blocked.map(r=>r.id)}`,`Cannot assign ${blocked.map(r=>r.name).join(', ')}: move the bot role above it in Server Settings > Roles. Members stay queued.`); continue; }
      const missing=wanted.filter(r=>!member.roles.cache.has(r.id));
      if(missing.length) await member.roles.add(missing,entry.jam?'Joined via the itch.io jam invite':'New member');
      store.rolesDone(entry.user,entry.joined);
    }
  });
}

async function jamRoleButton(interaction,join) {
  const role=storedRole('jamRole');
  if(!role?.editable) return interaction.reply(ephemeral('The jammer role is not available right now. Please ask a Harbor Mod.'));
  const member=await guild.members.fetch(interaction.user.id);
  if(join===member.roles.cache.has(role.id)) return interaction.reply(ephemeral(join?'You already have the jammer role. Happy jamming! 🕹️':'You do not have the jammer role.'));
  if(join) await member.roles.add(role,'Self-assigned in jam news'); else await member.roles.remove(role,'Self-removed in jam news');
  return interaction.reply(ephemeral(join?`Welcome to the jam crew! 🕹️ Say hi in <#${store.get('jamChat')}>.`:'Jammer role removed.'));
}

async function crownChampion(interaction) {
  if(!(await staff(interaction))) return interaction.reply(ephemeral('Only miwale and Harbor Mods can crown jam champions.'));
  const user=interaction.options.getUser('member',true), place=interaction.options.getInteger('place',true);
  const jamName=interaction.options.getString('jam',true).trim(), game=interaction.options.getString('game')?.trim() || null;
  if(game && !/^https:\/\/\S+$/.test(game)) return interaction.reply(ephemeral('The game link must start with https://'));
  await interaction.deferReply({flags:MessageFlags.Ephemeral});
  const member=await guild.members.fetch(user.id).catch(()=>null);
  if(!member) return interaction.editReply('This person is not a member of the server.');
  const champion=storedRole('jamChampionRole'), jammer=storedRole('jamRole');
  if(!champion?.editable) return interaction.editReply('The Jam Champion role is missing or above the bot role. Run /harbor-setup or fix the role order.');
  let record;
  try { record=store.addChampion(user.id,jamName,place,game); } catch(e) { return interaction.editReply(e.message); }
  await member.roles.add([champion,jammer].filter(r=>r?.editable),`Jam champion: ${place}. place in ${jamName}`);
  const news=await guild.channels.fetch(store.get('jamNews'));
  const post=await news.send(championPost(record,store.championCount(user.id)));
  return interaction.editReply(`${user} is now a Jam Champion. ${post.url}`);
}

// Read-only YouTube channel at the bottom of the server. Videos are posted silently, once each.
async function postVideos() {
  if(store.get('ready')!=='yes') return;
  const bot=guild.members.me;
  let category=guild.channels.cache.get(store.get('ytCategory'));
  if(!category) {
    category=await guild.channels.create({name:YT.category,type:ChannelType.GuildCategory,reason:'miwale bot: YouTube videos'});
    store.set('ytCategory',category.id);
  }
  let channel=guild.channels.cache.get(store.get('ytChannel'));
  if(!channel) {
    channel=await guild.channels.create({name:YT.channel,type:ChannelType.GuildText,parent:category.id,
      topic:'New miwale videos on YouTube. Only miwale, Harbor Mods and bots post here.',
      permissionOverwrites:[
        {id:guild.id,allow:[P.ViewChannel,P.ReadMessageHistory,P.AddReactions],deny:[P.SendMessages,P.CreatePublicThreads,P.SendMessagesInThreads]},
        {id:modRole.id,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory]},
        {id:bot.id,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory]}
      ],reason:'miwale bot: YouTube videos'});
    store.set('ytChannel',channel.id);
  }
  for(const v of VIDEOS) {
    const key=`video:${v.id}`;
    if(store.get(key)!==undefined) continue;
    await channel.send(videoPost(v));
    store.set(key,Date.now());
    console.log(`Video posted: ${v.id}`);
  }
}

let jamBusy=false;
async function checkJamNews() {
  if(jamBusy || !store.get('jamNews')) return;
  jamBusy=true;
  try {
    const due=[];
    for(const e of dueEvents(weeklyJams(Date.now()),Date.now(),k=>store.get(k)!==undefined)) if(await pageExists(e.jam.itch)) due.push(e);
    if(!due.length) return;
    const news=await guild.channels.fetch(store.get('jamNews'));
    for(const e of due) {
      store.set(e.key,Date.now());
      await news.send(jamAnnouncement(e.type,e.jam,store.get('jamRole')));
      console.log(`Jam news posted: ${e.key}`);
    }
  } catch(e) { quietError('Jam news',e); } finally { jamBusy=false; }
}

async function deliverWelcomes() {
  if(store.get('ready')!=='yes') return;
  await locks.run('welcomes',async()=>{
    for(const entry of store.pendingWelcomes()) {
      let member;
      try { member=await guild.members.fetch(entry.user); }
      catch(e) { if(e.code===10007) { store.welcomeSent(entry.user,entry.joined); continue; } throw e; }
      if(member.user.bot || member.joinedTimestamp!==entry.joined) {store.welcomeSent(entry.user,entry.joined);continue;}
      if(member.pending) continue;
      const channel=await textChannel(cfg.welcome);
      const nonce=createHash('sha256').update(`${entry.user}:${entry.joined}`).digest('hex').slice(0,24);
      await channel.send({...welcomePayload(member,cfg,store.get('helpChannel')),nonce,enforceNonce:true});
      store.welcomeSent(entry.user,entry.joined);
    }
  });
}

async function createSuggestion(interaction) {
  await interaction.deferReply({flags:MessageFlags.Ephemeral});
  await locks.run(`suggest:${interaction.user.id}`,async()=>{
    let s;
    try { s=store.createSuggestion(interaction.user.id,interaction.fields.getTextInputValue('title').trim(),interaction.fields.getTextInputValue('detail').trim()); }
    catch(e) { return interaction.editReply(e.message); }
    const channel=await textChannel(cfg.ideas);
    try {
      const message=await channel.send(suggestionPost(s,{yes:0,no:0}));
      store.publishSuggestion(s.id,message.id);
      await interaction.editReply(`Thanks for your suggestion! ${message.url}`);
    } catch(e) { store.discardSuggestion(s.id); throw e; }
  });
}

async function createTicket(interaction) {
  await interaction.deferReply({flags:MessageFlags.Ephemeral});
  await locks.run(`owner:${interaction.user.id}`,async()=>{
    const existing=store.activeTicket(interaction.user.id);
    if(existing) return interaction.editReply(existing.channel?`You already have a ticket: <#${existing.channel}>.`:'Your ticket is being created. Please try again shortly.');
    let ticket;
    try { ticket=store.reserveTicket(interaction.user.id,interaction.fields.getTextInputValue('title').trim(),interaction.fields.getTextInputValue('detail').trim()); }
    catch(e) { return interaction.editReply(e.message); }
    let channel;
    try {
      channel=await guild.channels.create({name:`ticket-${ticket.id}`,type:ChannelType.GuildText,parent:store.get('ticketsCategory'),
        topic:`miwale-ticket:${ticket.id}; private support; English only`,
        permissionOverwrites:ticketOverwrites(guild.id,client.user.id,modRole.id,ticket.owner),reason:'Private support request'});
      store.openTicket(ticket.id,channel.id);
      await channel.send(ticketPost(ticket));
      await interaction.editReply(`Your private ticket is ready: <#${channel.id}>.`);
    } catch(e) {
      if(!channel) {
        // A network timeout can happen after Discord creates the channel. Reconcile before releasing the reservation.
        try {
          await guild.channels.fetch();
          const recovered=guild.channels.cache.find(c=>c.topic?.startsWith(`miwale-ticket:${ticket.id};`));
          if(recovered) store.openTicket(ticket.id,recovered.id); else store.finishTicket(ticket.id,'failed');
        } catch { /* Keep the reservation until restart; never risk a duplicate private channel. */ }
      }
      else await interaction.editReply(`Your private ticket is available at <#${channel.id}>. The introduction could not be posted; staff can use /close-ticket when resolved.`).catch(()=>{});
      throw e;
    }
  });
}

async function closeTicket(interaction,id,confirmed=false) {
  const t=store.ticket(id);
  if(!t || t.channel!==interaction.channelId) return interaction.reply(ephemeral('This ticket is unavailable.'));
  if(interaction.user.id!==t.owner && !(await staff(interaction))) return interaction.reply(ephemeral('Only the ticket owner and Harbor Mods can close this ticket.'));
  if(t.status!=='open') return interaction.reply(ephemeral('This ticket is already closed.'));
  if(!confirmed) return interaction.reply({...ephemeral('Close this ticket? It will remain private and read-only for you. You can open a new ticket afterwards.'),components:[row(button(`ticket:confirm:${id}`,'Confirm close',4))]});
  await interaction.deferReply({flags:MessageFlags.Ephemeral});
  await locks.run(`ticket:${id}`,async()=>{
    if(store.ticket(id).status!=='open') return interaction.editReply('This ticket is already closed.');
    const channel=await textChannel(t.channel);
    await channel.permissionOverwrites.edit(t.owner,{SendMessages:false,SendMessagesInThreads:false,CreatePublicThreads:false,AddReactions:false});
    await channel.setName(`closed-${t.id}`);
    store.finishTicket(id);
    await channel.send({embeds:[new EmbedBuilder().setColor(0x99aab5).setTitle('Ticket closed').setDescription('This conversation remains private. If you need more help, open a new ticket in the help desk.')]});
    await interaction.editReply('Ticket closed. Thank you!');
  });
}

async function handle(interaction) {
  if(!interaction.isRepliable()) return;
  if(interaction.guildId!==cfg.guild) return interaction.reply(ephemeral('This bot is configured for the miwale server only.'));
  if(interaction.isChatInputCommand() && interaction.commandName==='harbor-setup') return setup(interaction);
  if(store.get('ready')!=='yes') return interaction.reply(ephemeral('The harbor crew is still setting up this bot. Please try again later.'));
  if(interaction.isChatInputCommand()) {
    if(interaction.commandName==='suggest') return interaction.showModal(modal('suggestion'));
    if(interaction.commandName==='support') return interaction.showModal(modal('ticket'));
    if(interaction.commandName==='welcome-preview') {
      if(!(await staff(interaction))) return interaction.reply(ephemeral('Only miwale and Harbor Mods can preview welcome messages.'));
      return interaction.reply({...welcomePayload(await guild.members.fetch(interaction.user.id),cfg,store.get('helpChannel')),flags:MessageFlags.Ephemeral});
    }
    if(interaction.commandName==='jam-champion') return crownChampion(interaction);
    if(interaction.commandName==='close-ticket') {
      const t=store.tickets().find(t=>t.channel===interaction.channelId);
      if(!t) return interaction.reply(ephemeral('Use this command inside an open support ticket.'));
      return closeTicket(interaction,t.id);
    }
  }
  if(interaction.isButton()) {
    if(interaction.customId==='suggestion:new') return interaction.showModal(modal('suggestion'));
    if(interaction.customId==='ticket:new') return interaction.showModal(modal('ticket'));
    if(interaction.customId==='jam:join' || interaction.customId==='jam:leave') return jamRoleButton(interaction,interaction.customId==='jam:join');
    const parts=interaction.customId.split(':');
    if(parts[0]==='ticket' && ['close','confirm'].includes(parts[1])) return closeTicket(interaction,Number(parts[2]),parts[1]==='confirm');
    if(parts[0]==='vote') {
      const id=Number(parts[1]),value=Number(parts[2]),s=store.suggestion(id);
      if(!s || s.message!==interaction.message.id || interaction.channelId!==cfg.ideas) return interaction.reply(ephemeral('This suggestion is unavailable.'));
      await interaction.deferReply({flags:MessageFlags.Ephemeral});
      await locks.run(`suggestion:${id}`,async()=>{
        const counts=store.vote(id,interaction.user.id,value);
        await interaction.message.edit(suggestionPost(store.suggestion(id),counts));
      });
      return interaction.editReply(value===0?'Your vote was removed.':'Your vote was saved.');
    }
  }
  if(interaction.isModalSubmit()) {
    if(interaction.customId==='suggestion:submit') return createSuggestion(interaction);
    if(interaction.customId==='ticket:submit') return createTicket(interaction);
  }
  if(interaction.isStringSelectMenu() && interaction.customId.startsWith('status:')) {
    if(!(await staff(interaction))) return interaction.reply(ephemeral('Only miwale and Harbor Mods can change suggestion statuses.'));
    const id=Number(interaction.customId.split(':')[1]),s=store.suggestion(id);
    if(!s || s.message!==interaction.message.id || interaction.channelId!==cfg.ideas) return interaction.reply(ephemeral('This suggestion is unavailable.'));
    await interaction.deferReply({flags:MessageFlags.Ephemeral});
    await locks.run(`suggestion:${id}`,async()=>{
      store.status(id,interaction.values[0]);
      await interaction.message.edit(suggestionPost(store.suggestion(id),store.counts(id)));
    });
    return interaction.editReply(`Status updated to **${interaction.values[0]}**.`);
  }
}

client.on(Events.InteractionCreate,interaction=>handle(interaction).catch(async e=>{
  quietError('Interaction failed',e);
  const message='Something went wrong. Please try again or contact miwale. Your existing votes and tickets are kept.';
  try { if(interaction.deferred || interaction.replied) await interaction.editReply({content:message,components:[]}); else await interaction.reply(ephemeral(message)); } catch {}
}));
client.on(Events.GuildMemberAdd,member=>{
  if(member.guild.id!==cfg.guild || member.user.bot) return;
  store.queueWelcome(member.id,member.joinedTimestamp);
  trackJoin(member).then(deliverRoles).catch(e=>quietError('Role delivery',e));
  deliverWelcomes().catch(e=>quietError('Welcome delivery',e));
});
client.on(Events.GuildMemberUpdate,(_,member)=>{
  if(member.guild.id!==cfg.guild || member.pending) return;
  deliverRoles().catch(e=>quietError('Role delivery',e));
  deliverWelcomes().catch(e=>quietError('Welcome delivery',e));
});
client.once(Events.ClientReady,async()=>{
  try {
    guild=await client.guilds.fetch(cfg.guild);
    await guild.roles.fetch();
    modRole=cfg.mod ? guild.roles.cache.get(cfg.mod) : guild.roles.cache.find(r=>r.name===cfg.modName);
    if(!modRole || modRole.id===guild.id || modRole.managed) throw new Error('Harbor Mod role not found.');
    await guild.channels.fetch();
    for(const t of store.tickets()) {
      const channel=t.channel ? guild.channels.cache.get(t.channel) : guild.channels.cache.find(c=>c.topic?.startsWith(`miwale-ticket:${t.id};`));
      if(channel) store.openTicket(t.id,channel.id); else store.finishTicket(t.id,'missing');
    }
    await guild.commands.set([
      new SlashCommandBuilder().setName('harbor-setup').setDescription('Owner: set up welcome, suggestion and support channels').setDefaultMemberPermissions(P.ManageGuild),
      new SlashCommandBuilder().setName('suggest').setDescription('Submit an idea for miwale'),
      new SlashCommandBuilder().setName('support').setDescription('Open a private support ticket'),
      new SlashCommandBuilder().setName('close-ticket').setDescription('Close the current support ticket'),
      new SlashCommandBuilder().setName('jam-champion').setDescription('Staff: give a jam podium finisher the Jam Champion role and announce it')
        .setDefaultMemberPermissions(P.ManageMessages)
        .addUserOption(o=>o.setName('member').setDescription('The champion').setRequired(true))
        .addIntegerOption(o=>o.setName('place').setDescription('Podium place').setRequired(true).addChoices({name:'🥇 1st',value:1},{name:'🥈 2nd',value:2},{name:'🥉 3rd',value:3}))
        .addStringOption(o=>o.setName('jam').setDescription('Jam name, e.g. miwale Weekly Jam #12').setRequired(true).setMaxLength(100))
        .addStringOption(o=>o.setName('game').setDescription('Optional https link to the game').setMaxLength(300)),
      new SlashCommandBuilder().setName('welcome-preview').setDescription('Staff: privately preview the welcome message').setDefaultMemberPermissions(P.ManageMessages)
    ].map(c=>c.toJSON()));
    console.log(`miwale bot online as ${client.user.tag}. Run /harbor-setup as the server owner.`);
    if(store.get('jamChat')) cfg.jamChat=store.get('jamChat');
    if(process.argv.includes('--setup')) console.log(await provisionGuild());
    else jamUses=await readJamUses().catch(e=>{quietError('Jam invite check',e);return null;});
    // Catch up on members who joined while the bot was offline (the jam invite cannot be traced afterwards).
    const lastSeen=Number(store.get('lastSeen') || 0);
    if(lastSeen) {
      const missed=(await guild.members.fetch()).filter(m=>!m.user.bot && m.joinedTimestamp>lastSeen);
      for(const m of missed.values()) { store.queueWelcome(m.id,m.joinedTimestamp); store.queueRoles(m.id,m.joinedTimestamp,false); }
      if(missed.size) console.log(`Catching up on ${missed.size} member(s) who joined while the bot was offline.`);
    }
    store.set('lastSeen',Date.now());
    await deliverWelcomes();
    await deliverRoles();
    await postVideos().catch(e=>quietError('Videos',e));
    checkJamNews();
    timer=setInterval(()=>{
      store.set('lastSeen',Date.now());
      deliverWelcomes().catch(e=>quietError('Welcome delivery',e));
      deliverRoles().catch(e=>quietError('Role delivery',e));
      if(++tick%20===0) checkJamNews();
    },30_000);
  } catch(e) { quietError('Startup failed. Check guild, role, permissions and Server Members Intent',e); client.destroy(); store.close(); process.exitCode=1; }
});
client.on(Events.Error,e=>quietError('Discord connection',e));
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{clearInterval(timer);client.destroy();store.close();process.exit(0);});
client.login(process.env.DISCORD_TOKEN).catch(e=>{quietError('Login failed. Check the bot token and Server Members Intent',e);store.close();process.exitCode=1;});
