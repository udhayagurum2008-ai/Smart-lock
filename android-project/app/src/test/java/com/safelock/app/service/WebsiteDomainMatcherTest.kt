package com.safelock.app.service

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WebsiteDomainMatcherTest {

    @Test
    fun blocksLockedInstagramDomainsAndSubdomains() {
        val locked = setOf("com.instagram.android")
        assertTrue(
            WebsiteDomainMatcher.match(
                input = "https://www.instagram.com/my_id",
                lockedPackages = locked,
                customDomains = emptySet(),
                websiteBlockingEnabled = true,
                blockSearchKeywords = false
            ).blocked
        )
        assertTrue(
            WebsiteDomainMatcher.match(
                input = "m.instagram.com/reels",
                lockedPackages = locked,
                customDomains = emptySet(),
                websiteBlockingEnabled = true,
                blockSearchKeywords = false
            ).blocked
        )
        val shortLink = WebsiteDomainMatcher.match(
            input = "instagr.am/p/123",
            lockedPackages = locked,
            customDomains = emptySet(),
            websiteBlockingEnabled = true,
            blockSearchKeywords = false
        )
        assertTrue(shortLink.blocked)
        assertEquals("instagr.am", shortLink.matchedDomain)
    }

    @Test
    fun keywordBlockingIsOptInAndLeavesUnrelatedSitesOpen() {
        val locked = setOf("com.instagram.android")
        assertFalse(
            WebsiteDomainMatcher.match(
                input = "instagram",
                lockedPackages = locked,
                customDomains = emptySet(),
                websiteBlockingEnabled = true,
                blockSearchKeywords = false
            ).blocked
        )
        val kwMatch = WebsiteDomainMatcher.match(
            input = "instagram login",
            lockedPackages = locked,
            customDomains = emptySet(),
            websiteBlockingEnabled = true,
            blockSearchKeywords = true
        )
        assertTrue(kwMatch.blocked)
        assertTrue(kwMatch.isKeywordMatch)
        assertFalse(
            WebsiteDomainMatcher.match(
                input = "https://wikipedia.org",
                lockedPackages = locked,
                customDomains = emptySet(),
                websiteBlockingEnabled = true,
                blockSearchKeywords = true
            ).blocked
        )
    }

    @Test
    fun customDomainAndGlobalToggleRespected() {
        assertTrue(
            WebsiteDomainMatcher.match(
                input = "https://threads.net/@user",
                lockedPackages = emptySet(),
                customDomains = setOf("https://www.threads.net/"),
                websiteBlockingEnabled = true,
                blockSearchKeywords = false
            ).blocked
        )
        assertFalse(
            WebsiteDomainMatcher.match(
                input = "https://instagram.com",
                lockedPackages = setOf("com.instagram.android"),
                customDomains = emptySet(),
                websiteBlockingEnabled = false,
                blockSearchKeywords = true
            ).blocked
        )
    }
}
