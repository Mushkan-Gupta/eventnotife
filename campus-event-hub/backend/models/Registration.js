const mongoose = require("mongoose");

const RegistrationSchema = new mongoose.Schema({
  eventId: String,
  name: String,
  email: String
});

RegistrationSchema.index({ eventId: 1 });
module.exports = mongoose.model("Registration", RegistrationSchema);
