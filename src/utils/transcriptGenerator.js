const logger = require('./logger');

/**
 * Generate a text transcript of channel messages
 */
async function generateTranscript(channel, limit = 200) {
  try {
    logger.info(`Generating transcript for channel ${channel.id}`);
    
    // Fetch messages in chronological order
    const messages = await channel.messages.fetch({ limit });
    const sortedMessages = Array.from(messages.values()).reverse();
    
    // Generate transcript text
    let transcript = `📋 TICKET TRANSCRIPT\n`;
    transcript += `Channel: #${channel.name}\n`;
    transcript += `Generated: ${new Date().toLocaleString()}\n`;
    transcript += `Total Messages: ${sortedMessages.length}\n`;
    transcript += `${'='.repeat(50)}\n\n`;
    
    for (const message of sortedMessages) {
      const timestamp = message.createdAt.toLocaleString();
      const author = message.author.username;
      let content = message.content;
      
      // Handle embeds
      if (message.embeds.length > 0) {
        content += '\n[EMBED]';
        for (const embed of message.embeds) {
          if (embed.title) content += `\nTitle: ${embed.title}`;
          if (embed.description) content += `\nDescription: ${embed.description}`;
          if (embed.fields && embed.fields.length > 0) {
            content += '\nFields:';
            for (const field of embed.fields) {
              content += `\n  ${field.name}: ${field.value}`;
            }
          }
        }
      }
      
      // Handle attachments
      if (message.attachments.size > 0) {
        content += '\n[ATTACHMENTS]';
        for (const attachment of message.attachments.values()) {
          content += `\n${attachment.name} (${attachment.url})`;
        }
      }
      
      // Handle reactions
      if (message.reactions.cache.size > 0) {
        const reactions = message.reactions.cache.map(r => `${r.emoji.name}:${r.count}`).join(', ');
        content += `\n[REACTIONS: ${reactions}]`;
      }
      
      transcript += `[${timestamp}] ${author}: ${content}\n`;
      
      // Add separator for readability
      if (content.includes('\n') || content.length > 100) {
        transcript += `${'-'.repeat(30)}\n`;
      }
    }
    
    transcript += `\n${'='.repeat(50)}\n`;
    transcript += `End of transcript - ${sortedMessages.length} messages\n`;
    
    logger.info(`Generated transcript with ${sortedMessages.length} messages for channel ${channel.id}`);
    return transcript;
    
  } catch (error) {
    logger.error('Error generating transcript:', error);
    throw error;
  }
}

/**
 * Create a transcript file buffer
 */
function createTranscriptFile(transcript, ticketId) {
  const filename = `transcript-${ticketId}-${Date.now()}.txt`;
  const buffer = Buffer.from(transcript, 'utf8');
  
  return {
    filename,
    buffer
  };
}

module.exports = {
  generateTranscript,
  createTranscriptFile
};