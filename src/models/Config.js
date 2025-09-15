const mongoose = require('mongoose');
const { Schema } = mongoose;

const ConfigSchema = new Schema({
  guildId: { type: String, required: true, unique: true },
  botAccessRoleId: String,
  carrierRoleId: String,
  dungeonCategoryId: String,
  slayerCategoryId: String,
  approvalRequestChannelId: String,
  approvedChannelId: String,
  declinedChannelId: String,
  transcriptChannelId: String,
  managerRoleId: String,
  panelMessageId: String, // message id where ticket panel is posted
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

ConfigSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Config', ConfigSchema);