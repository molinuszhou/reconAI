import net from "node:net";
import tls from "node:tls";

export interface PilotInquiryEmailPayload {
  inquiryCode: string;
  organizationName: string;
  organizationType: string;
  contactName: string;
  contactTitle?: string | null;
  email: string;
  phone: string;
  district: string;
  slopeCountRange: string;
  preferredFormat: string;
  hasExistingDrone: boolean;
  slopeRefs?: string | null;
  notes?: string | null;
  locale: string;
}

function encodeMimeWord(text: string): string {
  return `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPilotEmailContent(p: PilotInquiryEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = `[Recon AI 试点预约] ${p.organizationName} - ${p.contactName} (${p.inquiryCode})`;
  const lines = [
    `Recon AI 官网收到新的香港斜坡试点预约：`,
    ``,
    `预约编号：${p.inquiryCode}`,
    `机构名称：${p.organizationName} (${p.organizationType})`,
    `联系人：${p.contactName}${p.contactTitle ? ` (${p.contactTitle})` : ""}`,
    `联系邮箱：${p.email}`,
    `联系电话：${p.phone}`,
    `斜坡分区：${p.district}`,
    `斜坡规模：${p.slopeCountRange}`,
    `意向形态：${p.preferredFormat}`,
    `已有大疆无人机/飞手：${p.hasExistingDrone ? "是" : "否"}`,
    p.slopeRefs ? `目标斜坡编号：${p.slopeRefs}` : null,
    p.notes ? `补充说明：${p.notes}` : null,
    ``,
    `提交语言：${p.locale}`,
    `查看全部预约：https://www.reconaigeo.com/website`,
  ].filter((x): x is string => x !== null);

  const text = lines.join("\n");
  const rows: Array<[string, string]> = [
    ["预约编号", p.inquiryCode],
    ["机构名称", `${p.organizationName} (${p.organizationType})`],
    ["联系人", `${p.contactName}${p.contactTitle ? ` (${p.contactTitle})` : ""}`],
    ["联系邮箱", p.email],
    ["联系电话", p.phone],
    ["斜坡分区", p.district],
    ["斜坡规模", p.slopeCountRange],
    ["意向形态", p.preferredFormat],
    ["已有大疆无人机/飞手", p.hasExistingDrone ? "是" : "否"],
    ["目标斜坡编号", p.slopeRefs || "—"],
    ["补充说明", p.notes || "—"],
  ];

  const html = `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans SC',sans-serif;max-width:620px;margin:0 auto;border:1px solid #d8e4f2;border-radius:10px;overflow:hidden;color:#081224;">
  <div style="background:#081224;color:#ffffff;padding:18px 22px;">
    <div style="font-size:12px;color:#38bdf8;letter-spacing:0.06em;">RECON AI · 佳悦亚太有限公司</div>
    <h2 style="margin:6px 0 0;font-size:18px;">收到新的香港斜坡试点预约</h2>
  </div>
  <div style="padding:20px 22px;background:#ffffff;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      ${rows
        .map(
          ([k, v]) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #edf2f7;color:#526275;width:140px;vertical-align:top;">${escapeHtml(k)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #edf2f7;color:#081224;font-weight:500;">${escapeHtml(v)}</td>
        </tr>`
        )
        .join("")}
    </table>
    <p style="margin:18px 0 0;font-size:12px;color:#64748b;">
      您可直接回复客户邮箱 <a href="mailto:${escapeHtml(p.email)}" style="color:#0382f9;">${escapeHtml(p.email)}</a>，或前往 <a href="https://www.reconaigeo.com/website" style="color:#0382f9;">www.reconaigeo.com</a> 查看已入库预约记录。
    </p>
  </div>
</div>`.trim();

  return { subject, text, html };
}

async function sendViaResend(params: {
  apiKey: string;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: params.from,
      to: params.to,
      reply_to: params.replyTo,
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend API ${res.status}: ${body.slice(0, 300)}`);
  }
  return true;
}

function extractBareEmail(addr: string): string {
  const m = addr.match(/<([^>]+)>/);
  return (m ? m[1] : addr).trim();
}

async function sendViaSmtp(params: {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  const useImplicitTls = params.port === 465;

  const createSocket = (): Promise<net.Socket | tls.TLSSocket> =>
    new Promise((resolve, reject) => {
      const sock = useImplicitTls
        ? tls.connect({ host: params.host, port: params.port, servername: params.host })
        : net.connect({ host: params.host, port: params.port });
      sock.setTimeout(15000);
      sock.once("error", reject);
      sock.once(useImplicitTls ? "secureConnect" : "connect", () => resolve(sock));
    });

  let sock = await createSocket();

  const readResponse = (s: net.Socket | tls.TLSSocket): Promise<string> =>
    new Promise((resolve, reject) => {
      let buf = "";
      const onData = (chunk: Buffer) => {
        buf += chunk.toString("utf8");
        const lines = buf.split(/\r?\n/).filter(Boolean);
        const last = lines[lines.length - 1] ?? "";
        if (/^\d{3} /.test(last)) {
          cleanup();
          resolve(buf);
        }
      };
      const onErr = (err: Error) => {
        cleanup();
        reject(err);
      };
      const onTimeout = () => {
        cleanup();
        reject(new Error("SMTP response timeout"));
      };
      const cleanup = () => {
        s.off("data", onData);
        s.off("error", onErr);
        s.off("timeout", onTimeout);
      };
      s.on("data", onData);
      s.once("error", onErr);
      s.once("timeout", onTimeout);
    });

  const cmd = async (line: string, expectPrefix: string) => {
    sock.write(`${line}\r\n`);
    const resp = await readResponse(sock);
    if (!resp.startsWith(expectPrefix)) {
      throw new Error(`SMTP command failed (${expectPrefix}): ${resp.trim()}`);
    }
    return resp;
  };

  try {
    const greeting = await readResponse(sock);
    if (!greeting.startsWith("220")) {
      throw new Error(`SMTP greeting error: ${greeting.trim()}`);
    }

    const ehloResp = await cmd("EHLO reconaigeo.com", "250");
    if (!useImplicitTls && /STARTTLS/i.test(ehloResp)) {
      await cmd("STARTTLS", "220");
      sock = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const upgraded = tls.connect({ socket: sock, servername: params.host });
        upgraded.once("error", reject);
        upgraded.once("secureConnect", () => resolve(upgraded));
      });
      await cmd("EHLO reconaigeo.com", "250");
    }

    await cmd("AUTH LOGIN", "334");
    await cmd(Buffer.from(params.user, "utf8").toString("base64"), "334");
    await cmd(Buffer.from(params.pass, "utf8").toString("base64"), "235");

    const fromBare = extractBareEmail(params.from);
    await cmd(`MAIL FROM:<${fromBare}>`, "250");
    for (const rcpt of params.to) {
      await cmd(`RCPT TO:<${extractBareEmail(rcpt)}>`, "250");
    }
    await cmd("DATA", "354");

    const headers = [
      `From: ${params.from}`,
      `To: ${params.to.join(", ")}`,
      params.replyTo ? `Reply-To: ${params.replyTo}` : null,
      `Subject: ${encodeMimeWord(params.subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
    ].filter((h): h is string => Boolean(h));

    const bodyB64 = Buffer.from(params.html, "utf8")
      .toString("base64")
      .replace(/.{1,76}/g, "$&\r\n");

    const rawMsg = `${headers.join("\r\n")}\r\n\r\n${bodyB64}\r\n.`;
    await cmd(rawMsg, "250");
    try {
      await cmd("QUIT", "221");
    } catch {
      // ignore quit race
    }
    return true;
  } finally {
    sock.destroy();
  }
}

export async function sendPilotInquiryEmailNotification(
  payload: PilotInquiryEmailPayload
): Promise<{ sent: boolean; channel: "resend" | "smtp" | "disabled"; error?: string }> {
  const toRaw = (process.env.NOTIFY_EMAIL_TO || "molinus@joyelleasia.com").trim();
  const toList = toRaw
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

  if (toList.length === 0) {
    return { sent: false, channel: "disabled" };
  }

  const { subject, text, html } = buildPilotEmailContent(payload);

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const from =
        process.env.SMTP_FROM?.trim() || "Recon AI <noreply@reconaigeo.com>";
      await sendViaResend({
        apiKey: resendKey,
        from,
        to: toList,
        replyTo: payload.email,
        subject,
        text,
        html,
      });
      console.log(`[EmailNotifier] Sent pilot alert ${payload.inquiryCode} via Resend -> ${toList.join(",")}`);
      return { sent: true, channel: "resend" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[EmailNotifier] Resend failed for ${payload.inquiryCode}: ${msg}`);
      return { sent: false, channel: "resend", error: msg };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || "465");

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const from = process.env.SMTP_FROM?.trim() || `Recon AI <${smtpUser}>`;
      await sendViaSmtp({
        host: smtpHost,
        port: Number.isFinite(smtpPort) ? smtpPort : 465,
        user: smtpUser,
        pass: smtpPass,
        from,
        to: toList,
        replyTo: payload.email,
        subject,
        html,
      });
      console.log(`[EmailNotifier] Sent pilot alert ${payload.inquiryCode} via SMTP -> ${toList.join(",")}`);
      return { sent: true, channel: "smtp" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[EmailNotifier] SMTP failed for ${payload.inquiryCode}: ${msg}`);
      return { sent: false, channel: "smtp", error: msg };
    }
  }

  console.log(
    `[EmailNotifier] Pilot alert ${payload.inquiryCode} saved to MySQL (email skipped: configure RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS in .env to enable email delivery)`
  );
  return { sent: false, channel: "disabled" };
}
