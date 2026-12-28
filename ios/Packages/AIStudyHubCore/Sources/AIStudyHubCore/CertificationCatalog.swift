import Foundation

public enum CertificationCatalog {
    public static let providers: [CertificationProvider] = [
        CertificationProvider(
            id: "google-cloud",
            name: "Google Cloud",
            learningPlatformName: "Google Cloud Skills Boost",
            learningPlatformURL: URL(string: "https://www.cloudskillsboost.google/")!
        ),
        CertificationProvider(
            id: "aws",
            name: "AWS",
            learningPlatformName: "AWS Skill Builder",
            learningPlatformURL: URL(string: "https://skillbuilder.aws/")!
        ),
        CertificationProvider(
            id: "azure",
            name: "Microsoft Azure",
            learningPlatformName: "Microsoft Learn",
            learningPlatformURL: URL(string: "https://learn.microsoft.com/en-us/training/")!
        ),
        CertificationProvider(
            id: "anthropic",
            name: "Anthropic",
            learningPlatformName: "Claude Academy",
            learningPlatformURL: URL(string: "https://academy.claude.com/")!
        ),
        CertificationProvider(
            id: "openai",
            name: "OpenAI",
            learningPlatformName: "OpenAI Academy",
            learningPlatformURL: URL(string: "https://academy.openai.com/")!
        ),
        CertificationProvider(
            id: "xai",
            name: "xAI",
            learningPlatformName: "Grok University",
            learningPlatformURL: URL(string: "https://learn.grok.com/catalog")!
        ),
        CertificationProvider(
            id: "hugging-face",
            name: "Hugging Face",
            learningPlatformName: "Hugging Face Learn",
            learningPlatformURL: URL(string: "https://huggingface.co/learn")!
        )
    ]

    public static let certifications: [Certification] = [
        cert("genai-leader", "Generative AI Leader", "google-cloud", [.twoWeek, .fourWeek],
             "Foundations, Google Cloud gen AI offerings, and exam-domain review."),
        cert("associate-cloud-engineer", "Associate Cloud Engineer", "google-cloud", [.fourWeek, .sixWeek],
             "Deploy, monitor, and operate workloads on Google Cloud."),
        cert("professional-cloud-security-engineer", "Professional Cloud Security Engineer", "google-cloud", [.sixWeek, .eightWeek, .ninetyDay],
             "Design and implement secure Google Cloud environments."),
        cert("aws-ai-practitioner", "AWS Certified AI Practitioner", "aws", [.twoWeek, .fourWeek],
             "Foundational AI, ML, and generative AI concepts on AWS."),
        cert("aws-saa", "AWS Certified Solutions Architect – Associate", "aws", [.fourWeek, .sixWeek],
             "Design resilient, high-performing, secure AWS architectures."),
        cert("aws-security-specialty", "AWS Certified Security – Specialty", "aws", [.sixWeek, .eightWeek, .ninetyDay],
             "Advanced AWS security controls, detection, and incident response."),
        cert("ai-900", "Azure AI Fundamentals (AI-900)", "azure", [.twoWeek, .fourWeek],
             "Core AI and Azure AI services concepts."),
        cert("ai-102", "Azure AI Engineer Associate (AI-102)", "azure", [.fourWeek, .sixWeek],
             "Build, manage, and deploy Azure AI solutions."),
        cert("az-500", "Azure Security Engineer Associate (AZ-500)", "azure", [.sixWeek, .eightWeek, .ninetyDay],
             "Implement Azure security controls and threat protection."),
        cert("claude-101", "Claude 101 & AI Fluency", "anthropic", [.twoWeek, .fourWeek],
             "Practical Claude usage, prompting, and AI fluency."),
        cert("claude-api-mcp", "Building with the Claude API & MCP", "anthropic", [.fourWeek, .sixWeek],
             "Claude API patterns, tools, and Model Context Protocol."),
        cert("openai-ai-foundations", "Apply AI at Work (AI Foundations)", "openai", [.twoWeek, .fourWeek],
             "Apply AI tools to everyday work with sound judgment."),
        cert("openai-agents-api-codex", "Build with AI: Agents, API & Codex", "openai", [.fourWeek, .sixWeek],
             "Build agents and apps with the OpenAI API and Codex."),
        cert("grok-agents-foundations", "AI Agents & Grok Build Foundations", "xai", [.twoWeek, .fourWeek],
             "Agent foundations and building with Grok."),
        cert("hf-ai-agents", "Hugging Face AI Agents Course", "hugging-face", [.fourWeek, .sixWeek],
             "Build and evaluate AI agents with Hugging Face tools."),
        cert("hf-mcp", "Model Context Protocol (MCP) Course", "hugging-face", [.twoWeek, .fourWeek],
             "Connect models to tools and data with MCP.")
    ]

    public static func provider(id: String) -> CertificationProvider? {
        providers.first { $0.id == id }
    }

    public static func certification(id: String) -> Certification? {
        certifications.first { $0.id == id }
    }

    public static func certifications(forProviderId providerId: String) -> [Certification] {
        certifications.filter { $0.providerId == providerId }
    }

    public static func isPresetCertId(_ certId: String) -> Bool {
        certification(id: certId) != nil
    }

    public static func supports(pace: Pace, certId: String) -> Bool {
        certification(id: certId)?.paces.contains(pace) == true
    }

    private static func cert(
        _ id: String,
        _ name: String,
        _ providerId: String,
        _ paces: [Pace],
        _ summary: String
    ) -> Certification {
        let provider = providers.first { $0.id == providerId }!
        return Certification(
            id: id,
            name: name,
            providerId: providerId,
            providerName: provider.name,
            paces: paces,
            summary: summary
        )
    }
}
