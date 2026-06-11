using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

// Builds the OpenAI chat messages for each predefined AI action. Kept separate from the
// HTTP client so the prompt wording is unit-testable on its own. The input is the relevant
// CV section rendered as text (single sections) or the whole CV (evaluate fit).
public static class AiPrompts
{
    private const string EditorIntro =
        "You are an expert CV editor. You improve a CV section to be clearer, more concise and more "
        + "impactful, preserving the candidate's real facts. Never invent experience, employers, dates "
        + "or qualifications, and keep every real entry the candidate provided.";

    // True for actions whose model output is a JSON object rather than plain prose. The HTTP
    // client uses this to request a JSON response format from the provider.
    public static bool UsesJsonResponse(AiActionType actionType) =>
        actionType is AiActionType.EVALUATE_FIT
            or AiActionType.IMPROVE_SUMMARY
            or AiActionType.IMPROVE_EDUCATION
            or AiActionType.IMPROVE_WORK_EXPERIENCE
            or AiActionType.IMPROVE_SKILLS;

    public static string SystemPrompt(AiActionType actionType)
    {
        return actionType switch
        {
            AiActionType.EVALUATE_FIT =>
                "You are an experienced technical recruiter. You assess how well a candidate's CV "
                + "matches a target job position and give an honest, specific verdict. You reply with "
                + "a single JSON object and nothing else — no markdown, no code fences, no commentary.",
            AiActionType.IMPROVE_SUMMARY =>
                EditorIntro + " You rewrite the summary and explain why your version is stronger. You "
                + "reply with a single JSON object and nothing else — no markdown, no code fences, no "
                + "commentary.",
            AiActionType.IMPROVE_EDUCATION
                or AiActionType.IMPROVE_WORK_EXPERIENCE
                or AiActionType.IMPROVE_SKILLS =>
                EditorIntro + " You organise the candidate's details into the correct structured fields "
                + "and reply with a single JSON object and nothing else — no markdown, no code fences, "
                + "no commentary.",
            _ => EditorIntro,
        };
    }

    public static string UserPrompt(AiActionType actionType, string sectionText, string? jobPosition)
    {
        if (actionType == AiActionType.EVALUATE_FIT)
        {
            var position = string.IsNullOrWhiteSpace(jobPosition) ? "the target position" : jobPosition;
            return $"Target job position: {position}\n\n"
                + "Assess this candidate's suitability for the position. Be concrete and reference the "
                + "CV — never invent experience the CV does not show.\n\n"
                + "Return a JSON object with exactly these keys:\n"
                + "- \"verdict\": one of \"Strong match\", \"Partial match\", \"Not yet a fit\".\n"
                + "- \"score\": integer 0-100 for overall fit (higher is a better match).\n"
                + "- \"summary\": 2-3 sentence explanation of the verdict.\n"
                + "- \"strengths\": array of short strings — what already aligns with the role.\n"
                + "- \"gaps\": array of short strings — what is missing or weak for the role.\n"
                + "- \"recommendations\": array of short strings — concrete edits to become a match.\n"
                + "- \"quickWins\": array of at most 3 short strings — the highest-impact edits to make first.\n"
                + "- \"betterFitRoles\": array of short strings — roles this CV currently fits better "
                + "(use an empty array when the candidate is already a strong match).\n"
                + "Use empty arrays rather than null when a list has no items.\n\n"
                + $"CV:\n{sectionText}";
        }

        if (actionType == AiActionType.IMPROVE_SUMMARY)
        {
            return "Improve the professional summary of a CV. Return a JSON object with exactly these keys:\n"
                + "- \"summary\": the improved summary as plain text (2-4 sentences, no preamble).\n"
                + "- \"rationale\": array of 2-4 short strings explaining why the new version is stronger "
                + "(e.g. clearer focus, stronger action verbs, quantified impact).\n"
                + "Preserve the candidate's real facts and never invent details. If the current summary "
                + "is empty, draft a concise one strictly from the details provided.\n\n"
                + $"Current professional summary:\n{sectionText}";
        }

        var section = SectionLabel(actionType);

        if (UsesJsonResponse(actionType))
        {
            return $"Improve the {section} section of a CV. Return a JSON object of the form "
                + "{ \"entries\": [ ... ] }.\n"
                + $"Each entry has exactly these keys: {EntrySchema(actionType)}.\n"
                + "Improve the wording and place each real detail in the correct field. Do not invent "
                + "entries, facts or values, and keep every real entry the candidate provided. Use null "
                + "for an unknown value and an empty array when there is nothing to improve.\n\n"
                + $"Current {section}:\n{sectionText}";
        }

        return $"Improve the {section} section of a CV. Return only the improved {section} as plain "
            + "text, with no preamble or explanation. If the section is empty, draft a concise "
            + $"{section} based strictly on the details provided.\n\n"
            + $"Current {section}:\n{sectionText}";
    }

    // Describes the per-entry keys for the structured section actions, matching the CV content DTOs.
    private static string EntrySchema(AiActionType actionType)
    {
        return actionType switch
        {
            AiActionType.IMPROVE_EDUCATION =>
                "\"institution\" (string), \"degree\" (string), \"field\" (string), "
                + "\"startYear\" (string, e.g. \"2020\", or null), "
                + "\"endYear\" (string, e.g. \"2024\" or \"Present\", or null)",
            AiActionType.IMPROVE_WORK_EXPERIENCE =>
                "\"title\" (string), \"employer\" (string), \"startDate\" (string, e.g. \"2022-01\"), "
                + "\"endDate\" (string, e.g. \"2024-06\" or \"Present\"), \"description\" (string)",
            AiActionType.IMPROVE_SKILLS =>
                "\"name\" (string), \"level\" (string, e.g. \"2 years 6 months\", or null)",
            _ => "",
        };
    }

    private static string SectionLabel(AiActionType actionType)
    {
        return actionType switch
        {
            AiActionType.IMPROVE_SUMMARY => "professional summary",
            AiActionType.IMPROVE_EDUCATION => "education",
            AiActionType.IMPROVE_WORK_EXPERIENCE => "work experience",
            AiActionType.IMPROVE_SKILLS => "skills",
            _ => "selected",
        };
    }
}
