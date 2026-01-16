import { NextRequest, NextResponse } from "next/server";
import { parseCsv, CsvValidationError } from "@/lib/csv";
import { emailSchema, thresholdSchema } from "@/lib/validation";
import prisma from "@/lib/prisma";
import { sendStockAlert } from "@/lib/email";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const email = formData.get("email") as string | null;
    const threshold = formData.get("threshold") as string | null;

      
    // Validate file
    if (!file) {
      return NextResponse.json(
        { error: "CSV file is required" },
        { status: 400 }
      );
    }

    if (!file.name.endsWith(".csv")) {
      return NextResponse.json(
        { error: "File must be a CSV file" },
        { status: 400 }
      );
    }

    // Check file content to detect actual file type
    const fileBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(fileBuffer);
    
    // Check for Excel file signature (ZIP file header: PK)
    if (uint8Array.length >= 2 && uint8Array[0] === 0x50 && uint8Array[1] === 0x4B) {
      return NextResponse.json(
        { error: "Excel files (.xlsx) are not supported. Please save your file as CSV format and upload again." },
        { status: 400 }
      );
    }
    
    // Check for other common binary file signatures
    if (uint8Array.length >= 4) {
      // Check for old Excel format (.xls) - D0 CF 11 E0
      if (uint8Array[0] === 0xD0 && uint8Array[1] === 0xCF && uint8Array[2] === 0x11 && uint8Array[3] === 0xE0) {
        return NextResponse.json(
          { error: "Excel files (.xls) are not supported. Please save your file as CSV format and upload again." },
          { status: 400 }
        );
      }
    }

    // Validate email
    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    let validatedEmail: string;
    try {
      validatedEmail = emailSchema.parse(email);
    } catch (error) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    // Validate threshold
    if (!threshold) {
      return NextResponse.json(
        { error: "Threshold is required" },
        { status: 400 }
      );
    }

    let validatedThreshold: number;
    try {
      validatedThreshold = thresholdSchema.parse(threshold);
    } catch (error) {
      return NextResponse.json(
        { error: "Threshold must be an integer greater than 0" },
        { status: 400 }
      );
    }

    // Parse and validate CSV
    // Convert the buffer we already read to text
    const decoder = new TextDecoder("utf-8");
    const fileContent = decoder.decode(fileBuffer);
    let csvData;
    try {
      csvData = parseCsv(fileContent);
    } catch (error) {
      if (error instanceof CsvValidationError) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Failed to process CSV file" },
        { status: 400 }
      );
    }

    // Create upload and items in database
    const upload = await prisma.upload.create({
      data: {
        email: validatedEmail,
        threshold: validatedThreshold,
        items: {
          create: csvData.rows.map((row) => ({
            productName: row.product_name,
            currentStock: row.current_stock,
            avgDailySales: row.avg_daily_sales,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    // Immediately check stock levels and send alerts if needed
    let alertsSent = 0;
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    for (const item of upload.items) {
      // Calculate days left
      const daysLeft = item.currentStock / item.avgDailySales;

      // Check if alert should be sent
      const shouldAlert =
        daysLeft <= validatedThreshold &&
        (!item.lastAlertSent || item.lastAlertSent < oneDayAgo);

      if (shouldAlert) {
        try {
          await sendStockAlert({
            productName: item.productName,
            daysLeft: daysLeft,
            avgDailySales: item.avgDailySales,
            threshold: validatedThreshold,
            email: validatedEmail,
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

    return NextResponse.json(
      { 
        success: true, 
        uploadId: upload.id,
        alertsSent: alertsSent,
        message: alertsSent > 0 
          ? `${alertsSent} stock alert(s) sent immediately` 
          : "Upload successful. You will receive email alerts when stock runs low."
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
