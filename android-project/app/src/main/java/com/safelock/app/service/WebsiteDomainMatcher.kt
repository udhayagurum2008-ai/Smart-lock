package com.safelock.app.service

/**
 * Pure JVM helper (no android.* dependencies) for offline matching of browser URL/search bars
 * against websites mapped to locked apps plus user-defined custom domains.
 */
object WebsiteDomainMatcher {

    data class AppDomainRule(
        val domains: List<String>,
        val keywords: List<String>
    )

    data class MatchResult(
        val blocked: Boolean,
        val matchedDomain: String? = null,
        val isKeywordMatch: Boolean = false
    )

    val BROWSER_PACKAGES: Set<String> = setOf(
        "com.android.chrome",
        "org.mozilla.firefox",
        "com.microsoft.emmx",
        "com.sec.android.app.sbrowser",
        "com.brave.browser",
        "com.opera.browser",
        "com.duckduckgo.mobile.android",
        "com.google.android.googlequicksearchbox"
    )

    val APP_DOMAIN_MAP: Map<String, AppDomainRule> = mapOf(
        "com.instagram.android" to AppDomainRule(
            domains = listOf("instagram.com", "instagr.am"),
            keywords = listOf("instagram")
        ),
        "com.facebook.katana" to AppDomainRule(
            domains = listOf("facebook.com", "fb.com", "m.facebook.com"),
            keywords = listOf("facebook")
        ),
        "com.google.android.youtube" to AppDomainRule(
            domains = listOf("youtube.com", "youtu.be", "m.youtube.com"),
            keywords = listOf("youtube")
        ),
        "com.twitter.android" to AppDomainRule(
            domains = listOf("x.com", "twitter.com", "mobile.twitter.com"),
            keywords = listOf("twitter")
        ),
        "com.reddit.frontpage" to AppDomainRule(
            domains = listOf("reddit.com", "old.reddit.com"),
            keywords = listOf("reddit")
        ),
        "com.zhiliaoapp.musically" to AppDomainRule(
            domains = listOf("tiktok.com"),
            keywords = listOf("tiktok")
        ),
        "com.snapchat.android" to AppDomainRule(
            domains = listOf("snapchat.com", "web.snapchat.com"),
            keywords = listOf("snapchat")
        ),
        "com.whatsapp" to AppDomainRule(
            domains = listOf("web.whatsapp.com", "whatsapp.com"),
            keywords = listOf("whatsapp")
        ),
        "org.telegram.messenger" to AppDomainRule(
            domains = listOf("web.telegram.org", "t.me", "telegram.org"),
            keywords = listOf("telegram")
        ),
        "com.google.android.gm" to AppDomainRule(
            domains = listOf("mail.google.com", "gmail.com"),
            keywords = listOf("gmail")
        ),
        "com.google.android.apps.photos" to AppDomainRule(
            domains = listOf("photos.google.com"),
            keywords = listOf("google photos")
        ),
        "com.google.android.apps.docs" to AppDomainRule(
            domains = listOf("drive.google.com", "docs.google.com"),
            keywords = listOf("google drive")
        )
    )

    fun normalizeDomain(raw: String): String {
        return raw.trim()
            .lowercase()
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("www.")
            .substringBefore('/')
            .substringBefore('?')
            .substringBefore('#')
            .substringBefore(':')
            .trimEnd('.')
    }

    fun blockedDomainsFor(
        lockedPackages: Set<String>,
        customDomains: Set<String> = emptySet()
    ): Set<String> {
        val result = LinkedHashSet<String>()
        lockedPackages.forEach { pkg ->
            APP_DOMAIN_MAP[pkg]?.domains?.forEach { d ->
                result.add(normalizeDomain(d))
            }
        }
        customDomains.forEach { custom ->
            val cleaned = normalizeDomain(custom)
            if (cleaned.contains('.') && cleaned.length >= 4) {
                result.add(cleaned)
            }
        }
        return result
    }

    fun match(
        input: String,
        lockedPackages: Set<String>,
        customDomains: Set<String>,
        websiteBlockingEnabled: Boolean,
        blockSearchKeywords: Boolean
    ): MatchResult {
        if (!websiteBlockingEnabled) return MatchResult(blocked = false)
        val trimmed = input.trim().lowercase()
        if (trimmed.isEmpty()) return MatchResult(blocked = false)

        val domains = blockedDomainsFor(lockedPackages, customDomains)
        val normalizedHost = normalizeDomain(trimmed)

        for (domain in domains) {
            val escaped = Regex.escape(domain)
            val embeddedPattern = Regex("(^|[^a-z0-9-])$escaped([^a-z0-9-]|$)")
            val isMatch = normalizedHost == domain ||
                normalizedHost.endsWith(".$domain") ||
                trimmed.contains("//$domain") ||
                trimmed.contains(".$domain/") ||
                embeddedPattern.containsMatchIn(trimmed)
            if (isMatch) {
                return MatchResult(blocked = true, matchedDomain = domain, isKeywordMatch = false)
            }
        }

        if (blockSearchKeywords) {
            for (pkg in lockedPackages) {
                val rule = APP_DOMAIN_MAP[pkg] ?: continue
                for (keyword in rule.keywords) {
                    val escaped = Regex.escape(keyword)
                    val kwRegex = Regex("(^|[^a-z0-9])$escaped([^a-z0-9]|$)", RegexOption.IGNORE_CASE)
                    if (kwRegex.containsMatchIn(trimmed)) {
                        val primaryDomain = normalizeDomain(rule.domains.firstOrNull() ?: keyword)
                        return MatchResult(
                            blocked = true,
                            matchedDomain = primaryDomain,
                            isKeywordMatch = true
                        )
                    }
                }
            }
        }

        return MatchResult(blocked = false)
    }
}
