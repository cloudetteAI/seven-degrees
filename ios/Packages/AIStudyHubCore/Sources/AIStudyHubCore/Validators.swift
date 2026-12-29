import Foundation

public enum InviteCode {
    public static let alphabet = Array("ABCDEFGHJKLMNPQRSTUVWXYZ23456789")
    public static let length = 10

    public static func generate(using generator: inout some RandomNumberGenerator) -> String {
        String((0..<length).map { _ in alphabet.randomElement(using: &generator)! })
    }

    public static func generate() -> String {
        var generator = SystemRandomNumberGenerator()
        return generate(using: &generator)
    }

    public static func normalize(_ raw: String) -> String {
        raw.trimmingCharacters(in: .whitespacesAndNewlines)
            .uppercased()
            .replacingOccurrences(of: "-", with: "")
            .replacingOccurrences(of: " ", with: "")
    }

    public static func isValid(_ raw: String) -> Bool {
        let code = normalize(raw)
        guard code.count >= 10 && code.count <= 12 else { return false }
        return code.allSatisfy { alphabet.contains($0) }
    }
}

public enum MeetingURLValidator {
    public static func isValid(_ raw: String) -> Bool {
        normalized(raw) != nil
    }

    public static func normalized(_ raw: String) -> String? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed),
              let scheme = url.scheme?.lowercased(),
              scheme == "https",
              let host = url.host?.lowercased(),
              isAllowedHost(host)
        else {
            return nil
        }
        return trimmed
    }

    public static func isAllowedHost(_ host: String) -> Bool {
        if host == "zoom.us" || host.hasSuffix(".zoom.us") { return true }
        if host == "meet.google.com" { return true }
        if host == "teams.microsoft.com" || host == "teams.live.com" { return true }
        if host.hasSuffix(".teams.microsoft.com") { return true }
        return false
    }
}

public enum GroupValidator {
    public static func validateName(_ name: String) throws -> String {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count >= HubBrand.groupNameMinLength,
              trimmed.count <= HubBrand.groupNameMaxLength
        else {
            throw StudyHubError.invalidGroupName
        }
        return trimmed
    }

    public static func validateCertId(_ certId: String) throws -> Certification {
        guard let cert = CertificationCatalog.certification(id: certId) else {
            throw StudyHubError.unknownCertification
        }
        return cert
    }

    public static func validateDraft(_ draft: CreateGroupDraft) throws -> (
        name: String,
        cert: Certification,
        videoCallUrl: String?
    ) {
        let name = try validateName(draft.name)
        let cert = try validateCertId(draft.certId)
        var videoCallUrl: String?
        if draft.hostVideoCall {
            guard let url = MeetingURLValidator.normalized(draft.videoCallUrl) else {
                throw StudyHubError.invalidVideoCallURL
            }
            videoCallUrl = url
            let time = draft.sundayTime.trimmingCharacters(in: .whitespacesAndNewlines)
            guard time.range(of: #"^\d{2}:\d{2}$"#, options: .regularExpression) != nil else {
                throw StudyHubError.validation("Sunday call time must use HH:MM.")
            }
        }
        return (name, cert, videoCallUrl)
    }

    public static func canJoin(_ group: StudyGroup) throws {
        if group.status == .archived { throw StudyHubError.groupArchived }
        if group.maxMembers != HubBrand.maxMembers { throw StudyHubError.validation("Groups are capped at 20 members.") }
        if group.memberCount >= HubBrand.maxMembers || group.status == .full {
            throw StudyHubError.groupFull
        }
    }
}
