const https = require("https");
const http = require("http");
const crypto = require("crypto");

// ─── Decrypt PetPooja API key stored encrypted in Store document ──────────────
const decryptApiKey = (encryptedKey) => {
  if (!encryptedKey) return null;

  try {
    const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
    if (!ENCRYPTION_KEY) return encryptedKey; // fallback: return as-is in dev

    const [ivHex, encrypted] = encryptedKey.split(":");
    if (!ivHex || !encrypted) return encryptedKey; // not encrypted yet — return raw

    const iv  = Buffer.from(ivHex, "hex");
    const key = Buffer.from(ENCRYPTION_KEY, "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
    let decrypted  = decipher.update(encrypted, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch {
    // If decryption fails (e.g. key stored plain in dev), return as-is
    return encryptedKey;
  }
};

// ─── Encrypt PetPooja API key before storing in MongoDB ──────────────────────
const encryptApiKey = (plainKey) => {
  if (!plainKey) return null;

  const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
  if (!ENCRYPTION_KEY) return plainKey; // no encryption key set — store plain in dev

  const key = Buffer.from(ENCRYPTION_KEY, "hex");
  const iv  = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  let encrypted  = cipher.update(plainKey, "utf8", "hex");
  encrypted += cipher.final("hex");
  return `${iv.toString("hex")}:${encrypted}`;
};

// ─── Make HTTP/HTTPS request (no extra dependencies) ─────────────────────────
const makeRequest = (url, method, data) => {
  return new Promise((resolve, reject) => {
    const parsedUrl  = new URL(url);
    const isHttps    = parsedUrl.protocol === "https:";
    const bodyString = JSON.stringify(data);

    const options = {
      hostname: parsedUrl.hostname,
      port:     parsedUrl.port || (isHttps ? 443 : 80),
      path:     parsedUrl.pathname + parsedUrl.search,
      method,
      headers: {
        "Content-Type":   "application/json",
        "Content-Length": Buffer.byteLength(bodyString),
      },
    };

    const req = (isHttps ? https : http).request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on("error", reject);
    req.write(bodyString);
    req.end();
  });
};

// ─── Build PetPooja order payload from our Order document ────────────────────
const buildPetPoojaPayload = (order, store) => {
  return {
    // PetPooja requires these fields — adjust field names if PetPooja docs differ
    restaurant_id:  store.petpooja_restaurant_id,
    outlet_id:      store.petpooja_outlet_id,
    order_id:       order.orderId,
    order_type:     order.order_type === "dine-in" ? "DINEIN" : "TAKEAWAY",
    order_total:    order.grand_total,
    payment_type:   order.payment_type === "razorpay" ? "PREPAID" : "COD",
    order_note:     order.order_note || "",
    delivery_address: order.address || "",
    items: order.order_details.map((item) => ({
      item_id:    item.productId,
      item_name:  item.product_name,
      quantity:   item.count,
      price:      item.price,
      total:      item.total,
      add_ons:    item.add_ons || [],
    })),
    customer: {
      // customer info passed if available
      userId: order.userId,
    },
  };
};

// ─── Push order to PetPooja for the correct store outlet ─────────────────────
/**
 * @param {object} order  - Order document from MongoDB
 * @param {object} store  - Store document (with petpooja_* fields)
 * @returns {{ success: boolean, petpooja_order_id?: string, error?: string }}
 */
exports.pushOrderToPetPooja = async (order, store) => {
  const BASE_URL = process.env.PETPOOJA_BASE_URL;

  if (!BASE_URL) {
    console.warn("⚠️  PETPOOJA_BASE_URL not set — skipping PetPooja push");
    return { success: false, error: "PetPooja not configured" };
  }

  // Decrypt the stored API key
  const apiKey = decryptApiKey(store.petpooja_api_key);

  if (!apiKey || !store.petpooja_outlet_id) {
    console.warn(`⚠️  Store ${store.storeId} has no PetPooja credentials — skipping push`);
    return { success: false, error: "Store PetPooja credentials not configured" };
  }

  const payload = buildPetPoojaPayload(order, store);
  const url     = `${BASE_URL}/order/push?api_key=${apiKey}`;

  try {
    console.log(`📤 Pushing order ${order.orderId} to PetPooja outlet ${store.petpooja_outlet_id}`);

    const response = await makeRequest(url, "POST", payload);

    if (response.status === 200 && response.data?.success) {
      const petpoojaOrderId = response.data?.order_id || response.data?.data?.order_id;
      console.log(`✅ PetPooja accepted order ${order.orderId} → petpooja_order_id: ${petpoojaOrderId}`);
      return { success: true, petpooja_order_id: petpoojaOrderId };
    }

    console.error(`❌ PetPooja rejected order ${order.orderId}:`, response.data);
    return { success: false, error: response.data?.message || "PetPooja push failed" };
  } catch (err) {
    console.error(`❌ PetPooja network error for order ${order.orderId}:`, err.message);
    return { success: false, error: err.message };
  }
};

// ─── Send order status update to PetPooja (if needed) ────────────────────────
exports.updatePetPoojaOrderStatus = async (petpoojaOrderId, status, store) => {
  const BASE_URL = process.env.PETPOOJA_BASE_URL;
  if (!BASE_URL || !petpoojaOrderId) return;

  const apiKey = decryptApiKey(store.petpooja_api_key);
  if (!apiKey) return;

  const url = `${BASE_URL}/order/status?api_key=${apiKey}`;
  try {
    await makeRequest(url, "POST", { order_id: petpoojaOrderId, status });
  } catch (err) {
    console.warn("PetPooja status update failed:", err.message);
  }
};

// ─── Export encrypt helper so Store_Service can use it ───────────────────────
exports.encryptApiKey = encryptApiKey;
exports.decryptApiKey = decryptApiKey;
