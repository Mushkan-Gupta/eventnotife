const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["admin", "student"], default: "student" }
});
// Note: unique: true already creates an index; explicit index below is for query hints


module.exports = mongoose.model("User", UserSchema);
