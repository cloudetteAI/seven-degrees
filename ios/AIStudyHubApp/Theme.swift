import SwiftUI

enum HubTheme {
    static let charcoal = Color(red: 28 / 255, green: 36 / 255, blue: 48 / 255)
    static let charcoalElevated = Color(red: 39 / 255, green: 50 / 255, blue: 68 / 255)
    static let slate = Color(red: 71 / 255, green: 85 / 255, blue: 105 / 255)
    static let gold = Color(red: 224 / 255, green: 168 / 255, blue: 37 / 255)
    static let goldDeep = Color(red: 201 / 255, green: 132 / 255, blue: 18 / 255)
    static let cream = Color(red: 247 / 255, green: 241 / 255, blue: 228 / 255)
    static let ink = Color(red: 28 / 255, green: 36 / 255, blue: 48 / 255)
    static let card = Color(red: 255 / 255, green: 253 / 255, blue: 248 / 255)
    static let line = Color(red: 197 / 255, green: 206 / 255, blue: 216 / 255)
}

struct HubCard<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(HubTheme.card)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(HubTheme.line, lineWidth: 1)
            )
    }
}

struct GoldButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(HubTheme.charcoal)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(HubTheme.gold.opacity(configuration.isPressed ? 0.8 : 1))
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}
