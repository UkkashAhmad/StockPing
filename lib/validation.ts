import { z } from "zod";

// CSV row validation schema
export const csvRowSchema = z.object({
  product_name: z.string().min(1, "Product name is required"),
  current_stock: z.coerce
    .number()
    .int("Current stock must be an integer")
    .nonnegative("Current stock must be non-negative"),
  avg_daily_sales: z.coerce
    .number()
    .positive("Average daily sales must be greater than 0"),
});

export type CsvRow = z.infer<typeof csvRowSchema>;

// Email validation
export const emailSchema = z.string().email("Invalid email address");

// Threshold validation
export const thresholdSchema = z.coerce
  .number()
  .int("Threshold must be an integer")
  .min(1, "Threshold must be at least 1 day");
