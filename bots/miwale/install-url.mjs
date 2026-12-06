import { PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
const id=process.argv[2];
if(!/^\d{17,20}$/.test(id ?? '')) {
  console.error('Usage: node install-url.mjs APPLICATION_ID (public application ID, never a token)');
  process.exit(1);
}
const permissions=new PermissionsBitField([P.ViewChannel,P.SendMessages,P.EmbedLinks,P.ReadMessageHistory,P.AttachFiles,P.ManageChannels,P.ManageRoles]);
const url=new URL('https://discord.com/oauth2/authorize');
url.search=new URLSearchParams({client_id:id,scope:'bot applications.commands',permissions:permissions.bitfield.toString(),guild_id:'1564385292125868083',disable_guild_select:'true'}).toString();
console.log(url.href);
