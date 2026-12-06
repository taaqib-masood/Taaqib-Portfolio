import { NextResponse } from "next/server";
import { redis } from "@/lib/rate-limit";
import { QUESTIONS_KEY, formatDigest, trimSent } from "@/lib/questions";
import { sendMail } from "@/lib/mail";
import { contact } from "@/data/resume";

// Monthly digest of what visitors asked the agent (scheduled in vercel.json). Vercel's cron sends
// "Authorization: Bearer $CRON_SECRET"; without a configured secret every request is refused.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = (await redis([["LRANGE", QUESTIONS_KEY, 0, -1]]))?.[0]?.result;
  if (!Array.isArray(raw)) return NextResponse.json({ error: "Question store unavailable (is Upstash Redis configured?)" }, { status: 503 });

  const digest = formatDigest(raw as string[]);
  if (digest.count === 0) return NextResponse.json({ sent: 0 });

  const mail = await sendMail({
    to: contact.email,
    subject: `Portfolio agent: ${digest.count} visitor question${digest.count === 1 ? "" : "s"} this month`,
    text: digest.text,
  });
  if (!mail.ok) return NextResponse.json({ error: mail.reason }, { status: mail.status });

  await redis([trimSent(raw.length)]);
  return NextResponse.json({ sent: digest.count });
}
