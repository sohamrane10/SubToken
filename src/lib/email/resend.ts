import { Resend } from "resend";

export interface SendReportEmailParams {
  to: string;
  reportUrl: string;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  annualSavingsTotal: number;
  alertOnly: boolean;
}

export interface SendReportEmailResult {
  sent: boolean;
  note: string;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export async function sendReportEmail(
  params: SendReportEmailParams
): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      sent: false,
      note: "Report saved. Email delivery skipped because RESEND_API_KEY is not configured.",
    };
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL || "SubToken <onboarding@resend.dev>";

  const resend = new Resend(apiKey);

  const subject = params.alertOnly
    ? "You're subscribed to SubToken LLM price-drop alerts"
    : `Your SubToken LLM Cost Report: Save ${formatUsd(params.annualSavingsTotal)}/yr`;

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; color: #18181b;">
      <h2 style="margin-bottom: 8px;">Your SubToken Cost Analysis Is Ready</h2>
      <p style="color: #52525b; font-size: 14px; line-height: 1.5;">
        ${
          params.alertOnly
            ? "Your stack is already lean. We've saved your baseline configuration and will notify you when provider prices drop."
            : `Based on your workload breakdown, your estimated spend drops from <strong>${formatUsd(params.currentMonthlyCost)}/mo</strong> to <strong>${formatUsd(params.optimizedMonthlyCost)}/mo</strong> (<strong>${formatUsd(params.annualSavingsTotal)}/yr</strong> potential savings).`
        }
      </p>
      <p style="margin: 24px 0;">
        <a href="${params.reportUrl}" style="background-color: #059669; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: 600; font-size: 14px;">
          View Your Shareable Report
        </a>
      </p>
      <p style="color: #71717a; font-size: 12px;">
        Direct link: <a href="${params.reportUrl}">${params.reportUrl}</a><br/>
        Public report links strip your email and company name automatically.
      </p>
    </div>
  `;

  try {
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: params.to,
      subject,
      html,
    });

    if (error) {
      return {
        sent: false,
        note: `Report saved! Email could not be sent (${error.message}), but your shareable link is ready below.`,
      };
    }

    return {
      sent: true,
      note: `Report saved and emailed to ${params.to}.`,
    };
  } catch (err) {
    return {
      sent: false,
      note:
        err instanceof Error
          ? `Report saved! Email delivery failed (${err.message}).`
          : "Report saved! Email delivery failed, but your link is ready below.",
    };
  }
}
