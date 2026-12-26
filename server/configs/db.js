import mongoose from "mongoose";

let connectPromise = null;

export const isDBConnected = () => {
  return mongoose.connection.readyState === 1;
};

export const getDBState = () => {
  const states = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
  return states[mongoose.connection.readyState] || "unknown";
};

const connectDB = async (retries = 3, delayMs = 2000) => {
  if (isDBConnected()) return;
  if (connectPromise) return connectPromise;

  // Configure listeners once
  if (mongoose.connection.listenerCount("connected") === 0) {
    mongoose.connection.on("connected", () => {
      console.log("✅ MongoDB Connected Successfully.");
    });

    mongoose.connection.on("error", (err) => {
      console.error("❌ MongoDB Connection Error:", err.message);
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("⚠️  MongoDB Disconnected. Automatic reconnect in progress...");
    });
  }

  const isServerless = Boolean(process.env.VERCEL);

  connectPromise = (async () => {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
          console.warn("⚠️  MONGODB_URI not found in environment. Running with offline fallbacks.");
          return;
        }

        await mongoose.connect(uri, {
          maxPoolSize: isServerless ? 10 : 50,
          minPoolSize: isServerless ? 0 : 5,
          serverSelectionTimeoutMS: 5000,
          socketTimeoutMS: 45000,
          connectTimeoutMS: 10000,
        });
        return;
      } catch (error) {
        console.error(`❌ MongoDB connection attempt ${attempt}/${retries} failed: ${error.message}`);
        if (attempt < retries) {
          await new Promise((res) => setTimeout(res, delayMs));
        } else {
          console.error("🚨 MongoDB connection retries exhausted. Running in degraded mode.");
        }
      }
    }
  })();

  try {
    await connectPromise;
  } finally {
    connectPromise = null;
  }
};

export default connectDB;
