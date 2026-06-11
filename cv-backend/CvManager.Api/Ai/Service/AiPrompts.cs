using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

// Builds the OpenAI chat messages for each predefined AI action. Kept separate from the
// HTTP client so the prompt wording is unit-testable on its own. The input is the relevant
// CV section rendered as text (single sections) or the whole CV (evaluate fit).
public static class AiPrompts
{
    public static string SystemPrompt(AiActionType actionType)
    {
        return actionType switch
        {
            AiActionType.EVALUATE_FIT =>
                "You are an experienced technical recruiter. You assess how well a candidate's CV "
                + "matches a target job position and give an honest, specific verdict.",
            _ =>
                "You are an expert CV editor. You rewrite a single CV section to be clearer, more "
                + "concise and more impactful, preserving the candidate's real facts. Never invent "
                + "experience, employers, dates or qualifications.",
        };
    }

    public static string UserPrompt(AiActionType actionType, string sectionText, string? jobPosition)
    {
        if (actionType == AiActionType.EVALUATE_FIT)
        {
            var position = string.IsNullOrWhiteSpace(jobPosition) ? "the target position" : jobPosition;
            return $"Target job position: {position}\n\n"
                + "Assess this candidate's suitability for the position. Give a short verdict, the "
                + "main strengths, and the most important gaps. Be concrete and reference the CV.\n\n"
                + $"CV:\n{sectionText}";
        }

        var section = SectionLabel(actionType);
        return $"Improve the {section} section of a CV. Return only the improved {section} as plain "
            + "text, with no preamble or explanation. If the section is empty, draft a concise "
            + $"{section} based strictly on the details provided.\n\n"
            + $"Current {section}:\n{sectionText}";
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
