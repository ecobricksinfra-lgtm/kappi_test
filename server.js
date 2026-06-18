// ─── Load env FIRST before anything else ─────────────────────────────────────
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const DBconnection = require("./config/db");
const { initFirebaseAdmin } = require("./utils/Firebase_Admin");

// ─── Route imports ────────────────────────────────────────────────────────────
const Login_Route = require("./pages/auth/login/Login_Route");
const User_Route = require("./pages/user/User_Route");
const Cart_Route = require("./pages/cart/Cart_Router");
const Membership_Route = require("./pages/membership/Membership_Route");
const Category_Route = require("./pages/category/Category_Route");
const Wallets_Route = require("./pages/wallets/Wallets_Router");
const Store_Route = require("./pages/store/Store_Route");
const Menu_Route = require("./pages/menu/Menu_Route");
const Role_Route = require("./pages/roles/Role_Route");
const Member_Route = require("./pages/member/Member_Route");
const Offer_Route = require("./pages/offer/Offer_Route");
const Attraction_Route = require("./pages/attraction/Attraction_Route");
const Transaction_Route = require("./pages/transaction/Transaction_Router");
const Order_Route       = require("./pages/order/Order_Router");
const Razorpay_Route    = require("./pages/razorpay/Razorpay_Router");
const Dashboard_Route   = require("./pages/dashboard/Dashboard_Route");

// ─── App init ─────────────────────────────────────────────────────────────────
const app = express();

// ─── Database ─────────────────────────────────────────────────────────────────
DBconnection();

// ─── Firebase Admin ───────────────────────────────────────────────────────────
initFirebaseAdmin();

// ─── Middleware ───────────────────────────────────────────────────────────────
const allowedOrigins = [
  "http://localhost:5173",   // React Vite dev
  "http://localhost:3000",   // CRA dev fallback
  process.env.CLIENT_URL,    // Production web admin URL
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, curl)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin ${origin} not allowed`));
      }
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files (images)
app.use("/uploads", express.static("uploads"));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use("/auth", Login_Route);
app.use("/user", User_Route);
app.use("/cart", Cart_Route);
app.use("/membership", Membership_Route);
app.use("/store", Store_Route);
app.use("/transaction", Transaction_Route);
app.use("/wallets", Wallets_Route);
app.use("/category", Category_Route);
app.use("/role", Role_Route);
app.use("/member", Member_Route);
app.use("/menu", Menu_Route);
app.use("/offer", Offer_Route);
app.use("/attraction", Attraction_Route);
app.use("/order",      Order_Route);
app.use("/razorpay",   Razorpay_Route);
app.use("/dashboard",  Dashboard_Route);
const ScratchCard_Route = require("./pages/scratch_card/ScratchCard_Router");
app.use("/scratchcard", ScratchCard_Route);
const Report_Route = require("./pages/report/Report_Route");
app.use("/report", Report_Route);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Kappistop API is running ☕" });
});

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: err.message || "Internal server error" });
});

// ─── Start server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n☕ Kappistop server running on port ${PORT}`);
  console.log(`   Mode: ${process.env.NODE_ENV || "development"}`);
  console.log(`   Health: http://localhost:${PORT}/\n`);
});
