import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { getEnv } from "./env";

export interface OutboundEmail {
  id: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  template: "password_setup" | "password_reset" | "registration_rejected" | "notification";
  sentAt: string;
}

const devOutboxMemory: OutboundEmail[] = [];

export function getDevSentEmails(): OutboundEmail[] {
  return [...devOutboxMemory];
}

export function clearDevSentEmails() {
  devOutboxMemory.length = 0;
}

export async function sendEmail(
  msg: Omit<OutboundEmail, "id" | "sentAt">
): Promise<OutboundEmail> {
  const env = getEnv();
  const record: OutboundEmail = {
    ...msg,
    id: crypto.randomUUID(),
    sentAt: new Date().toISOString(),
  };

  if (env.EMAIL_ADAPTER === "dev_mock") {
    devOutboxMemory.push(record);
    if (env.NODE_ENV !== "test" && process.env.VERCEL !== "1") {
      const mailboxDir = path.resolve(process.cwd(), ".dev-mailbox");
      await fs.mkdir(mailboxDir, { recursive: true });
      await fs.writeFile(
        path.join(mailboxDir, `${Date.now()}-${record.id}.json`),
        JSON.stringify(record, null, 2),
        "utf8"
      );
    }
    return record;
  }

  if (env.EMAIL_ADAPTER === "smtp") {
    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
      throw new Error(
        "SMTP email adapter requires SMTP_HOST, SMTP_USER, and SMTP_PASS environment variables."
      );
    }

    const cleanPass = env.SMTP_PASS.replace(/\s+/g, "");
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: cleanPass,
      },
    });

    await transporter.sendMail({
      from: env.EMAIL_FROM || `SENU Learning Academy <${env.SMTP_USER}>`,
      to: record.to,
      subject: record.subject,
      text: record.text,
      html: record.html,
    });

    return record;
  }

  throw new Error(
    `Email adapter '${env.EMAIL_ADAPTER}' requires verified production credentials before sending live emails.`
  );
}
