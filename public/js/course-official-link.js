(function (root) {
  "use strict";

  var GOOGLE_HOSTS = {
    "cloudskillsboost.google": true,
    "www.cloudskillsboost.google": true,
    "skills.google": true,
    "www.skills.google": true
  };

  var OFFICIAL_HOSTS = {
    "cloudskillsboost.google": true,
    "www.cloudskillsboost.google": true,
    "skills.google": true,
    "www.skills.google": true,
    "skillbuilder.aws": true,
    "www.skillbuilder.aws": true,
    "learn.microsoft.com": true,
    "academy.claude.com": true,
    "academy.openai.com": true,
    "learn.grok.com": true,
    "huggingface.co": true,
    "www.huggingface.co": true
  };

  function parseHttpsUrl(value) {
    var raw = String(value || "").trim();
    if (!raw) return null;
    try {
      var url = new URL(raw);
      if (url.protocol !== "https:") return null;
      return url;
    } catch (err) {
      return null;
    }
  }

  function hostAllowed(url, googleOnly) {
    if (!url) return false;
    var host = String(url.hostname || "").toLowerCase();
    if (googleOnly) return GOOGLE_HOSTS[host] === true;
    return OFFICIAL_HOSTS[host] === true;
  }

  function allowedOfficialUrl(value, googleOnly) {
    var url = parseHttpsUrl(value);
    if (!hostAllowed(url, googleOnly === true)) return "";
    return url.href;
  }

  function isGoogleCert(cert, courseData) {
    if (courseData && courseData.skills && courseData.skills.pathUrl) return true;
    return Boolean(cert && cert.providerId === "google-cloud");
  }

  function platformLabel(cert, google) {
    if (google) return "Google Skills Boost";
    if (cert && cert.platformName) return cert.platformName;
    return "the official course";
  }

  function linkLabel(cert, google) {
    return "Open on " + platformLabel(cert, google);
  }

  function courseName(cert, courseData) {
    if (cert && cert.name) return cert.name;
    if (courseData && courseData.meta && courseData.meta.title) return courseData.meta.title;
    return "this course";
  }

  function officialCourseLink(options) {
    var opts = options || {};
    var cert = opts.cert || null;
    var courseData = opts.courseData || null;
    var google = isGoogleCert(cert, courseData);
    var candidates = [];
    if (google && courseData && courseData.skills && courseData.skills.pathUrl) {
      candidates.push(courseData.skills.pathUrl);
    }
    if (cert && cert.platformUrl) candidates.push(cert.platformUrl);
    if (google) {
      candidates.push("https://www.cloudskillsboost.google/");
    }
    var href = "";
    for (var i = 0; i < candidates.length; i += 1) {
      href = allowedOfficialUrl(candidates[i], google);
      if (href) break;
    }
    var name = courseName(cert, courseData);
    var platform = platformLabel(cert, google);
    return {
      href: href,
      label: linkLabel(cert, google),
      note: "These details come from the official " + name + " course on " + platform + ".",
      google: google,
      platform: platform
    };
  }

  root.CourseOfficialLink = {
    GOOGLE_HOSTS: GOOGLE_HOSTS,
    OFFICIAL_HOSTS: OFFICIAL_HOSTS,
    allowedOfficialUrl: allowedOfficialUrl,
    officialCourseLink: officialCourseLink,
    linkLabel: linkLabel
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
