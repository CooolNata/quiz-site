/**
 * Netlify Function: send-lead
 * ---------------------------------------------------------------
 * Принимает POST с данными заявки из квиза и отправляет их в Telegram
 * через Bot API (sendMessage). Токен бота НЕ хранится в коде — он
 * читается из переменной окружения TELEGRAM_BOT_TOKEN, которую нужно
 * задать в настройках Netlify (Site settings → Environment variables).
 *
 * Эндпоинт на сайте: /.netlify/functions/send-lead
 */

// Кому приходят заявки (ваш Telegram chat_id)
const CHAT_ID = "1759669625";

exports.handler = async (event) => {
  // Разрешаем только POST
  if (event.httpMethod !== "POST") {
    return json(405, { ok: false, error: "Method Not Allowed" });
  }

  // Токен бота — только из окружения, без хардкода
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN не задан в переменных окружения");
    return json(500, { ok: false, error: "Server is not configured" });
  }

  // Разбираем тело запроса
  let data;
  try {
    data = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { ok: false, error: "Invalid JSON" });
  }

  // Минимальная серверная валидация обязательных полей
  const name = str(data.name);
  const email = str(data.email);
  const contact = str(data.contact);
  if (!name || !email || !contact) {
    return json(400, { ok: false, error: "Missing required fields" });
  }

  // Формируем читаемое сообщение
  const text = buildMessage(data);

  // Отправляем в Telegram
  try {
    const tgRes = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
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

    const tgData = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !tgData.ok) {
      console.error("Telegram API error:", tgData);
      return json(502, { ok: false, error: "Telegram API error" });
    }

    return json(200, { ok: true });
  } catch (err) {
    console.error("Не удалось обратиться к Telegram API:", err);
    return json(502, { ok: false, error: "Upstream request failed" });
  }
};

/* ---------- Вспомогательные функции ---------- */

/** Собирает текст сообщения для Telegram (HTML-разметка) */
function buildMessage(d) {
  const features =
    Array.isArray(d.features) && d.features.length
      ? d.features.map((f) => `• ${esc(f)}`).join("\n")
      : "—";

  const comment = str(d.comment) ? esc(d.comment) : "—";

  return [
    "🔔 <b>Новая заявка с сайта</b>",
    "",
    "<b>Контакт</b>",
    `👤 Имя: ${esc(str(d.name))}`,
    `✉️ Email: ${esc(str(d.email))}`,
    `📞 Telegram/телефон: ${esc(str(d.contact))}`,
    "",
    "<b>Данные квиза</b>",
    `🧩 Тип сайта: ${esc(str(d.siteType) || "—")}`,
    `⚙️ Функции:\n${features}`,
    `⏱ Срок: ${esc(str(d.deadline) || "—")}`,
    `💰 Диапазон стоимости: ${esc(str(d.priceRange) || "—")}`,
    "",
    `💬 Комментарий: ${comment}`,
  ].join("\n");
}

/** Приводит значение к строке и обрезает пробелы */
function str(v) {
  return typeof v === "string" ? v.trim() : v == null ? "" : String(v);
}

/** Экранирование под HTML parse_mode Telegram */
function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Ответ фронтенду в формате JSON */
function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
