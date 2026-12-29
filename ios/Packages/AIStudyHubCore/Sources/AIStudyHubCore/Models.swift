import Foundation

public enum HubBrand {
    public static let appName = "7 Degrees: AI Study Groups"
    public static let communityName = "7 Degrees: AI Study Groups"
    public static let tagline = "Study AI, cloud & tech certs together."
    public static let privacyPolicyURL = URL(string: "https://ai-study-group-hub-17fe5.web.app/privacy.html")!
    public static let firebaseProjectId = "ai-study-group-hub-17fe5"
    public static let maxMembers = 20
    public static let groupNameMinLength = 3
    public static let groupNameMaxLength = 80
}

public enum GroupVisibility: String, Codable, Sendable, CaseIterable, Hashable {
    case `public`
    case `private`
}

public enum GroupStatus: String, Codable, Sendable, CaseIterable, Hashable {
    case open
    case full
    case archived
}

public enum Pace: String, Codable, Sendable, CaseIterable, Hashable, Identifiable {
    case twoWeek = "2w"
    case fourWeek = "4w"
    case sixWeek = "6w"
    case eightWeek = "8w"
    case ninetyDay = "90d"

    public var id: String { rawValue }

    public var weekCount: Int {
        switch self {
        case .twoWeek: return 2
        case .fourWeek: return 4
        case .sixWeek: return 6
        case .eightWeek: return 8
        case .ninetyDay: return 12
        }
    }

    public var dayCount: Int {
        switch self {
        case .ninetyDay: return 90
        default: return weekCount * 7
        }
    }

    public var chipLabel: String {
        switch self {
        case .twoWeek: return "2w"
        case .fourWeek: return "4w"
        case .sixWeek: return "6w"
        case .eightWeek: return "8w"
        case .ninetyDay: return "90d"
        }
    }

    public var title: String {
        switch self {
        case .twoWeek: return "2-Week Pace"
        case .fourWeek: return "4-Week Pace"
        case .sixWeek: return "6-Week Pace"
        case .eightWeek: return "8-Week Pace"
        case .ninetyDay: return "90-Day Pace"
        }
    }

    public var hoursHint: String {
        switch self {
        case .twoWeek: return "~4 hrs/week"
        case .fourWeek: return "~2 hrs/week"
        case .sixWeek: return "~3 hrs/week"
        case .eightWeek: return "~2.5 hrs/week"
        case .ninetyDay: return "~2 hrs/week"
        }
    }
}

public enum HubRole: String, Codable, Sendable, Hashable {
    case superAdmin
    case groupHost
    case groupMember
}

public struct HubUser: Codable, Hashable, Sendable, Identifiable {
    public var id: String
    public var displayName: String
    public var isSuperAdmin: Bool
    public var isDemo: Bool

    public init(id: String, displayName: String, isSuperAdmin: Bool = false, isDemo: Bool = false) {
        self.id = id
        self.displayName = displayName
        self.isSuperAdmin = isSuperAdmin
        self.isDemo = isDemo
    }
}

public struct CallSchedule: Codable, Hashable, Sendable {
    public var weekday: String
    public var time: String
    public var timezone: String
    public var durationMinutes: Int
    public var intervalWeeks: Int

    public init(
        weekday: String = "sunday",
        time: String = "18:00",
        timezone: String = "America/New_York",
        durationMinutes: Int = 60,
        intervalWeeks: Int = 2
    ) {
        self.weekday = weekday
        self.time = time
        self.timezone = timezone
        self.durationMinutes = durationMinutes
        self.intervalWeeks = intervalWeeks
    }
}

public struct StudyGroup: Codable, Hashable, Sendable, Identifiable {
    public var id: String
    public var name: String
    public var certId: String
    public var provider: String
    public var hostUid: String
    public var hostDisplayName: String
    public var visibility: GroupVisibility
    public var inviteCode: String
    public var maxMembers: Int
    public var memberCount: Int
    public var startDate: Date
    public var status: GroupStatus
    public var hostVideoCall: Bool
    public var callSchedule: CallSchedule?
    public var createdAt: Date

    public init(
        id: String,
        name: String,
        certId: String,
        provider: String,
        hostUid: String,
        hostDisplayName: String,
        visibility: GroupVisibility,
        inviteCode: String,
        maxMembers: Int = HubBrand.maxMembers,
        memberCount: Int,
        startDate: Date,
        status: GroupStatus,
        hostVideoCall: Bool,
        callSchedule: CallSchedule? = nil,
        createdAt: Date
    ) {
        self.id = id
        self.name = name
        self.certId = certId
        self.provider = provider
        self.hostUid = hostUid
        self.hostDisplayName = hostDisplayName
        self.visibility = visibility
        self.inviteCode = inviteCode
        self.maxMembers = maxMembers
        self.memberCount = memberCount
        self.startDate = startDate
        self.status = status
        self.hostVideoCall = hostVideoCall
        self.callSchedule = callSchedule
        self.createdAt = createdAt
    }

    public var openSpots: Int {
        max(0, maxMembers - memberCount)
    }

    public var occupancyLabel: String {
        "\(memberCount) / \(maxMembers)"
    }

    public var isJoinable: Bool {
        status == .open && memberCount < maxMembers
    }
}

public struct GroupPrivateConfig: Codable, Hashable, Sendable {
    public var videoCallUrl: String?

    public init(videoCallUrl: String? = nil) {
        self.videoCallUrl = videoCallUrl
    }
}

public struct GroupMember: Codable, Hashable, Sendable, Identifiable {
    public var id: String
    public var displayName: String
    public var role: HubRole
    public var joinedAt: Date

    public init(id: String, displayName: String, role: HubRole, joinedAt: Date) {
        self.id = id
        self.displayName = displayName
        self.role = role
        self.joinedAt = joinedAt
    }
}

public struct StudyCommitment: Codable, Hashable, Sendable {
    public var uid: String
    public var pace: Pace
    public var updatedAt: Date

    public init(uid: String, pace: Pace, updatedAt: Date) {
        self.uid = uid
        self.pace = pace
        self.updatedAt = updatedAt
    }
}

public struct CreateGroupDraft: Hashable, Sendable {
    public var name: String
    public var certId: String
    public var startDate: Date
    public var visibility: GroupVisibility
    public var hostVideoCall: Bool
    public var sundayTime: String
    public var timezone: String
    public var videoCallUrl: String

    public init(
        name: String,
        certId: String,
        startDate: Date,
        visibility: GroupVisibility = .public,
        hostVideoCall: Bool = false,
        sundayTime: String = "18:00",
        timezone: String = "America/New_York",
        videoCallUrl: String = ""
    ) {
        self.name = name
        self.certId = certId
        self.startDate = startDate
        self.visibility = visibility
        self.hostVideoCall = hostVideoCall
        self.sundayTime = sundayTime
        self.timezone = timezone
        self.videoCallUrl = videoCallUrl
    }
}

public struct GroupBrowseFilter: Hashable, Sendable {
    public var query: String
    public var provider: String?
    public var certId: String?
    public var openSpotsOnly: Bool

    public init(
        query: String = "",
        provider: String? = nil,
        certId: String? = nil,
        openSpotsOnly: Bool = false
    ) {
        self.query = query
        self.provider = provider
        self.certId = certId
        self.openSpotsOnly = openSpotsOnly
    }
}

public struct CertificationProvider: Codable, Hashable, Sendable, Identifiable {
    public var id: String
    public var name: String
    public var learningPlatformName: String
    public var learningPlatformURL: URL

    public init(id: String, name: String, learningPlatformName: String, learningPlatformURL: URL) {
        self.id = id
        self.name = name
        self.learningPlatformName = learningPlatformName
        self.learningPlatformURL = learningPlatformURL
    }
}

public struct Certification: Codable, Hashable, Sendable, Identifiable {
    public var id: String
    public var name: String
    public var providerId: String
    public var providerName: String
    public var paces: [Pace]
    public var summary: String

    public init(
        id: String,
        name: String,
        providerId: String,
        providerName: String,
        paces: [Pace],
        summary: String
    ) {
        self.id = id
        self.name = name
        self.providerId = providerId
        self.providerName = providerName
        self.paces = paces
        self.summary = summary
    }
}

public struct StudyWeek: Codable, Hashable, Sendable, Identifiable {
    public var id: String
    public var index: Int
    public var label: String
    public var title: String
    public var summary: String
    public var items: [String]
    public var startDate: Date
    public var endDate: Date

    public init(
        id: String,
        index: Int,
        label: String,
        title: String,
        summary: String,
        items: [String],
        startDate: Date,
        endDate: Date
    ) {
        self.id = id
        self.index = index
        self.label = label
        self.title = title
        self.summary = summary
        self.items = items
        self.startDate = startDate
        self.endDate = endDate
    }
}

public struct StudyPlan: Codable, Hashable, Sendable {
    public var certId: String
    public var certName: String
    public var providerName: String
    public var pace: Pace
    public var startDate: Date
    public var weeks: [StudyWeek]
    public var includesPracticePreTest: Bool

    public init(
        certId: String,
        certName: String,
        providerName: String,
        pace: Pace,
        startDate: Date,
        weeks: [StudyWeek],
        includesPracticePreTest: Bool
    ) {
        self.certId = certId
        self.certName = certName
        self.providerName = providerName
        self.pace = pace
        self.startDate = startDate
        self.weeks = weeks
        self.includesPracticePreTest = includesPracticePreTest
    }
}

public enum StudyHubError: Error, Equatable, LocalizedError, Sendable {
    case notSignedIn
    case groupNotFound
    case invalidInviteCode
    case invalidGroupName
    case unknownCertification
    case unsupportedPace
    case invalidVideoCallURL
    case groupFull
    case groupArchived
    case alreadyMember
    case notAMember
    case permissionDenied
    case cannotRemoveHost
    case firebaseUnavailable
    case accountDeletionFailed
    case membershipRequired
    case hostingLimitReached
    case validation(String)

    public var errorDescription: String? {
        switch self {
        case .notSignedIn:
            return "Sign in to continue."
        case .groupNotFound:
            return "That study group could not be found."
        case .invalidInviteCode:
            return "Enter a valid invite code."
        case .invalidGroupName:
            return "Group name must be 3–80 characters."
        case .unknownCertification:
            return "Choose a certification from the preset catalog."
        case .unsupportedPace:
            return "That pace is not available for this certification."
        case .invalidVideoCallURL:
            return "Use an https:// Zoom, Google Meet, or Microsoft Teams link."
        case .groupFull:
            return "This study group is full (20 members)."
        case .groupArchived:
            return "This study group is archived."
        case .alreadyMember:
            return "You are already in this study group."
        case .notAMember:
            return "Join the study group to see member details."
        case .permissionDenied:
            return "You do not have permission to do that."
        case .cannotRemoveHost:
            return "The group host cannot be removed."
        case .firebaseUnavailable:
            return "Firebase is not configured. Use preview mode or add GoogleService-Info.plist."
        case .accountDeletionFailed:
            return "Could not delete the account. Try again."
        case .membershipRequired:
            return "A second study group requires a 7 Degrees Membership."
        case .hostingLimitReached:
            return "You can host up to 2 active groups."
        case .validation(let message):
            return message
        }
    }
}
