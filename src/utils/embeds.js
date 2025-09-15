const { EmbedBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');

/**
 * Create the main ticket panel embed
 */
function createPanelEmbed() {
  const embed = new EmbedBuilder()
    .setTitle('🎫 Carry Service')
    .setDescription('Need help with Slayer or Dungeon carries? Create a ticket to purchase a carry!\n\nSelect the category below and fill the required form.')
    .setColor(0x5865F2);

  const row = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('open_ticket:dungeon')
        .setLabel('Dungeon Carry')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('open_ticket:slayer')
        .setLabel('Slayer Carry')
        .setStyle(ButtonStyle.Primary)
    );

  return { embeds: [embed], components: [row] };
}

/**
 * Create ticket embed
 */
function createTicketEmbed(ticket, claimer = null) {
  const embed = new EmbedBuilder()
    .setTitle(`🎫 ${ticket.type.toUpperCase()} Carry Ticket`)
    .addFields(
      { name: 'Requester', value: `<@${ticket.requesterId}>`, inline: true },
      { name: 'IGN', value: ticket.details.ign || 'Not provided', inline: true },
      { name: 'Floor / Slayer', value: ticket.details.floorOrSlayer || 'Not specified', inline: true },
      { name: 'Tier', value: ticket.details.tier || 'Not specified', inline: true },
      { name: 'Quantity', value: ticket.details.quantity?.toString() || '1', inline: true },
      { name: 'Notes', value: ticket.details.notes || 'None', inline: false }
    )
    .setColor(ticket.status === 'open' ? 0x00FF00 : 0xFFFF00)
    .setTimestamp();

  if (claimer) {
    embed.addFields({ name: 'Claimed by', value: `<@${claimer}>`, inline: true });
  }

  const buttons = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`claim_ticket:${ticket.ticketId}`)
        .setLabel('Claim')
        .setStyle(ButtonStyle.Success)
        .setDisabled(ticket.status !== 'open'),
      new ButtonBuilder()
        .setCustomId(`carried_ticket:${ticket.ticketId}`)
        .setLabel('Carried')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(ticket.status !== 'claimed'),
      new ButtonBuilder()
        .setCustomId(`close_ticket:${ticket.ticketId}`)
        .setLabel('Close')
        .setStyle(ButtonStyle.Danger)
    );

  return { embeds: [embed], components: [buttons] };
}

/**
 * Create approval request embed
 */
function createApprovalEmbed(request) {
  const embed = new EmbedBuilder()
    .setTitle('📥 Carry Approval Request')
    .setDescription(`**Ticket:** ${request.ticketId}\n**Carrier:** <@${request.claimerId}>\n**Requester:** <@${request.requesterId}>`)
    .addFields(
      { name: 'Details', value: JSON.stringify(request.details, null, 2), inline: false },
      { name: 'Points to Award', value: request.pointsToAward.toString(), inline: true },
      { name: 'Proof URLs', value: request.proofUrls?.join('\n') || 'None provided', inline: false }
    )
    .setColor(0xFFA500)
    .setTimestamp();

  const buttons = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`approve_request:${request.requestId}`)
        .setLabel('Approve')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`decline_request:${request.requestId}`)
        .setLabel('Decline')
        .setStyle(ButtonStyle.Danger)
    );

  return { embeds: [embed], components: [buttons] };
}

/**
 * Create points display embed
 */
function createPointsEmbed(points, user) {
  const embed = new EmbedBuilder()
    .setTitle('📊 Carrier Points')
    .addFields(
      { name: 'Dungeon Points', value: points.pointsDungeon?.toString() || '0', inline: true },
      { name: 'Slayer Points', value: points.pointsSlayer?.toString() || '0', inline: true },
      { name: 'Total Points', value: points.pointsTotal?.toString() || '0', inline: true },
      { name: 'Approved Runs', value: points.approvedCount?.toString() || '0', inline: true }
    )
    .setColor(0x00FF00)
    .setFooter({ 
      text: `Last updated: ${points.lastUpdated ? points.lastUpdated.toLocaleString() : 'Never'}`,
      iconURL: user.displayAvatarURL()
    })
    .setTimestamp();

  return { embeds: [embed] };
}

/**
 * Create error embed
 */
function createErrorEmbed(message) {
  return new EmbedBuilder()
    .setTitle('❌ Error')
    .setDescription(message)
    .setColor(0xFF0000)
    .setTimestamp();
}

/**
 * Create success embed
 */
function createSuccessEmbed(message) {
  return new EmbedBuilder()
    .setTitle('✅ Success')
    .setDescription(message)
    .setColor(0x00FF00)
    .setTimestamp();
}

module.exports = {
  createPanelEmbed,
  createTicketEmbed,
  createApprovalEmbed,
  createPointsEmbed,
  createErrorEmbed,
  createSuccessEmbed
};