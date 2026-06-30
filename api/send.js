// Telegram proxy — bot token serverda, env variable ichida yashirin saqlanadi.
// Klient hech qachon tokenni ko'rmaydi. Faqat shartnoma maydonlarini yuboradi.

const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const clip = (s, max) => String(s == null ? "" : s).trim().slice(0, max);

function fmtDate(iso) {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  if (!m) return clip(iso, 20);
  return `${m[3]}.${m[2]}.${m[1]}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, description: "Method not allowed" });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const CHAT_ID = process.env.CHAT_ID;
  if (!BOT_TOKEN || !CHAT_ID) {
    return res
      .status(500)
      .json({ ok: false, description: "Server sozlanmagan (BOT_TOKEN/CHAT_ID yo'q)" });
  }

  // Body'ni xavfsiz o'qish (Vercel odatda JSON'ni avtomatik parse qiladi)
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, description: "Noto'g'ri so'rov" });
    }
  }
  body = body || {};

  // Server tomonda validatsiya — endpoint orqali ixtiyoriy matn yuborib bo'lmaydi
  const orderNo = clip(body.orderNo, 50);
  const date = clip(body.date, 20);
  const fullName = clip(body.fullName, 100);
  const grade = clip(body.grade, 30);
  const phone = clip(body.phone, 20).replace(/\D/g, "").slice(0, 9);
  const amount = clip(body.amount, 30).replace(/\D/g, "").slice(0, 15);
  const reason = clip(body.reason, 1000);

  if (
    !orderNo ||
    !date ||
    fullName.length < 3 ||
    !grade ||
    phone.length !== 9 ||
    !amount ||
    !reason
  ) {
    return res
      .status(400)
      .json({ ok: false, description: "Maydonlar to'liq yoki to'g'ri emas" });
  }

  const amountFmt = amount.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const text =
    "📋 <b>Yangi shartnoma</b>\n" +
    "📌 Shartnoma raqami: " + escapeHtml(orderNo) + "\n" +
    "📅 Sana: " + escapeHtml(fmtDate(date)) + "\n" +
    "👤 Ism Familiya: " + escapeHtml(fullName) + "\n" +
    "🏫 Sinf: " + escapeHtml(grade) + "\n" +
    "📞 Telefon: +998" + escapeHtml(phone) + "\n" +
    "💰 To'lov summasi: " + escapeHtml(amountFmt) + " so'm\n" +
    "📝 Sabab: " + escapeHtml(reason);

  try {
    const tgRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      }
    );
    const data = await tgRes.json();
    if (!data.ok) {
      // Telegram xato tafsilotlarini klientga oshkor qilmaymiz
      return res.status(502).json({ ok: false, description: "Yuborib bo'lmadi" });
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ ok: false, description: "Tarmoq xatosi" });
  }
}
