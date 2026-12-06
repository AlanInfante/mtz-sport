import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";
import type { z } from "zod";

/**
 * Minimal react-hook-form resolver for zod v4 schemas (avoids an extra dependency).
 *
 * The form's raw field values (`TForm`, usually all strings) and the schema's parsed output
 * (`TOutput`, after trims, transforms and preprocess) are different types, so both are kept:
 * `useForm<TForm, unknown, TOutput>` then hands `TOutput` to `handleSubmit`. The schema parses
 * `unknown`, so it never has to pretend the raw form values already match its output.
 */
export function zodResolver<TForm extends FieldValues, TOutput extends FieldValues = TForm>(
  schema: z.ZodType<TOutput>,
): Resolver<TForm, unknown, TOutput> {
  return async (values) => {
    const parsed = schema.safeParse(values);
    if (parsed.success) return { values: parsed.data, errors: {} };

    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !errors[key]) errors[key] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: errors as FieldErrors<TForm> };
  };
}
