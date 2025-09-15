const Points = require('../models/Points');
const { createPointsEmbed, createErrorEmbed } = require('../utils/embeds');
const logger = require('../utils/logger');

module.exports = {
  name: 'cpoints',
  description: 'Check carrier points',
  
  async execute(interaction) {
    try {
      const targetUser = interaction.options.getUser('user') || interaction.user;
      const guildId = interaction.guild.id;

      // Fetch points for the user
      let points = await Points.findOne({ guildId, userId: targetUser.id });
      
      if (!points) {
        // Create default points entry
        points = {
          pointsDungeon: 0,
          pointsSlayer: 0,
          pointsTotal: 0,
          approvedCount: 0,
          lastUpdated: null
        };
      }

      const embed = createPointsEmbed(points, targetUser);
      
      await interaction.reply({ 
        embeds: [embed.embeds[0].setThumbnail(targetUser.displayAvatarURL())],
        ephemeral: false 
      });

      logger.info(`Points checked for user ${targetUser.tag} in guild ${guildId}`);

    } catch (error) {
      logger.error('Error in cpoints command:', error);
      await interaction.reply({
        embeds: [createErrorEmbed('An error occurred while fetching points.')],
        ephemeral: true
      });
    }
  }
};