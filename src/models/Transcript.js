const mongoose = require('mongoose');
const { Schema } = mongoose;

const TranscriptSchema = new Schema({
  guildId: { type: String, required: true },
  ticketId: { type: String, required: true },
  channelId: { type: String, required: true },
  transcriptText: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Transcript', TranscriptSchema);