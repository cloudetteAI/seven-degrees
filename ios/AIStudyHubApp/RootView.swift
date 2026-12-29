import SwiftUI
import AIStudyHubCore

struct RootView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        Group {
            if model.isSignedIn {
                MainTabView()
            } else {
                AuthView()
            }
        }
        .task { await model.refreshSession() }
        .sheet(isPresented: $model.showPaywall) {
            PaywallView()
                .environmentObject(model)
        }
        .alert("7 Degrees: AI Study Groups", isPresented: Binding(
            get: { model.errorMessage != nil },
            set: { if !$0 { model.errorMessage = nil } }
        )) {
            Button("OK", role: .cancel) { model.errorMessage = nil }
        } message: {
            Text(model.errorMessage ?? "")
        }
    }
}

struct MainTabView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        TabView {
            NavigationStack { HomeView() }
                .tabItem { Label("My Groups", systemImage: "person.3") }
            NavigationStack { BrowseView() }
                .tabItem { Label("Browse", systemImage: "magnifyingglass") }
            if model.isSuperAdmin {
                NavigationStack { AdminGroupsView() }
                    .tabItem { Label("All Groups", systemImage: "shield") }
            }
            NavigationStack { SettingsView() }
                .tabItem { Label("Settings", systemImage: "gearshape") }
        }
    }
}
