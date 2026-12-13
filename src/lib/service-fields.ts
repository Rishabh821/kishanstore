import { z } from "zod";
import { isValidImei } from "./imei";

// Shape of `Service.fields`: the inputs a customer fills in when ordering.
export const ServiceFieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9_]{0,30}$/),
  label: z.string().min(1).max(60),
  type: z.enum(["text", "email", "imei"]),
  required: z.boolean().default(true),
});
export type ServiceField = z.infer<typeof ServiceFieldSchema>;

export function parseServiceFields(json: unknown): ServiceField[] {
  const parsed = z.array(ServiceFieldSchema).safeParse(json);
  return parsed.success ? parsed.data : [];
}

export function validateInputs(fields: ServiceField[], raw: Record<string, unknown>) {
  const values: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = typeof raw[f.key] === "string" ? (raw[f.key] as string).trim() : "";
    if (!v) {
      if (f.required) errors[f.key] = `${f.label} is required`;
      continue;
    }
    if (v.length > 200) errors[f.key] = `${f.label} is too long`;
    else if (f.type === "email" && !z.string().email().safeParse(v).success)
      errors[f.key] = "Enter a valid email";
    else if (f.type === "imei" && !isValidImei(v))
      errors[f.key] = "Enter a valid 15-digit IMEI";
    else values[f.key] = v;
  }
  return { values, errors };
}
