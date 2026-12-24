import type { PromptInput } from "../domain";

/** The part of an ask that is written by hand. */
export type AskText = Pick<
  PromptInput,
  "title" | "invitation_text" | "category" | "difficulty" | "modality"
> & { id: string };

export interface BuiltInAsk extends PromptInput {
  id: string;
}
