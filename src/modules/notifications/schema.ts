import { z } from "zod";
export const preferencesSchema = z.object({
  emailReminders: z.boolean(),
  emailReviews: z.boolean(),
  emailComments: z.boolean(),
});
