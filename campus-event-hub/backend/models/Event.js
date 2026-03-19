const mongoose = require("mongoose");

const EventSchema = new mongoose.Schema({
  title:           { type: String, required: true },
  description:     { type: String, required: true },
  venue:           { type: String, required: true },
  startDate:       { type: Date,   required: true },
  endDate:         { type: Date,   required: true },
  maxParticipants: { type: Number, required: true, min: 1 },
});

// Validation: endDate must be after startDate
EventSchema.pre('save', async function () {
  if (this.endDate <= this.startDate) {
    throw new Error('endDate must be after startDate');
  }
});

// Virtual: computed status (not persisted)
EventSchema.virtual('status').get(function () {
  const now = new Date();
  if (now < this.startDate) return 'upcoming';
  if (now > this.endDate)   return 'past';
  return 'running';
});

EventSchema.set('toJSON', { virtuals: true });
EventSchema.index({ startDate: 1 });

module.exports = mongoose.model("Event", EventSchema);
