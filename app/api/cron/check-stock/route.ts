import { NextRequest, NextResponse } from "next/server";
import  prisma  from "@/lib/prisma";
import { sendStockAlert } from "@/lib/email";

export async function GET(request: NextRequest) {
  try {
    // Verify cron secret
    // Vercel Cron sends the secret in the x-vercel-cron-secret header
    const cronSecretHeader = request.headers.get("x-vercel-cron-secret");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      console.error("CRON_SECRET is not set");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    // Check header (for Vercel Cron) or query parameter (for manual testing)
    const querySecret = request.nextUrl.searchParams.get("secret");
    if (cronSecretHeader !== cronSecret && querySecret !== cronSecret) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Fetch all active uploads
    const uploads = await prisma.upload.findMany({
      where: {
        active: true,
      },
      include: {
        items: true,
      },
    });

    let alertsSent = 0;
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Process each upload
    for (const upload of uploads) {
      for (const item of upload.items) {
        // Calculate days left
        const daysLeft = item.currentStock / item.avgDailySales;

        // Check if alert should be sent
        const shouldAlert =
          daysLeft <= upload.threshold &&
          (!item.lastAlertSent || item.lastAlertSent < oneDayAgo);

        if (shouldAlert) {
          try {
            await sendStockAlert({
              productName: item.productName,
              daysLeft: daysLeft,
              avgDailySales: item.avgDailySales,
              threshold: upload.threshold,
              email: upload.email,
            });

            // Update lastAlertSent
            await prisma.item.update({
              where: { id: item.id },
              data: { lastAlertSent: now },
            });

            alertsSent++;
          } catch (error) {
            console.error(`Failed to send alert for item ${item.id}:`, error);
            // Continue processing other items even if one fails
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      uploadsProcessed: uploads.length,
      alertsSent: alertsSent,
    });
  } catch (error) {
    console.error("Cron job error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
