(function (root) {
  "use strict";

  function membershipIds(memberships) {
    return Object.keys(memberships || {}).filter(Boolean);
  }

  function fallbackGroup(groupId, membership, api) {
    var item = membership || {};
    if (api && groupId === api.FLAGSHIP_GROUP_ID && typeof api.flagshipPreview === "function") {
      return api.flagshipPreview("Host");
    }
    return {
      id: groupId,
      name: item.groupName || item.name || "Study group",
      certId: item.courseId || item.certId || "genai-leader",
      provider: item.provider || "",
      memberCount: Number(item.memberCount) || 0,
      maxMembers: Number(item.maxMembers) || 20,
      status: item.status || "open",
      visibility: item.visibility || "private",
      hostUid: item.hostUid || "",
      hostDisplayName: item.hostDisplayName || "Host",
      startDate: item.startDate || "",
      hostVideoCall: item.hostVideoCall === true
    };
  }

  function groupsFromMemberships(memberships, groupsById, api) {
    var ids = membershipIds(memberships);
    var list = [];
    ids.forEach(function (groupId) {
      var membership = memberships[groupId] || {};
      var live = groupsById && groupsById[groupId];
      var group = live ? Object.assign({}, live, { id: groupId }) : fallbackGroup(groupId, membership, api);
      group.membership = membership;
      list.push(group);
    });
    return list;
  }

  function isEnrolled(myGroups, groupId, memberships, members, uid) {
    if ((myGroups || []).some(function (group) {
      return group && group.id === groupId;
    })) return true;
    if (memberships && memberships[groupId]) return true;
    if (uid && (members || []).some(function (member) {
      return member && (member.uid === uid || member.id === uid);
    })) return true;
    return false;
  }

  function membershipState(hasMembership, hasMember) {
    if (hasMembership && hasMember) return "enrolled";
    if (hasMembership && !hasMember) return "repair-member";
    if (!hasMembership && hasMember) return "repair-membership";
    return "none";
  }

  function emptyStateVisible(myGroups) {
    return !(myGroups && myGroups.length);
  }

  root.MyGroups = {
    membershipIds: membershipIds,
    fallbackGroup: fallbackGroup,
    groupsFromMemberships: groupsFromMemberships,
    isEnrolled: isEnrolled,
    membershipState: membershipState,
    emptyStateVisible: emptyStateVisible
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
