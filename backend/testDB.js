import mongoose from "mongoose";

const uri = "mongodb+srv://hostelAdmin:StrongPassword123!@cluster0.zyodu4l.mongodb.net/HostelMgtSystem?retryWrites=true&w=majority&appName=Cluster0";

console.log("🔍 Attempting to connect to MongoDB...");

mongoose.connect(uri)
  .then(() => {
    console.log("✅ MongoDB Connected Successfully!");
    return mongoose.connection.close();
  })
  .catch(err => {
    console.error("❌ Connection Error:", err);
  });
